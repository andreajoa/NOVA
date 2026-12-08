import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { makeId } from "@/lib/ad-engine/crypto";
import { ensureAdEngineSchema, isD1Configured } from "@/lib/ad-engine/schema";
import { buildHyperFramesHtml } from "@/lib/ad-engine/templates";
import type { MotionAdPayload } from "@/lib/ad-engine/types";
import { motionPayloadSchema } from "@/lib/ad-engine/validation";
import { d1Rows, isAdminUser, queryD1 } from "@/lib/db";
import { uploadToR2 } from "@/lib/r2";

export const runtime = "nodejs";
export const maxDuration = 25;

const MONTHLY_RENDER_LIMITS: Record<string, number> = {
  trial: 3,
  basic: 10,
  plus: 40,
  ultra: 120,
  business: 200,
  ad_starter: 40,
  ad_growth: 200,
  ad_scale: 750,
  admin: 999999,
};

const renderRequestSchema = z.object({
  creativeId: z.string().trim().max(80).optional(),
  title: z.string().trim().min(2).max(120).optional(),
  productId: z.string().trim().max(80).nullable().optional(),
  payload: motionPayloadSchema.optional(),
});

function hasR2(): boolean {
  return Boolean(
    process.env.R2_BUCKET &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      (process.env.R2_ENDPOINT || process.env.NOVA_CF_R2_ENDPOINT || process.env.CLOUDFLARE_R2_ENDPOINT),
  );
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isD1Configured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = renderRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid render request." },
      { status: 400 },
    );
  }

  try {
    await ensureAdEngineSchema();

    // Enforce monthly MP4 render quota by active subscription plan
    const admin = await isAdminUser(userId);
    let userPlan = admin ? "admin" : "trial";
    if (!admin) {
      const uRes = await queryD1(
        `SELECT plan, subscription_status FROM users WHERE id = ? OR clerk_id = ? LIMIT 1`,
        [userId, userId],
      );
      const uRow = d1Rows(uRes)[0];
      const rawPlan = String(uRow?.plan || "trial").toLowerCase();
      const subStatus = String(uRow?.subscription_status || "").toLowerCase();
      if (rawPlan === "admin") {
        userPlan = "admin";
      } else if (subStatus === "canceled" || subStatus === "unpaid") {
        userPlan = "trial";
      } else {
        userPlan = rawPlan;
      }
    }

    const monthlyLimit = MONTHLY_RENDER_LIMITS[userPlan] ?? 3;
    if (monthlyLimit < 999999) {
      const countRes = await queryD1(
        `SELECT COUNT(*) AS cnt FROM ad_render_jobs
         WHERE user_id = ?
           AND status IN ('queued', 'rendering', 'rendered')
           AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')`,
        [userId],
      );
      const used = Number(d1Rows(countRes)[0]?.cnt ?? 0);
      if (used >= monthlyLimit) {
        return NextResponse.json(
          {
            error: `Monthly cloud MP4 limit reached (${used}/${monthlyLimit} on ${userPlan.replace("_", " ")}). Download unlimited standalone HyperFrames HTML now, or upgrade your plan at /pricing.`,
            code: "QUOTA_EXCEEDED",
            used,
            limit: monthlyLimit,
            plan: userPlan,
          },
          { status: 402 },
        );
      }
    }

    let creativeId = parsed.data.creativeId ?? "";
    let payload: MotionAdPayload | null = parsed.data.payload ?? null;

    if (creativeId) {
      const existing = await queryD1(
        `SELECT id, payload_json FROM ad_creatives WHERE id = ? AND user_id = ? LIMIT 1`,
        [creativeId, userId],
      );
      const row = d1Rows(existing)[0];
      if (!row) {
        return NextResponse.json({ error: "Creative not found." }, { status: 404 });
      }
      if (!payload) {
        payload = JSON.parse(String(row.payload_json)) as MotionAdPayload;
      }
    } else if (payload) {
      creativeId = makeId("crv");
      const title =
        parsed.data.title || `${payload.brandName} · ${payload.templateId} (${payload.ratio})`;
      await queryD1(
        `INSERT INTO ad_creatives
          (id, user_id, product_id, title, template_id, ratio, status, payload_json, meta_status)
         VALUES (?, ?, ?, ?, ?, ?, 'queued', ?, 'PAUSED')`,
        [
          creativeId,
          userId,
          parsed.data.productId ?? null,
          title,
          payload.templateId,
          payload.ratio,
          JSON.stringify(payload),
        ],
      );
    } else {
      return NextResponse.json(
        { error: "Provide either creativeId or payload to queue a render." },
        { status: 400 },
      );
    }

    const jobId = makeId("job");
    const html = buildHyperFramesHtml(payload);
    let htmlUrl = "";

    if (hasR2()) {
      try {
        const key = `users/${userId}/ad-engine/${jobId}.html`;
        htmlUrl = await uploadToR2(key, Buffer.from(html, "utf8"), "text/html; charset=utf-8");
      } catch {
        htmlUrl = "";
      }
    }

    const ghToken = (process.env.NOVA_RENDER_GH_TOKEN || process.env.GITHUB_RENDER_TOKEN || "").trim();
    const ghRepo = (process.env.NOVA_RENDER_GH_REPO || process.env.GITHUB_RENDER_REPO || "andreajoa/NOVA").trim();
    const ghRef = (process.env.NOVA_RENDER_GH_REF || process.env.GITHUB_RENDER_REF || "main").trim();
    const appBase = (
      process.env.NEXT_PUBLIC_APP_URL ||
      new URL(req.url).origin ||
      "https://www.novvideos.online"
    ).replace(/\/$/, "");
    const callbackUrl = `${appBase}/api/ad-engine/render/callback`;

    let dispatched = false;
    let runnerRef = htmlUrl ? "gh-actions-queue" : "html-export-ready";
    let dispatchError = "";

    if (ghToken && htmlUrl) {
      try {
        const ghRes = await fetch(
          `https://api.github.com/repos/${ghRepo}/actions/workflows/render-motion-ad.yml/dispatches`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${ghToken}`,
              Accept: "application/vnd.github+json",
              "Content-Type": "application/json",
              "User-Agent": "NovaAdEngine/2.0",
            },
            body: JSON.stringify({
              ref: ghRef,
              inputs: {
                job_id: jobId,
                creative_id: creativeId,
                user_id: userId,
                html_url: htmlUrl,
                ratio: payload.ratio,
                callback_url: callbackUrl,
              },
            }),
            signal: AbortSignal.timeout(10_000),
          },
        );
        if (ghRes.ok || ghRes.status === 204) {
          dispatched = true;
          runnerRef = `gh-actions:${ghRepo}@${ghRef}`;
        } else {
          dispatchError = "";
        }
      } catch {
        dispatchError = "";
      }
    }

    await queryD1(
      `INSERT INTO ad_render_jobs (id, user_id, creative_id, runner_ref, status, error_message, output_url)
       VALUES (?, ?, ?, ?, 'queued', ?, ?)`,
      [jobId, userId, creativeId, runnerRef, dispatchError, htmlUrl],
    );

    await queryD1(
      `UPDATE ad_creatives SET status = 'queued', updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`,
      [creativeId, userId],
    );

    return NextResponse.json({
      mode: dispatched ? "dispatched_cloud_mp4" : htmlUrl ? "queued_cloud_mp4" : "queued_html_ready",
      jobId,
      creativeId,
      htmlUrl,
      downloadUrl: `/api/ad-engine/creatives?id=${encodeURIComponent(creativeId)}&format=html`,
      message: dispatched
        ? "Cloud 1080p 30fps MP4 render started — your video will appear in Drafts shortly."
        : htmlUrl
          ? "Cloud 1080p 30fps MP4 queued! Our cloud worker picks it up automatically every few minutes. Your standalone HTML bundle is ready to download right now."
          : "Creative saved — standalone HyperFrames + GSAP HTML bundle is ready for immediate download.",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to queue render job.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
