import { queryD1 } from "@/lib/db";

let schemaPromise: Promise<void> | null = null;

export function isD1Configured(): boolean {
  return Boolean(
    (process.env.NOVA_CF_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID) &&
    (process.env.NOVA_CF_D1_DATABASE_ID || process.env.CLOUDFLARE_D1_DATABASE_ID) &&
    (process.env.NOVA_CF_API_TOKEN || process.env.CLOUDFLARE_API_TOKEN),
  );
}

const STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS ad_stores (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT 'url',
    shop_domain TEXT NOT NULL,
    access_token_enc TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'connected',
    last_sync_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ad_stores_user ON ad_stores(user_id)`,
  `CREATE TABLE IF NOT EXISTS ad_products (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    store_id TEXT,
    domain TEXT NOT NULL,
    source_url TEXT NOT NULL,
    title TEXT NOT NULL,
    brand_name TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    price_label TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    platform TEXT NOT NULL DEFAULT 'Custom Web',
    readiness_score INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ad_products_user ON ad_products(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS ad_meta_accounts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    ad_account_id TEXT NOT NULL,
    account_name TEXT NOT NULL DEFAULT '',
    access_token_enc TEXT NOT NULL DEFAULT '',
    currency TEXT NOT NULL DEFAULT 'USD',
    status TEXT NOT NULL DEFAULT 'connected',
    last_sync_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ad_meta_user ON ad_meta_accounts(user_id)`,
  `CREATE TABLE IF NOT EXISTS ad_metrics (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    ad_external_id TEXT NOT NULL,
    ad_name TEXT NOT NULL,
    campaign_name TEXT NOT NULL DEFAULT '',
    spend_usd REAL NOT NULL DEFAULT 0,
    impressions INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0,
    ctr_pct REAL NOT NULL DEFAULT 0,
    prev_ctr_pct REAL NOT NULL DEFAULT 0,
    frequency REAL NOT NULL DEFAULT 0,
    roas REAL NOT NULL DEFAULT 0,
    prev_roas REAL NOT NULL DEFAULT 0,
    cpa_usd REAL NOT NULL DEFAULT 0,
    fatigue_score INTEGER NOT NULL DEFAULT 0,
    fatigue_level TEXT NOT NULL DEFAULT 'healthy',
    recommendation TEXT NOT NULL DEFAULT '',
    recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ad_metrics_user ON ad_metrics(user_id, fatigue_score DESC)`,
  `CREATE TABLE IF NOT EXISTS ad_creatives (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    product_id TEXT,
    title TEXT NOT NULL,
    template_id TEXT NOT NULL,
    ratio TEXT NOT NULL DEFAULT '9:16',
    status TEXT NOT NULL DEFAULT 'draft',
    payload_json TEXT NOT NULL,
    r2_mp4_url TEXT NOT NULL DEFAULT '',
    r2_thumb_url TEXT NOT NULL DEFAULT '',
    meta_ad_id TEXT NOT NULL DEFAULT '',
    meta_status TEXT NOT NULL DEFAULT 'PAUSED',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ad_creatives_user ON ad_creatives(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS ad_render_jobs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    creative_id TEXT NOT NULL,
    runner_ref TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'queued',
    error_message TEXT NOT NULL DEFAULT '',
    output_url TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ad_jobs_user ON ad_render_jobs(user_id, created_at DESC)`,
];

/** Idempotent, additive-only D1 schema bootstrap (never alters or drops existing NOVA tables). */
export async function ensureAdEngineSchema(): Promise<void> {
  if (!isD1Configured()) return;
  if (!schemaPromise) {
    schemaPromise = (async () => {
      for (const sql of STATEMENTS) {
        await queryD1(sql, []);
      }
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  await schemaPromise;
}
