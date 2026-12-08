import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { makeId } from "@/lib/ad-engine/crypto";
import { ensureAdEngineSchema, isD1Configured } from "@/lib/ad-engine/schema";
import { buildHyperFramesHtml } from "@/lib/ad-engine/templates";
import type { MotionAdPayload } from "@/lib/ad-engine/types";
import { motionPayloadSchema } from "@/lib/ad-engine/validation";
import { d1Rows, queryD1 } from "@/lib/db";

export const runtime = "nodejs";

const createCreativeSchema = z.object({
  title: z.string().trim().min(2).max(120),
  productId: z.string().trim().max(80).nullable().optional(),
  payload: motionPayloadSchema,
});

function safeSlug(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "creative"
  );
}

export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isD1Configured()) {
    return NextResponse.json({ creatives: [] });
  }

  const sp = new URL(req.url).searchParams;
  const id = sp.get("id")?.trim() ?? "";
  const format = sp.get("format")?.trim() ?? "";

  try {
    await ensureAdEngineSchema();

    if (id && format === "html") {
      const res = await queryD1(
        `SELECT id, title, payload_json FROM ad_creatives WHERE id = ? AND user_id = ? LIMIT 1`,
        [id, userId],
      );
      const row = d1Rows(res)[0];
      if (!row) {
        return NextResponse.json({ error: "Creative not found." }, { status: 404 });
      }
      const payload = JSON.parse(String(row.payload_json)) as MotionAdPayload;
      const html = buildHyperFramesHtml(payload);
      const filename = `nova-${safeSlug(String(row.title || payload.brandName))}-${payload.ratio.replace(":", "x")}.html`;
      return new NextResponse(html, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const res = await queryD1(
      `SELECT id, user_id, product_id, title, template_id, ratio, status, payload_json,
              r2_mp4_url, r2_thumb_url, meta_ad_id, meta_status, created_at, updated_at
       FROM ad_creatives WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`,
      [userId],
    );
    return NextResponse.json({ creatives: d1Rows(res) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load creatives.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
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

  const parsed = createCreativeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid creative data." },
      { status: 400 },
    );
  }

  try {
    await ensureAdEngineSchema();
    const id = makeId("crv");
    const payloadJson = JSON.stringify(parsed.data.payload);
    const now = new Date().toISOString();

    await queryD1(
      `INSERT INTO ad_creatives
        (id, user_id, product_id, title, template_id, ratio, status, payload_json, meta_status)
       VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, 'PAUSED')`,
      [
        id,
        userId,
        parsed.data.productId ?? null,
        parsed.data.title,
        parsed.data.payload.templateId,
        parsed.data.payload.ratio,
        payloadJson,
      ],
    );

    return NextResponse.json({
      creative: {
        id,
        user_id: userId,
        product_id: parsed.data.productId ?? null,
        title: parsed.data.title,
        template_id: parsed.data.payload.templateId,
        ratio: parsed.data.payload.ratio,
        status: "draft",
        payload_json: payloadJson,
        r2_mp4_url: "",
        r2_thumb_url: "",
        meta_ad_id: "",
        meta_status: "PAUSED",
        created_at: now,
        updated_at: now,
      },
      downloadUrl: `/api/ad-engine/creatives?id=${encodeURIComponent(id)}&format=html`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to save creative.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isD1Configured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  const id = new URL(req.url).searchParams.get("id")?.trim() ?? "";
  if (!id || id.length > 80) {
    return NextResponse.json({ error: "Valid creative id is required." }, { status: 400 });
  }

  try {
    await ensureAdEngineSchema();
    await queryD1(`DELETE FROM ad_creatives WHERE id = ? AND user_id = ?`, [id, userId]);
    return NextResponse.json({ ok: true, id });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete creative.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
