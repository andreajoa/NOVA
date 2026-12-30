import { drainFashion } from "@/lib/ad-engine/fashion-jobs";
import { safeEqual } from "@/lib/ad-engine/crypto";
export const maxDuration = 120;
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (
    !secret ||
    !safeEqual(req.headers.get("authorization") || "", "Bearer " + secret)
  )
    return new Response(null, { status: 401 });
  await drainFashion();
  return Response.json({ ok: true });
}
export const POST = GET;
