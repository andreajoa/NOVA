import { novaOrigin } from "@/lib/ads/origin";
import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { encryptToken, makeId, safeEqual, signHmacHex } from "@/lib/ad-engine/crypto";
import { ensureAdEngineSchema, isD1Configured } from "@/lib/ad-engine/schema";
import { queryD1 } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { userId } = await auth();
  const url = new URL(req.url);
  const origin = novaOrigin(req);
  const dashUrl = `${origin}/dashboard/ad-engine?tab=integrations`;

  if (!userId) {
    return NextResponse.redirect(`${origin}/sign-in?redirect_url=/dashboard/ad-engine`);
  }

  const appId = (process.env.META_APP_ID || "").trim();
  const appSecret = (process.env.META_APP_SECRET || "").trim();
  if (!appId || !appSecret) {
    return NextResponse.redirect(`${dashUrl}&meta=not_configured`);
  }

  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  const cookieStore = await cookies();
  const storedState = cookieStore.get("nova_meta_oauth_state")?.value || "";

  if (!code || !state || !storedState || !safeEqual(state, storedState)) {
    return NextResponse.redirect(`${dashUrl}&meta=invalid_state`);
  }

  let decoded = "";
  try {
    decoded = Buffer.from(state, "base64url").toString("utf8");
  } catch {
    return NextResponse.redirect(`${dashUrl}&meta=invalid_state`);
  }
  const parts = decoded.split(":");
  if (parts.length !== 4) {
    return NextResponse.redirect(`${dashUrl}&meta=invalid_state`);
  }
  const [stateUser, nonce, issuedAt, givenSig] = parts;
  const expectedSig = signHmacHex(`${stateUser}:${nonce}:${issuedAt}`, appSecret);
  if (
    stateUser !== userId ||
    !safeEqual(givenSig, expectedSig) ||
    Date.now() - Number(issuedAt) > 10 * 60_000
  ) {
    return NextResponse.redirect(`${dashUrl}&meta=expired_state`);
  }

  try {
    const redirectUri = `${origin}/api/ad-engine/meta/callback`;
    const tokenUrl = new URL("https://graph.facebook.com/v25.0/oauth/access_token");
    tokenUrl.searchParams.set("client_id", appId);
    tokenUrl.searchParams.set("client_secret", appSecret);
    tokenUrl.searchParams.set("redirect_uri", redirectUri);
    tokenUrl.searchParams.set("code", code);

    const tokenRes = await fetch(tokenUrl.toString(), { signal: AbortSignal.timeout(10_000) });
    if (!tokenRes.ok) {
      return NextResponse.redirect(`${dashUrl}&meta=token_exchange_failed`);
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    let accessToken = tokenJson.access_token || "";
    if (!accessToken) {
      return NextResponse.redirect(`${dashUrl}&meta=missing_token`);
    }

    // Attempt upgrade to long-lived token
    try {
      const llUrl = new URL("https://graph.facebook.com/v25.0/oauth/access_token");
      llUrl.searchParams.set("grant_type", "fb_exchange_token");
      llUrl.searchParams.set("client_id", appId);
      llUrl.searchParams.set("client_secret", appSecret);
      llUrl.searchParams.set("fb_exchange_token", accessToken);
      const llRes = await fetch(llUrl.toString(), { signal: AbortSignal.timeout(8_000) });
      if (llRes.ok) {
        const llJson = (await llRes.json()) as { access_token?: string };
        if (llJson.access_token) accessToken = llJson.access_token;
      }
    } catch {
      // Keep short-lived token if long-lived exchange times out
    }

    const acctUrl = new URL("https://graph.facebook.com/v25.0/me/adaccounts");
    acctUrl.searchParams.set("fields", "id,account_id,name,currency,account_status");
    acctUrl.searchParams.set("limit", "10");
    acctUrl.searchParams.set("access_token", accessToken);

    const acctRes = await fetch(acctUrl.toString(), { signal: AbortSignal.timeout(10_000) });
    const acctJson = acctRes.ok
      ? ((await acctRes.json()) as {
          data?: Array<{ id?: string; name?: string; currency?: string }>;
        })
      : { data: [] };

    const accounts = acctJson.data ?? [];
    if (!accounts.length || !isD1Configured()) return NextResponse.redirect(`${dashUrl}&meta=oauth_error`);
    if (isD1Configured()) {
      await ensureAdEngineSchema();
      const encrypted = encryptToken(accessToken);
      const list =
        accounts.length > 0
          ? accounts
          : [{ id: "act_pending", name: "Connected Meta User", currency: "USD" }];
      for (const acc of list.slice(0, 10)) {
        const adAccountId = String(acc.id || "act_pending").slice(0, 64);
        await queryD1(
          `DELETE FROM ad_meta_accounts WHERE user_id = ? AND ad_account_id = ?`,
          [userId, adAccountId],
        );
        await queryD1(
          `INSERT INTO ad_meta_accounts
            (id, user_id, ad_account_id, account_name, access_token_enc, currency, status, last_sync_at)
           VALUES (?, ?, ?, ?, ?, ?, 'connected', datetime('now'))`,
          [
            makeId("meta"),
            userId,
            adAccountId,
            String(acc.name || adAccountId).slice(0, 120),
            encrypted,
            String(acc.currency || "USD").slice(0, 10),
          ],
        );
      }
    }

    const res = NextResponse.redirect(`${dashUrl}&meta=connected`);
    res.cookies.set("nova_meta_oauth_state", "", { path: "/api/ad-engine/meta", maxAge: 0 });
    return res;
  } catch {
    return NextResponse.redirect(`${dashUrl}&meta=oauth_error`);
  }
}
