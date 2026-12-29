import { NextResponse } from "next/server";
import { z } from "zod";
import { safeEqual, signHmacHex } from "@/lib/ad-engine/crypto";
import { ensureAdEngineSchema, isD1Configured } from "@/lib/ad-engine/schema";
import { d1Rows, queryD1 } from "@/lib/db";

export const runtime = "nodejs";

const callbackSchema = z.object({
  jobId: z.string().trim().min(4).max(80),
  creativeId: z.string().trim().min(4).max(80),
  status: z.enum(["rendering", "rendered", "failed"]),
  mp4Url: z
    .string()
    .trim()
    .max(2048)
    .refine((v) => !v || /^https?:\/\//i.test(v), "Invalid mp4Url")
    .optional()
    .default(""),
  thumbUrl: z
    .string()
    .trim()
    .max(2048)
    .refine((v) => !v || /^https?:\/\//i.test(v), "Invalid thumbUrl")
    .optional()
    .default(""),
  errorMessage: z.string().trim().max(500).optional().default(""),
});

export async function POST(req: Request) {
  const secret = (process.env.RENDER_CALLBACK_SECRET || process.env.CRON_SECRET || "").trim();
  if (!secret) {
    return NextResponse.json({ error: "Render callback secret not configured." }, { status: 503 });
  }

  const rawBody = await req.text();
  const givenSig = (req.headers.get("x-nova-render-signature") || "").trim().replace(/^sha256=/i, "");
  if (!givenSig) {
    return NextResponse.json({ error: "Missing signature." }, { status: 401 });
  }

  const expectedSig = signHmacHex(rawBody, secret);
  if (!safeEqual(givenSig.toLowerCase(), expectedSig.toLowerCase())) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = callbackSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid callback payload." },
      { status: 400 },
    );
  }

  if (!isD1Configured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  try {
    await ensureAdEngineSchema();
    const { jobId, creativeId, status, mp4Url, thumbUrl, errorMessage } = parsed.data;

    if (status === "rendered" && !mp4Url) {
      return NextResponse.json({ error: "Missing MP4 URL" }, { status: 400 });
    }
    const updated = await queryD1(
      `UPDATE ad_render_jobs
       SET status = ?, output_url = CASE WHEN ? != '' THEN ? ELSE output_url END,
           error_message = ?, updated_at = datetime('now')
       WHERE id = ? AND creative_id = ? RETURNING user_id`,
      [status, mp4Url, mp4Url, errorMessage, jobId, creativeId],
    );

    const owner = d1Rows(updated)[0]?.user_id;
    if (!owner) return NextResponse.json({ error: "Render job not found" }, { status: 404 });
    await queryD1(
      `UPDATE ad_creatives
       SET status = ?,
           r2_mp4_url = CASE WHEN ? != '' THEN ? ELSE r2_mp4_url END,
           r2_thumb_url = CASE WHEN ? != '' THEN ? ELSE r2_thumb_url END,
           updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`,
      [status, mp4Url, mp4Url, thumbUrl, thumbUrl, creativeId, owner],
    );

    return NextResponse.json({ ok: true, jobId, creativeId, status });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update render state.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
