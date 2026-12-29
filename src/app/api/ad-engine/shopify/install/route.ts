import crypto from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { signHmacHex } from "@/lib/ad-engine/crypto";

export const runtime = "nodejs";

const SHOP_DOMAIN_RE = /^[a-z0-9][a-z0-9-]{0,61}\.myshopify\.com$/i;

export async function GET(req: Request) {
  const { userId } = await auth();
  const url = new URL(req.url);
  const origin = (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/$/, "");

  if (!userId) {
    return NextResponse.redirect(`${origin}/sign-in?redirect_url=/dashboard/ad-engine`);
  }

  const clientId = (process.env.SHOPIFY_CLIENT_ID || "").trim();
  const clientSecret = (process.env.SHOPIFY_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${origin}/dashboard/ad-engine?tab=integrations&shopify=not_configured`,
    );
  }

  const rawShop = (url.searchParams.get("shop") || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
  const normalizedShop = rawShop.endsWith(".myshopify.com")
    ? rawShop
    : rawShop && !rawShop.includes(".")
      ? `${rawShop}.myshopify.com`
      : rawShop;

  if (!SHOP_DOMAIN_RE.test(normalizedShop)) {
    return NextResponse.redirect(
      `${origin}/dashboard/ad-engine?tab=integrations&shopify=invalid_shop`,
    );
  }

  const nonce = crypto.randomBytes(16).toString("hex");
  const issuedAt = String(Date.now());
  const raw = `${userId}:${normalizedShop}:${nonce}:${issuedAt}`;
  const sig = signHmacHex(raw, clientSecret);
  const state = Buffer.from(`${raw}:${sig}`, "utf8").toString("base64url");

  const redirectUri = `${origin}/api/ad-engine/shopify/callback`;
  const authUrl = new URL(`https://${normalizedShop}/admin/oauth/authorize`);
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("scope", "read_products,read_orders");
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("state", state);

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set("nova_shopify_oauth_state", state, {
    httpOnly: true,
    secure: origin.startsWith("https://"),
    sameSite: "lax",
    path: "/api/ad-engine/shopify",
    maxAge: 600,
  });
  return res;
}
