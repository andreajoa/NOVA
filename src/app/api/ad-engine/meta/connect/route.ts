import { novaOrigin } from "@/lib/ads/origin";
import crypto from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { signHmacHex } from "@/lib/ad-engine/crypto";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { userId } = await auth();
  const origin = novaOrigin(req);
  if (!userId) {
    return NextResponse.redirect(`${origin}/sign-in?redirect_url=/dashboard/ad-engine`);
  }

  const appId = (process.env.META_APP_ID || "").trim();
  const appSecret = (process.env.META_APP_SECRET || "").trim();
  if (!appId || !appSecret) {
    return NextResponse.redirect(
      `${origin}/dashboard/ad-engine?tab=integrations&meta=not_configured`,
    );
  }

  const nonce = crypto.randomBytes(16).toString("hex");
  const issuedAt = String(Date.now());
  const raw = `${userId}:${nonce}:${issuedAt}`;
  const sig = signHmacHex(raw, appSecret);
  const state = Buffer.from(`${raw}:${sig}`, "utf8").toString("base64url");

  const redirectUri = `${origin}/api/ad-engine/meta/callback`;
  const oauthUrl = new URL("https://www.facebook.com/v25.0/dialog/oauth");
  oauthUrl.searchParams.set("client_id", appId);
  oauthUrl.searchParams.set("redirect_uri", redirectUri);
  // Business Login defines the permissions in the Meta app configuration.
  const configId = process.env.META_LOGIN_CONFIG_ID?.trim();
  if (configId) {
    if (!/^\d+$/.test(configId)) {
      return NextResponse.redirect(`${origin}/dashboard/ad-engine?tab=integrations&meta=not_configured`);
    }
    oauthUrl.searchParams.set("config_id", configId);
  } else {
    oauthUrl.searchParams.set("scope", "ads_read,ads_management,pages_show_list,pages_read_engagement,pages_manage_ads");
  }
  oauthUrl.searchParams.set("response_type", "code");
  oauthUrl.searchParams.set("state", state);

  const res = NextResponse.redirect(oauthUrl.toString());
  res.cookies.set("nova_meta_oauth_state", state, {
    httpOnly: true,
    secure: origin.startsWith("https://"),
    sameSite: "lax",
    path: "/api/ad-engine/meta",
    maxAge: 600,
  });
  return res;
}
