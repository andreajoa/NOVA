import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { isWorkersAiConfigured } from "@/lib/ad-engine/ai";
import { ensureAdEngineSchema, isD1Configured } from "@/lib/ad-engine/schema";
import { d1Rows, queryD1 } from "@/lib/db";

export const runtime = "nodejs";

function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_BUCKET &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      (process.env.R2_ENDPOINT || process.env.NOVA_CF_R2_ENDPOINT || process.env.CLOUDFLARE_R2_ENDPOINT),
  );
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const integrations = {
    d1: isD1Configured(),
    r2: isR2Configured(),
    workersAi: isWorkersAiConfigured(),
    shopify: Boolean(process.env.SHOPIFY_CLIENT_ID && process.env.SHOPIFY_CLIENT_SECRET),
    meta: Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET),
    renderRunner: Boolean(isR2Configured() && (process.env.RENDER_CALLBACK_SECRET || process.env.CRON_SECRET)),
    novamail: Boolean(process.env.NOVAMAIL_API_KEY),
    stripeAdPlans: Boolean(
      process.env.STRIPE_PRICE_AD_STARTER_MONTHLY &&
        process.env.STRIPE_PRICE_AD_GROWTH_MONTHLY &&
        process.env.STRIPE_PRICE_AD_SCALE_MONTHLY,
    ),
  };

  if (!integrations.d1) {
    return NextResponse.json({
      stores: [],
      products: [],
      metaAccounts: [],
      metrics: [],
      creatives: [],
      renderJobs: [],
      fatigueSummary: {
        total: 0,
        healthy: 0,
        watch: 0,
        fatigued: 0,
        critical: 0,
        totalSpendUsd: 0,
        avgFatigueScore: 0,
      },
      integrations,
    });
  }

  try {
    await ensureAdEngineSchema();

    const [storesRes, productsRes, metaRes, metricsRes, creativesRes, jobsRes] = await Promise.all([
      queryD1(
        `SELECT id, provider, shop_domain, status, last_sync_at, created_at
         FROM ad_stores WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
        [userId],
      ),
      queryD1(
        `SELECT id, user_id, store_id, domain, source_url, title, brand_name, description,
                price_label, image_url, platform, readiness_score, created_at
         FROM ad_products WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`,
        [userId],
      ),
      queryD1(
        `SELECT id, ad_account_id, account_name, currency, status, last_sync_at, created_at
         FROM ad_meta_accounts WHERE user_id = ? ORDER BY created_at DESC LIMIT 25`,
        [userId],
      ),
      queryD1(
        `SELECT id, user_id, ad_external_id, ad_name, campaign_name, spend_usd, impressions,
                clicks, ctr_pct, prev_ctr_pct, frequency, roas, prev_roas, cpa_usd,
                fatigue_score, fatigue_level, recommendation, recorded_at
         FROM ad_metrics WHERE user_id = ? ORDER BY fatigue_score DESC, spend_usd DESC LIMIT 200`,
        [userId],
      ),
      queryD1(
        `SELECT id, user_id, product_id, title, template_id, ratio, status, payload_json,
                r2_mp4_url, r2_thumb_url, meta_ad_id, meta_status, created_at, updated_at
         FROM ad_creatives WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`,
        [userId],
      ),
      queryD1(
        `SELECT id, creative_id, runner_ref, status, error_message, output_url, created_at, updated_at
         FROM ad_render_jobs WHERE user_id = ? ORDER BY created_at DESC LIMIT 60`,
        [userId],
      ),
    ]);

    const metrics = d1Rows(metricsRes);
    let healthy = 0;
    let watch = 0;
    let fatigued = 0;
    let critical = 0;
    let totalSpendUsd = 0;
    let totalScore = 0;

    for (const row of metrics) {
      const level = String(row.fatigue_level ?? "healthy");
      if (level === "critical") critical += 1;
      else if (level === "fatigued") fatigued += 1;
      else if (level === "watch") watch += 1;
      else healthy += 1;
      totalSpendUsd += Number(row.spend_usd ?? 0) || 0;
      totalScore += Number(row.fatigue_score ?? 0) || 0;
    }

    return NextResponse.json({
      stores: d1Rows(storesRes),
      products: d1Rows(productsRes),
      metaAccounts: d1Rows(metaRes),
      metrics,
      creatives: d1Rows(creativesRes),
      renderJobs: d1Rows(jobsRes),
      fatigueSummary: {
        total: metrics.length,
        healthy,
        watch,
        fatigued,
        critical,
        totalSpendUsd: Number(totalSpendUsd.toFixed(2)),
        avgFatigueScore: metrics.length > 0 ? Math.round(totalScore / metrics.length) : 0,
      },
      integrations,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load Ad Engine overview.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
