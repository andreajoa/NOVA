import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/ad-engine/crypto";
import { ensureAdEngineSchema, isD1Configured } from "@/lib/ad-engine/schema";
import { d1Rows, queryD1 } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorized(req: Request): boolean {
  const secret = (process.env.CRON_SECRET || process.env.RENDER_CALLBACK_SECRET || "").trim();
  if (!secret) return false;
  const authHeader = (req.headers.get("authorization") || "").trim();
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) return false;
  return safeEqual(match[1].trim(), secret);
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isD1Configured()) {
    return NextResponse.json({ ok: true, jobs: [] });
  }

  const sp = new URL(req.url).searchParams;
  const limit = Math.max(1, Math.min(5, Number.parseInt(sp.get("limit") || "3", 10) || 3));
  const appBase = (
    process.env.NEXT_PUBLIC_APP_URL ||
    new URL(req.url).origin ||
    "https://www.novvideos.online"
  ).replace(/\/$/, "");
  const callbackUrl = `${appBase}/api/ad-engine/render/callback`;

  try {
    await ensureAdEngineSchema();

    // Recover stuck rendering jobs older than 20 minutes back to failed so queues never deadlock
    await queryD1(
      `UPDATE ad_render_jobs
       SET status = 'failed',
           error_message = 'Cloud render worker timed out after 20 minutes. Retry rendering from Drafts.',
           updated_at = datetime('now')
       WHERE status = 'rendering'
         AND datetime(updated_at) < datetime('now', '-20 minutes')`,
      [],
    );

    const res = await queryD1(
      `SELECT j.id AS job_id, j.user_id, j.creative_id, j.output_url AS html_url,
              COALESCE(c.ratio, '9:16') AS ratio
       FROM ad_render_jobs j
       LEFT JOIN ad_creatives c ON c.id = j.creative_id AND c.user_id = j.user_id
       WHERE j.status = 'queued'
         AND j.output_url LIKE 'https://%'
         AND j.output_url LIKE '%.html'
       ORDER BY j.created_at ASC
       LIMIT ?`,
      [limit],
    );

    const candidates = d1Rows(res);
    const claimed = [];
    for (const row of candidates) {
      const jobId = String(row.job_id || "");
      const creativeId = String(row.creative_id || "");
      const userId = String(row.user_id || "");
      const htmlUrl = String(row.html_url || "");
      const ratio = String(row.ratio || "9:16");
      if (!jobId || !creativeId || !htmlUrl) continue;

      const claim = await queryD1(
        `UPDATE ad_render_jobs
         SET status = 'rendering', runner_ref = 'gh-actions-queue', updated_at = datetime('now')
         WHERE id = ? AND status = 'queued' RETURNING id`,
        [jobId],
      );
      if (!d1Rows(claim).length) continue;
      await queryD1(
        `UPDATE ad_creatives
         SET status = 'rendering', updated_at = datetime('now')
         WHERE id = ? AND user_id = ?`,
        [creativeId, userId],
      );
      claimed.push({ jobId, creativeId, userId, htmlUrl, ratio, callbackUrl });
    }

    return NextResponse.json({ ok: true, jobs: claimed });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to poll render queue.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
