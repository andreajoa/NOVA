import { NextResponse } from "next/server";
import { verifyShopifyHmacBase64 } from "@/lib/ad-engine/crypto";
import { ensureAdEngineSchema, isD1Configured } from "@/lib/ad-engine/schema";
import { rows,setup } from "@/lib/ads/storage";
import { queryD1 } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const secret = (process.env.SHOPIFY_CLIENT_SECRET || "").trim();
  if (!secret) {
    return NextResponse.json({ error: "Shopify webhook secret not configured." }, { status: 503 });
  }

  const rawBody = await req.text();
  const headerHmac = req.headers.get("x-shopify-hmac-sha256") || "";
  if (!verifyShopifyHmacBase64(rawBody, headerHmac, secret)) {
    return NextResponse.json({ error: "Invalid Shopify HMAC signature." }, { status: 401 });
  }

  const topic = (req.headers.get("x-shopify-topic") || "").toLowerCase();
  const shopDomain = (req.headers.get("x-shopify-shop-domain") || "").trim().toLowerCase();

  let parsedBody: Record<string, unknown> = {};
  try {
    parsedBody = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const effectiveShop = (shopDomain || String(parsedBody.shop_domain || "")).trim().toLowerCase();

  if(topic==="orders/paid" && shopDomain && parsedBody.financial_status==="paid" && !parsedBody.test){
    const landing=new URL(String(parsedBody.landing_site||"/"),"https://"+shopDomain)
    const id=landing.searchParams.get("nova_id")
    const amount=Number(parsedBody.total_price)
    const currency=String(parsedBody.currency)
    const order=String(parsedBody.id)
    if(id && amount>0 && /^[A-Z]{3}$/.test(currency) && /^\d+$/.test(order)){
      await setup()
      await rows("INSERT OR IGNORE INTO nova_sales(source,event,id,amount,currency) SELECT 'shopify',?,a.id,?,? FROM nova_ads a JOIN ad_stores s ON a.owner=s.user_id WHERE s.provider='shopify' AND s.shop_domain=? AND s.status='connected' AND a.id=?",shopDomain+"/"+order,amount,currency,shopDomain,id)
    }
  }
  if (
    isD1Configured() &&
    effectiveShop &&
    (topic === "shop/redact" || topic === "app/uninstalled")
  ) {
    try {
      await ensureAdEngineSchema();
      await queryD1(
        `UPDATE ad_stores
         SET access_token_enc = '', status = 'disconnected'
         WHERE provider = 'shopify' AND shop_domain = ?`,
        [effectiveShop],
      );
      if (topic === "shop/redact") {
        await queryD1(
          `DELETE FROM ad_products WHERE domain = ? AND platform = 'Shopify'`,
          [effectiveShop],
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Webhook DB cleanup error";
      return NextResponse.json({ error: msg }, { status: 500 });
    }
  }

  // Mandatory Shopify GDPR topics (customers/data_request, customers/redact) acknowledge with 200
  // because NOVA stores zero end-customer PII from Shopify orders.
  return NextResponse.json({
    ok: true,
    topic: topic || "unknown",
    shop: effectiveShop || "unknown",
    customerPiiStored: false,
  });
}
