import { NextResponse } from "next/server";
import { suppressValue, verifyUnsubToken } from "@/lib/ad-engine/prospector";
import { isD1Configured } from "@/lib/ad-engine/schema";

export const runtime = "nodejs";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function processToken(token: string): Promise<{ ok: boolean; email: string }> {
  const verified = verifyUnsubToken(token);
  if (!verified) return { ok: false, email: "" };
  if (isD1Configured()) {
    await suppressValue(verified.email, "email", "one_click_unsubscribe");
  }
  return { ok: true, email: verified.email };
}

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  const res = await processToken(token);
  const title = res.ok ? "You are unsubscribed" : "Invalid unsubscribe link";
  const body = res.ok
    ? `<b>${escapeHtml(res.email)}</b> has been added to NOVA's permanent suppression list. You will not receive further outreach from us.`
    : "This unsubscribe link is missing or invalid. Reply directly to any NOVA email with \"unsubscribe\" and we will remove you immediately.";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="robots" content="noindex,nofollow" />
  <title>${title} — NOVA</title>
</head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#050505;color:#F5F5F0;font-family:system-ui,-apple-system,sans-serif;padding:24px;">
  <div style="max-width:480px;width:100%;border:1px solid rgba(255,255,255,0.14);border-radius:24px;background:#0A0B0A;padding:36px;text-align:center;">
    <div style="display:inline-block;padding:6px 14px;border-radius:999px;background:#D7FF00;color:#050505;font-weight:900;font-size:11px;letter-spacing:0.16em;">NOVA</div>
    <h1 style="margin:20px 0 12px;font-size:26px;font-weight:800;">${title}</h1>
    <p style="margin:0;color:#C7CAC2;font-size:14px;line-height:1.6;">${body}</p>
    <a href="https://www.novvideos.online" style="display:inline-block;margin-top:24px;color:#D7FF00;font-size:12px;font-weight:700;text-decoration:none;">novvideos.online &rarr;</a>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status: res.ok ? 200 : 400,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export async function POST(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  const res = await processToken(token);
  return NextResponse.json(
    res.ok ? { ok: true, unsubscribed: res.email } : { error: "Invalid token." },
    { status: res.ok ? 200 : 400 },
  );
}
