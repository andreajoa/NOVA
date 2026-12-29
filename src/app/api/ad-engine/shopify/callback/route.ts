import { novaOrigin } from "@/lib/ads/origin";
import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  encryptToken,
  makeId,
  safeEqual,
  signHmacHex,
  verifyShopifyQueryHmac,
} from "@/lib/ad-engine/crypto";
import { ensureAdEngineSchema, isD1Configured } from "@/lib/ad-engine/schema";
import { queryD1 } from "@/lib/db";

export const runtime = "nodejs";
export const maxDuration = 25;

const SHOP_DOMAIN_RE = /^[a-z0-9][a-z0-9-]{0,61}\.myshopify\.com$/i;

interface ShopifyProductNode {
  title?: string;
  handle?: string;
  description?: string;
  vendor?: string;
  featuredImage?: { url?: string } | null;
  priceRangeV2?: {
    minVariantPrice?: { amount?: string; currencyCode?: string };
  };
}

export async function GET(req: Request) {
  const { userId } = await auth();
  const url = new URL(req.url);
  const origin = novaOrigin(req);
  const dashUrl = `${origin}/dashboard/ad-engine?tab=products`;

  if (!userId) {
    return NextResponse.redirect(
      `${origin}/sign-in?redirect_url=/dashboard/ad-engine`,
    );
  }

  const clientId = (process.env.SHOPIFY_CLIENT_ID || "").trim();
  const clientSecret = (process.env.SHOPIFY_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${origin}/dashboard/ad-engine?tab=integrations&shopify=not_configured`,
    );
  }

  const shop = (url.searchParams.get("shop") || "").trim().toLowerCase();
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  const cookieStore = await cookies();
  const storedState = cookieStore.get("nova_shopify_oauth_state")?.value || "";

  if (
    !SHOP_DOMAIN_RE.test(shop) ||
    !code ||
    !state ||
    !storedState ||
    !safeEqual(state, storedState) ||
    !verifyShopifyQueryHmac(url.searchParams, clientSecret)
  ) {
    return NextResponse.redirect(
      `${origin}/dashboard/ad-engine?tab=integrations&shopify=invalid_hmac`,
    );
  }

  let decoded = "";
  try {
    decoded = Buffer.from(state, "base64url").toString("utf8");
  } catch {
    return NextResponse.redirect(
      `${origin}/dashboard/ad-engine?tab=integrations&shopify=invalid_state`,
    );
  }

  const parts = decoded.split(":");
  if (parts.length !== 5) {
    return NextResponse.redirect(
      `${origin}/dashboard/ad-engine?tab=integrations&shopify=invalid_state`,
    );
  }
  const [stateUser, stateShop, nonce, issuedAt, givenSig] = parts;
  const expectedSig = signHmacHex(
    `${stateUser}:${stateShop}:${nonce}:${issuedAt}`,
    clientSecret,
  );
  if (
    stateUser !== userId ||
    stateShop !== shop ||
    !safeEqual(givenSig, expectedSig) ||
    Date.now() - Number(issuedAt) > 10 * 60_000
  ) {
    return NextResponse.redirect(
      `${origin}/dashboard/ad-engine?tab=integrations&shopify=expired_state`,
    );
  }

  try {
    const tokenRes = await fetch(`https://${shop}/admin/oauth/access_token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!tokenRes.ok) {
      return NextResponse.redirect(
        `${origin}/dashboard/ad-engine?tab=integrations&shopify=token_failed`,
      );
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    const accessToken = tokenJson.access_token || "";
    if (!accessToken) {
      return NextResponse.redirect(
        `${origin}/dashboard/ad-engine?tab=integrations&shopify=missing_token`,
      );
    }

    if (!isD1Configured()) throw Error("Storage unavailable");
    let ordersReady = false;
    {
      await ensureAdEngineSchema();
      const storeId = makeId("shp");
      await queryD1(
        `DELETE FROM ad_stores WHERE user_id = ? AND provider = 'shopify' AND shop_domain = ?`,
        [userId, shop],
      );
      await queryD1(
        `INSERT INTO ad_stores (id, user_id, provider, shop_domain, access_token_enc, status, last_sync_at)
         VALUES (?, ?, 'shopify', ?, ?, 'connected', datetime('now'))`,
        [storeId, userId, shop, encryptToken(accessToken)],
      );

      const endpoint = `https://${shop}/admin/api/2026-10/graphql.json`;
      if (
        (tokenJson as { scope?: string }).scope
          ?.split(",")
          .some((s) => s.trim() === "read_orders")
      ) {
        const sub = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Shopify-Access-Token": accessToken,
          },
          body: JSON.stringify({
            query:
              "mutation Register($uri: URL!) { webhookSubscriptionCreate(topic: ORDERS_PAID, webhookSubscription:{uri:$uri,format:JSON}) { webhookSubscription { id } userErrors {message} } }",
            variables: { uri: origin + "/api/ad-engine/shopify/webhooks" },
          }),
          signal: AbortSignal.timeout(8000),
        }).catch(() => null);
        const registration = sub?.ok
          ? await sub.json().catch(() => null)
          : null;
        const result = registration?.data?.webhookSubscriptionCreate;
        ordersReady = Boolean(
          result?.webhookSubscription?.id &&
          !result.userErrors?.length &&
          !registration.errors?.length,
        );
      }
      // Pull up to 25 active products via Admin GraphQL
      const gqlQuery = `{
        products(first: 25, query: "status:active") {
          nodes {
            title
            handle
            description
            vendor
            featuredImage { url }
            priceRangeV2 { minVariantPrice { amount currencyCode } }
          }
        }
      }`;
      const gqlRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": accessToken,
        },
        body: JSON.stringify({ query: gqlQuery }),
        signal: AbortSignal.timeout(12_000),
      });

      if (!gqlRes.ok) throw Error("Catalog unavailable");
      {
        const gqlJson = (await gqlRes.json()) as {
          errors?: unknown[];
          data?: { products?: { nodes?: ShopifyProductNode[] } };
        };
        const nodes = gqlJson.data?.products?.nodes;
        if (gqlJson.errors?.length || !Array.isArray(nodes))
          throw Error("Invalid catalog");
        for (const p of nodes) {
          const title = String(p.title || "")
            .trim()
            .slice(0, 120);
          if (!title) continue;
          const handle = String(p.handle || "").trim();
          const sourceUrl = handle
            ? `https://${shop}/products/${handle}`
            : `https://${shop}`;
          const amount = p.priceRangeV2?.minVariantPrice?.amount;
          const cur = p.priceRangeV2?.minVariantPrice?.currencyCode || "USD";
          const priceLabel =
            amount && Number.isFinite(Number(amount))
              ? new Intl.NumberFormat(cur === "BRL" ? "pt-BR" : "en-US", {
                  style: "currency",
                  currency: cur,
                }).format(Number(amount))
              : "";
          const imageUrl = String(p.featuredImage?.url || "").trim();
          const description = String(p.description || "")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 360);
          const readiness =
            (imageUrl ? 30 : 8) +
            (priceLabel ? 25 : 8) +
            (description.length >= 20 ? 25 : 10) +
            20;

          await queryD1(
            `DELETE FROM ad_products WHERE user_id = ? AND source_url = ?`,
            [userId, sourceUrl],
          );
          await queryD1(
            `INSERT INTO ad_products
              (id, user_id, store_id, domain, source_url, title, brand_name, description, price_label, image_url, platform, readiness_score)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Shopify', ?)`,
            [
              makeId("prod"),
              userId,
              storeId,
              shop,
              sourceUrl,
              title,
              String(p.vendor || shop.replace(".myshopify.com", "")).slice(
                0,
                60,
              ),
              description,
              priceLabel,
              imageUrl,
              Math.min(100, readiness),
            ],
          );
        }
      }
    }

    const res = NextResponse.redirect(
      `${dashUrl}&shopify=${ordersReady ? "connected" : "orders_unavailable"}`,
    );
    res.cookies.set("nova_shopify_oauth_state", "", {
      path: "/api/ad-engine/shopify",
      maxAge: 0,
    });
    return res;
  } catch {
    return NextResponse.redirect(
      `${origin}/dashboard/ad-engine?tab=integrations&shopify=sync_error`,
    );
  }
}
