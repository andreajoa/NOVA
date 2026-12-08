import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { makeId } from "@/lib/ad-engine/crypto";
import { fetchPublicShopifyCatalog, scanStoreForMotionAds } from "@/lib/ad-engine/scanner";
import { ensureAdEngineSchema, isD1Configured } from "@/lib/ad-engine/schema";
import { normalizeAndValidatePublicUrl } from "@/lib/ad-engine/ssrf";
import { queryD1 } from "@/lib/db";

export const runtime = "nodejs";
export const maxDuration = 25;

const postSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("scan"),
    url: z.string().trim().min(3).max(2048),
  }),
  z.object({
    mode: z.literal("shopify_catalog"),
    url: z.string().trim().min(3).max(2048),
    limit: z.number().int().min(1).max(12).optional().default(6),
  }),
  z.object({
    mode: z.literal("manual"),
    title: z.string().trim().min(2).max(120),
    brandName: z.string().trim().min(1).max(60),
    sourceUrl: z.string().trim().min(3).max(2048),
    description: z.string().trim().max(400).optional().default(""),
    priceLabel: z.string().trim().max(48).optional().default(""),
    imageUrl: z.string().trim().max(2048).optional().default(""),
    platform: z.string().trim().max(40).optional().default("Custom Web"),
  }),
]);

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isD1Configured()) {
    return NextResponse.json({ error: "Database is not configured in this environment." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = postSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product payload." },
      { status: 400 },
    );
  }

  try {
    await ensureAdEngineSchema();

    if (parsed.data.mode === "scan") {
      const id = makeId("prod");
      const scan = await scanStoreForMotionAds(parsed.data.url);
      await queryD1(
        `INSERT INTO ad_products
          (id, user_id, store_id, domain, source_url, title, brand_name, description, price_label, image_url, platform, readiness_score)
         VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          userId,
          scan.domain,
          scan.url,
          scan.title,
          scan.brandName,
          scan.description.slice(0, 400),
          scan.priceLabel,
          scan.imageUrl,
          scan.platform,
          scan.readinessScore,
        ],
      );
      return NextResponse.json({
        product: {
          id,
          user_id: userId,
          store_id: null,
          domain: scan.domain,
          source_url: scan.url,
          title: scan.title,
          brand_name: scan.brandName,
          description: scan.description.slice(0, 400),
          price_label: scan.priceLabel,
          image_url: scan.imageUrl,
          platform: scan.platform,
          readiness_score: scan.readinessScore,
          created_at: new Date().toISOString(),
        },
        scan,
      });
    }

    if (parsed.data.mode === "shopify_catalog") {
      const { domain, products } = await fetchPublicShopifyCatalog(
        parsed.data.url,
        parsed.data.limit,
      );
      const storeId = makeId("str");
      await queryD1(
        `INSERT INTO ad_stores (id, user_id, provider, shop_domain, access_token_enc, status, last_sync_at)
         VALUES (?, ?, 'shopify-public', ?, '', 'connected', datetime('now'))`,
        [storeId, userId, domain],
      );
      const inserted = [];
      for (const p of products) {
        const id = makeId("prod");
        const brand = (p.vendor || domain.split(".")[0] || domain).slice(0, 42);
        const img = p.images[0] || "";
        const score = Math.min(
          100,
          (img ? 25 : 6) + (p.priceLabel ? 25 : 8) + (p.description.length >= 20 ? 20 : 10) + 25,
        );
        await queryD1(
          `INSERT INTO ad_products
            (id, user_id, store_id, domain, source_url, title, brand_name, description, price_label, image_url, platform, readiness_score)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Shopify', ?)`,
          [id, userId, storeId, domain, p.productUrl, p.title, brand, p.description.slice(0, 400), p.priceLabel, img, score],
        );
        inserted.push({
          id,
          user_id: userId,
          store_id: storeId,
          domain,
          source_url: p.productUrl,
          title: p.title,
          brand_name: brand,
          description: p.description.slice(0, 400),
          price_label: p.priceLabel,
          image_url: img,
          platform: "Shopify",
          readiness_score: score,
          created_at: new Date().toISOString(),
        });
      }
      return NextResponse.json({
        ok: true,
        domain,
        imported: inserted.length,
        products: inserted,
      });
    }

    const id = makeId("prod");
    const validatedUrl = normalizeAndValidatePublicUrl(parsed.data.sourceUrl);
    const domain = validatedUrl.hostname.toLowerCase().replace(/^www\./, "");
    const safeImage = parsed.data.imageUrl
      ? normalizeAndValidatePublicUrl(parsed.data.imageUrl).toString()
      : "";
    const readiness =
      (safeImage ? 25 : 5) +
      (parsed.data.priceLabel ? 25 : 8) +
      (parsed.data.description.length >= 20 ? 25 : 10) +
      20;

    await queryD1(
      `INSERT INTO ad_products
        (id, user_id, store_id, domain, source_url, title, brand_name, description, price_label, image_url, platform, readiness_score)
       VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        userId,
        domain,
        validatedUrl.toString(),
        parsed.data.title,
        parsed.data.brandName,
        parsed.data.description,
        parsed.data.priceLabel,
        safeImage,
        parsed.data.platform,
        Math.min(100, readiness),
      ],
    );

    return NextResponse.json({
      product: {
        id,
        user_id: userId,
        store_id: null,
        domain,
        source_url: validatedUrl.toString(),
        title: parsed.data.title,
        brand_name: parsed.data.brandName,
        description: parsed.data.description,
        price_label: parsed.data.priceLabel,
        image_url: safeImage,
        platform: parsed.data.platform,
        readiness_score: Math.min(100, readiness),
        created_at: new Date().toISOString(),
      },
    });
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : "Could not save product.";
    const isSecurityOrSyntax =
      /private, local|loopback ip|internal ip|invalid url|valid public|only http|standard ports|credentials/i.test(
        rawMsg,
      );
    const isUpstream = /^(BLOCKED_BY_STORE|PAGE_NOT_FOUND|UPSTREAM_ERROR|EMPTY_PAGE|TIMEOUT|DNS_ERROR|FETCH_ERROR|NO_SHOPIFY_CATALOG):/.test(
      rawMsg,
    );
    const cleanMsg = rawMsg.replace(/^[A-Z_]+:\s*/, "");
    return NextResponse.json(
      { error: cleanMsg },
      { status: isSecurityOrSyntax ? 400 : isUpstream ? 422 : 500 },
    );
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
    return NextResponse.json({ error: "Valid product id is required." }, { status: 400 });
  }

  try {
    await ensureAdEngineSchema();
    await queryD1(`DELETE FROM ad_products WHERE id = ? AND user_id = ?`, [id, userId]);
    return NextResponse.json({ ok: true, id });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete product.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
