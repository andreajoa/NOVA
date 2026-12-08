import { makeId, safeEqual, signHmacHex } from "./crypto";
import { sendViaNovaMail } from "./novamail";
import { buildNovaProspectEmail } from "./prospector-email";
import { scanStoreForMotionAds } from "./scanner";
import { isD1Configured } from "./schema";
import { d1Rows, queryD1 } from "@/lib/db";

export const TOTAL_SEQUENCE_STEPS = 4; // Steps 0, 1, 2, 3
const STEP_GAP_DAYS = [0, 3, 4, 5];

const WEBMAIL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "hotmail.com",
  "hotmail.co.uk", "outlook.com", "live.com", "msn.com", "icloud.com",
  "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "zoho.com",
  "yandex.com", "gmx.com", "mail.com", "fastmail.com",
]);

const BLOCKED_LOCAL_PREFIXES = new Set([
  "noreply", "no-reply", "donotreply", "do-not-reply", "postmaster", "mailer-daemon",
  "abuse", "dmca", "privacy", "gdpr", "dpo", "legal", "compliance", "security",
  "webmaster", "hostmaster", "root", "unsubscribe", "bounce", "spam", "jobs", "careers",
]);

export interface ProspectorSettings {
  id: number;
  sending_enabled: number;
  brake_tripped: number;
  brake_reason: string;
  warmup_start_date: string;
  daily_initial_cap: number;
  daily_weekly_step: number;
  daily_max_cap: number;
  from_name: string;
  from_email: string;
  reply_to: string;
  postal_address: string;
  updated_at: string;
}

export interface SesHealth {
  sentToday: number;
  sent7d: number;
  bounced7d: number;
  complained7d: number;
  bounceRate7dPct: number;
  effectiveDailyCap: number;
  remainingToday: number;
  warmupWeek: number;
  shouldTripBrake: boolean;
  brakeReason: string;
}

export interface ProspectRow {
  id: string;
  domain: string;
  company: string;
  email: string;
  country: string;
  niche: string;
  source: string;
  status: string;
  platform: string;
  readiness_score: number | null;
  grade: string;
  price_label: string;
  image_count: number;
  has_pixel: number;
  gaps_json: string;
  current_step: number;
  next_send_at: string | null;
  last_error: string;
  created_at: string;
  updated_at: string;
}

let prospectorSchemaReady: Promise<void> | null = null;

const PROSPECTOR_DDL: string[] = [
  `CREATE TABLE IF NOT EXISTS nova_prospector_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    sending_enabled INTEGER NOT NULL DEFAULT 0,
    brake_tripped INTEGER NOT NULL DEFAULT 0,
    brake_reason TEXT NOT NULL DEFAULT '',
    warmup_start_date TEXT NOT NULL DEFAULT (date('now')),
    daily_initial_cap INTEGER NOT NULL DEFAULT 20,
    daily_weekly_step INTEGER NOT NULL DEFAULT 60,
    daily_max_cap INTEGER NOT NULL DEFAULT 500,
    from_name TEXT NOT NULL DEFAULT 'NOVA',
    from_email TEXT NOT NULL DEFAULT 'hello@mail.novvideos.online',
    reply_to TEXT NOT NULL DEFAULT 'hello@novvideos.online',
    postal_address TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `INSERT OR IGNORE INTO nova_prospector_settings (id) VALUES (1)`,
  `CREATE TABLE IF NOT EXISTS nova_prospects (
    id TEXT PRIMARY KEY,
    domain TEXT NOT NULL UNIQUE,
    company TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    country TEXT NOT NULL DEFAULT 'GB',
    niche TEXT NOT NULL DEFAULT 'E-Commerce',
    source TEXT NOT NULL DEFAULT 'osm',
    status TEXT NOT NULL DEFAULT 'new',
    platform TEXT NOT NULL DEFAULT '',
    readiness_score INTEGER,
    grade TEXT NOT NULL DEFAULT '',
    price_label TEXT NOT NULL DEFAULT '',
    image_count INTEGER NOT NULL DEFAULT 0,
    has_pixel INTEGER NOT NULL DEFAULT 0,
    gaps_json TEXT NOT NULL DEFAULT '[]',
    current_step INTEGER NOT NULL DEFAULT 0,
    next_send_at TEXT,
    last_error TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_nova_prospects_status ON nova_prospects(status, next_send_at, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_nova_prospects_email ON nova_prospects(email)`,
  `CREATE TABLE IF NOT EXISTS nova_prospect_emails (
    id TEXT PRIMARY KEY,
    prospect_id TEXT NOT NULL,
    step INTEGER NOT NULL,
    to_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    provider_message_id TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'sent',
    error_message TEXT NOT NULL DEFAULT '',
    sent_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_event_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_nova_pemails_sent ON nova_prospect_emails(sent_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_nova_pemails_msgid ON nova_prospect_emails(provider_message_id)`,
  `CREATE TABLE IF NOT EXISTS nova_prospect_suppressions (
    id TEXT PRIMARY KEY,
    value TEXT NOT NULL UNIQUE,
    kind TEXT NOT NULL DEFAULT 'email',
    reason TEXT NOT NULL DEFAULT 'manual',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS nova_webhook_events (
    id TEXT PRIMARY KEY,
    provider TEXT NOT NULL DEFAULT 'novamail',
    external_event_id TEXT NOT NULL UNIQUE,
    event_type TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
];

export async function ensureProspectorSchema(): Promise<void> {
  if (!isD1Configured()) return;
  if (!prospectorSchemaReady) {
    prospectorSchemaReady = (async () => {
      for (const sql of PROSPECTOR_DDL) {
        await queryD1(sql, []);
      }
    })().catch((err) => {
      prospectorSchemaReady = null;
      throw err;
    });
  }
  await prospectorSchemaReady;
}

export function normalizeDomain(raw: string): string | null {
  const s = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/[/?#].*$/, "")
    .replace(/:\d+$/, "");
  if (!s || s.length > 180 || !s.includes(".")) return null;
  if (!/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,24}$/.test(s)) return null;
  if (s.includes("..")) return null;
  return s;
}

export function isValidBusinessEmail(raw: string, expectedDomain?: string): string | null {
  const e = String(raw || "").trim().toLowerCase();
  if (!e || e.length > 180 || !/^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,24}$/.test(e)) {
    return null;
  }
  const [local, dom] = e.split("@");
  if (!local || !dom || WEBMAIL_DOMAINS.has(dom)) return null;
  if (BLOCKED_LOCAL_PREFIXES.has(local)) return null;
  if (/\.(png|jpe?g|webp|gif|svg|css|js)$/i.test(dom)) return null;
  if (expectedDomain) {
    const cleanExp = normalizeDomain(expectedDomain);
    if (cleanExp && dom !== cleanExp && !dom.endsWith(`.${cleanExp}`)) return null;
  }
  return e;
}

export async function checkDomainMx(domainOrEmail: string): Promise<{ valid: boolean; host: string }> {
  const dom = domainOrEmail.includes("@") ? domainOrEmail.split("@")[1] ?? "" : domainOrEmail;
  const clean = normalizeDomain(dom);
  if (!clean) return { valid: false, host: "" };
  try {
    const res = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(clean)}&type=MX`,
      {
        headers: { Accept: "application/dns-json" },
        signal: AbortSignal.timeout(5_000),
      },
    );
    if (!res.ok) return { valid: false, host: "" };
    const data = (await res.json()) as {
      Status?: number;
      Answer?: Array<{ type?: number; data?: string }>;
    };
    const mx = (data.Answer ?? []).find(
      (a) => a.type === 15 && a.data && !a.data.trim().endsWith(" ."),
    );
    return mx ? { valid: true, host: String(mx.data).trim() } : { valid: false, host: "" };
  } catch {
    return { valid: false, host: "" };
  }
}

function unsubSecret(): string {
  return (
    process.env.CRON_SECRET ||
    process.env.NOVAMAIL_WEBHOOK_SECRET ||
    process.env.CLERK_SECRET_KEY ||
    ""
  ).trim();
}

export function signUnsubToken(email: string, prospectId = ""): string {
  const sec = unsubSecret();
  const payload = Buffer.from(
    JSON.stringify({ e: email.toLowerCase().trim(), p: prospectId }),
    "utf8",
  ).toString("base64url");
  if (!sec) return payload;
  const sig = signHmacHex(payload, sec).slice(0, 32);
  return `${payload}.${sig}`;
}

export function verifyUnsubToken(token: string): { email: string; prospectId: string } | null {
  const sec = unsubSecret();
  const parts = String(token || "").trim().split(".");
  if (parts.length !== 2 || !sec) return null;
  const [payload, sig] = parts;
  const expected = signHmacHex(payload, sec).slice(0, 32);
  if (!safeEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      e?: string;
      p?: string;
    };
    if (!parsed.e || !parsed.e.includes("@")) return null;
    return { email: parsed.e.toLowerCase().trim(), prospectId: String(parsed.p || "") };
  } catch {
    return null;
  }
}

export function buildUnsubscribeUrl(email: string, prospectId = "", baseUrl = "https://www.novvideos.online"): string {
  const token = signUnsubToken(email, prospectId);
  return `${baseUrl.replace(/\/+$/, "")}/api/ad-engine/unsubscribe?token=${encodeURIComponent(token)}`;
}

export async function getProspectorSettings(): Promise<ProspectorSettings> {
  await ensureProspectorSchema();
  const res = await queryD1(`SELECT * FROM nova_prospector_settings WHERE id = 1 LIMIT 1`, []);
  const row = d1Rows(res)[0] ?? {};
  return {
    id: 1,
    sending_enabled: Number(row.sending_enabled ?? 0),
    brake_tripped: Number(row.brake_tripped ?? 0),
    brake_reason: String(row.brake_reason ?? ""),
    warmup_start_date: String(row.warmup_start_date ?? new Date().toISOString().slice(0, 10)),
    daily_initial_cap: Number(row.daily_initial_cap ?? 20),
    daily_weekly_step: Number(row.daily_weekly_step ?? 60),
    daily_max_cap: Number(row.daily_max_cap ?? 500),
    from_name: String(row.from_name ?? "NOVA"),
    from_email: String(row.from_email ?? "hello@mail.novvideos.online"),
    reply_to: String(row.reply_to ?? "hello@novvideos.online"),
    postal_address: String(row.postal_address ?? ""),
    updated_at: String(row.updated_at ?? ""),
  };
}

export async function updateProspectorSettings(patch: {
  sending_enabled?: boolean;
  brake_tripped?: boolean;
  brake_reason?: string;
  warmup_start_date?: string;
  daily_initial_cap?: number;
  daily_weekly_step?: number;
  daily_max_cap?: number;
  from_name?: string;
  from_email?: string;
  reply_to?: string;
  postal_address?: string;
}): Promise<ProspectorSettings> {
  const cur = await getProspectorSettings();
  const next = {
    sending_enabled:
      typeof patch.sending_enabled === "boolean"
        ? patch.sending_enabled
          ? 1
          : 0
        : cur.sending_enabled,
    brake_tripped:
      typeof patch.brake_tripped === "boolean"
        ? patch.brake_tripped
          ? 1
          : 0
        : cur.brake_tripped,
    brake_reason:
      typeof patch.brake_reason === "string"
        ? patch.brake_reason.slice(0, 240)
        : patch.brake_tripped === false
          ? ""
          : cur.brake_reason,
    warmup_start_date:
      patch.warmup_start_date && /^\d{4}-\d{2}-\d{2}$/.test(patch.warmup_start_date)
        ? patch.warmup_start_date
        : cur.warmup_start_date,
    daily_initial_cap:
      typeof patch.daily_initial_cap === "number"
        ? Math.max(1, Math.min(500, Math.round(patch.daily_initial_cap)))
        : cur.daily_initial_cap,
    daily_weekly_step:
      typeof patch.daily_weekly_step === "number"
        ? Math.max(0, Math.min(200, Math.round(patch.daily_weekly_step)))
        : cur.daily_weekly_step,
    daily_max_cap:
      typeof patch.daily_max_cap === "number"
        ? Math.max(1, Math.min(1000, Math.round(patch.daily_max_cap)))
        : cur.daily_max_cap,
    from_name:
      typeof patch.from_name === "string" && patch.from_name.trim()
        ? patch.from_name.trim().slice(0, 80)
        : cur.from_name,
    from_email:
      typeof patch.from_email === "string" && patch.from_email.includes("@")
        ? patch.from_email.trim().slice(0, 140)
        : cur.from_email,
    reply_to:
      typeof patch.reply_to === "string" && patch.reply_to.includes("@")
        ? patch.reply_to.trim().slice(0, 140)
        : cur.reply_to,
    postal_address:
      typeof patch.postal_address === "string"
        ? patch.postal_address.trim().slice(0, 240)
        : cur.postal_address,
  };

  await queryD1(
    `UPDATE nova_prospector_settings
     SET sending_enabled = ?, brake_tripped = ?, brake_reason = ?, warmup_start_date = ?,
         daily_initial_cap = ?, daily_weekly_step = ?, daily_max_cap = ?,
         from_name = ?, from_email = ?, reply_to = ?, postal_address = ?,
         updated_at = datetime('now')
     WHERE id = 1`,
    [
      next.sending_enabled,
      next.brake_tripped,
      next.brake_reason,
      next.warmup_start_date,
      next.daily_initial_cap,
      next.daily_weekly_step,
      next.daily_max_cap,
      next.from_name,
      next.from_email,
      next.reply_to,
      next.postal_address,
    ],
  );
  return getProspectorSettings();
}

export async function getSesHealth(settings: ProspectorSettings): Promise<SesHealth> {
  await ensureProspectorSchema();
  const [todayRes, weekRes] = await Promise.all([
    queryD1(
      `SELECT COUNT(*) AS n FROM nova_prospect_emails
       WHERE date(sent_at) = date('now') AND status != 'failed'`,
      [],
    ),
    queryD1(
      `SELECT
         COUNT(*) AS sent7d,
         SUM(CASE WHEN status = 'bounced' THEN 1 ELSE 0 END) AS bounced7d,
         SUM(CASE WHEN status = 'complained' THEN 1 ELSE 0 END) AS complained7d
       FROM nova_prospect_emails
       WHERE sent_at >= datetime('now', '-7 days') AND status != 'failed'`,
      [],
    ),
  ]);

  const sentToday = Number(d1Rows(todayRes)[0]?.n ?? 0);
  const wRow = d1Rows(weekRes)[0] ?? {};
  const sent7d = Number(wRow.sent7d ?? 0);
  const bounced7d = Number(wRow.bounced7d ?? 0);
  const complained7d = Number(wRow.complained7d ?? 0);
  const bounceRate7dPct = sent7d > 0 ? Number(((bounced7d / sent7d) * 100).toFixed(2)) : 0;

  const startMs = Date.parse(`${settings.warmup_start_date}T00:00:00Z`);
  const daysElapsed = Number.isFinite(startMs)
    ? Math.max(0, Math.floor((Date.now() - startMs) / 86_400_000))
    : 0;
  const warmupWeek = Math.floor(daysElapsed / 7);
  const effectiveDailyCap = Math.min(
    settings.daily_max_cap,
    settings.daily_initial_cap + warmupWeek * settings.daily_weekly_step,
  );
  const remainingToday = Math.max(0, effectiveDailyCap - sentToday);

  let shouldTripBrake = false;
  let brakeReason = "";
  if (complained7d >= 1) {
    shouldTripBrake = true;
    brakeReason = `Complaint detected (${complained7d} in 7d) — shared SES hard brake activated.`;
  } else if (sent7d >= 20 && bounceRate7dPct > 5.0) {
    shouldTripBrake = true;
    brakeReason = `7d bounce rate ${bounceRate7dPct}% (${bounced7d}/${sent7d}) exceeds 5% SES threshold.`;
  }

  return {
    sentToday,
    sent7d,
    bounced7d,
    complained7d,
    bounceRate7dPct,
    effectiveDailyCap,
    remainingToday,
    warmupWeek: warmupWeek + 1,
    shouldTripBrake,
    brakeReason,
  };
}

export async function tripSesBrakeIfNeeded(health: SesHealth): Promise<void> {
  if (!health.shouldTripBrake) return;
  await queryD1(
    `UPDATE nova_prospector_settings
     SET brake_tripped = 1, sending_enabled = 0, brake_reason = ?, updated_at = datetime('now')
     WHERE id = 1`,
    [health.brakeReason.slice(0, 240)],
  );
}

export async function suppressValue(
  value: string,
  kind: "email" | "domain",
  reason: string,
): Promise<void> {
  await ensureProspectorSchema();
  const clean = value.trim().toLowerCase();
  if (!clean) return;
  await queryD1(
    `INSERT OR IGNORE INTO nova_prospect_suppressions (id, value, kind, reason)
     VALUES (?, ?, ?, ?)`,
    [makeId("sup"), clean, kind, reason.slice(0, 120)],
  );
  if (kind === "email") {
    await queryD1(
      `UPDATE nova_prospects
       SET status = CASE WHEN ? LIKE '%bounce%' THEN 'bounced' WHEN ? LIKE '%complain%' THEN 'complained' ELSE 'unsubscribed' END,
           next_send_at = NULL, updated_at = datetime('now')
       WHERE email = ?`,
      [reason, reason, clean],
    );
  }
}

export async function isSuppressed(email: string, domain: string): Promise<boolean> {
  const res = await queryD1(
    `SELECT 1 AS hit FROM nova_prospect_suppressions WHERE value = ? OR value = ? LIMIT 1`,
    [email.toLowerCase(), domain.toLowerCase()],
  );
  return d1Rows(res).length > 0;
}

export async function getStatusCounts(): Promise<Record<string, number>> {
  await ensureProspectorSchema();
  const res = await queryD1(
    `SELECT status, COUNT(*) AS n FROM nova_prospects GROUP BY status`,
    [],
  );
  const out: Record<string, number> = {};
  for (const r of d1Rows(res)) {
    out[String(r.status ?? "unknown")] = Number(r.n ?? 0);
  }
  return out;
}

export async function importPreverifiedProspects(
  items: Array<{
    domain: string;
    email: string;
    company?: string;
    country?: string;
    niche?: string;
    source?: string;
  }>,
): Promise<{ inserted: number; skipped: number }> {
  await ensureProspectorSchema();
  let inserted = 0;
  let skipped = 0;

  for (const raw of items.slice(0, 100)) {
    const dom = normalizeDomain(raw.domain);
    if (!dom) {
      skipped += 1;
      continue;
    }
    const email = isValidBusinessEmail(raw.email, dom);
    if (!email) {
      skipped += 1;
      continue;
    }
    if (await isSuppressed(email, dom)) {
      skipped += 1;
      continue;
    }
    const existing = await queryD1(
      `SELECT id FROM nova_prospects WHERE domain = ? OR email = ? LIMIT 1`,
      [dom, email],
    );
    if (d1Rows(existing).length > 0) {
      skipped += 1;
      continue;
    }
    const company = (raw.company || dom.split(".")[0] || dom)
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 90);
    const country = (raw.country || "GB").trim().toUpperCase().slice(0, 4);
    const niche = (raw.niche || "E-Commerce").trim().slice(0, 48);
    const source = (raw.source || "osm").trim().slice(0, 40);

    await queryD1(
      `INSERT OR IGNORE INTO nova_prospects
        (id, domain, company, email, country, niche, source, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'new')`,
      [makeId("prs"), dom, company, email, country, niche, source],
    );
    inserted += 1;
  }

  return { inserted, skipped };
}

export async function enrichNextProspects(limit = 3): Promise<{
  processed: number;
  qualified: number;
  failedMarked: number;
  details: Array<{ domain: string; status: string; score?: number }>;
}> {
  await ensureProspectorSchema();
  const cap = Math.max(1, Math.min(8, limit));
  const res = await queryD1(
    `SELECT * FROM nova_prospects WHERE status = 'new' ORDER BY created_at ASC LIMIT ?`,
    [cap],
  );
  const rows = d1Rows(res) as unknown as ProspectRow[];
  let qualified = 0;
  let failedMarked = 0;
  const details: Array<{ domain: string; status: string; score?: number }> = [];

  for (const row of rows) {
    try {
      const mx = await checkDomainMx(row.email || row.domain);
      if (!mx.valid) {
        await queryD1(
          `UPDATE nova_prospects SET status = 'no_email', last_error = 'no_mx_record', updated_at = datetime('now') WHERE id = ?`,
          [row.id],
        );
        failedMarked += 1;
        details.push({ domain: row.domain, status: "no_email" });
        continue;
      }

      const scan = await scanStoreForMotionAds(`https://${row.domain}`);
      const gaps = scan.pillars
        .filter((p) => p.status !== "pass")
        .sort((a, b) => a.score / a.maxScore - b.score / b.maxScore)
        .slice(0, 3)
        .map((p) => p.label);
      const pixelPillar = scan.pillars.find((p) => p.id === "pixel");
      const hasPixel = pixelPillar?.status === "pass" ? 1 : 0;

      await queryD1(
        `UPDATE nova_prospects
         SET status = 'qualified',
             company = CASE WHEN company = '' THEN ? ELSE company END,
             platform = ?,
             readiness_score = ?,
             grade = ?,
             price_label = ?,
             image_count = ?,
             has_pixel = ?,
             gaps_json = ?,
             next_send_at = datetime('now'),
             last_error = '',
             updated_at = datetime('now')
         WHERE id = ?`,
        [
          scan.brandName,
          scan.platform,
          scan.readinessScore,
          scan.grade,
          scan.priceLabel.slice(0, 40),
          scan.images.length,
          hasPixel,
          JSON.stringify(gaps),
          row.id,
        ],
      );
      qualified += 1;
      details.push({ domain: row.domain, status: "qualified", score: scan.readinessScore });
    } catch (err: unknown) {
      const msg = (err instanceof Error ? err.message : "audit_failed").slice(0, 180);
      await queryD1(
        `UPDATE nova_prospects
         SET status = 'no_email', last_error = ?, updated_at = datetime('now')
         WHERE id = ?`,
        [`audit_skipped:${msg}`, row.id],
      );
      failedMarked += 1;
      details.push({ domain: row.domain, status: "no_email" });
    }
  }

  return { processed: rows.length, qualified, failedMarked, details };
}

export async function runProspectorSendBatch(options: {
  dryRun?: boolean;
  max?: number;
  ignoreWindow?: boolean;
}): Promise<{
  blockedReason: string | null;
  health: SesHealth;
  results: Array<{ domain: string; email: string; step: number; outcome: string; id?: string; error?: string }>;
}> {
  const settings = await getProspectorSettings();
  const health = await getSesHealth(settings);
  const dryRun = Boolean(options.dryRun);
  const maxSends = Math.max(1, Math.min(20, options.max ?? 10));

  if (health.shouldTripBrake) {
    await tripSesBrakeIfNeeded(health);
    return { blockedReason: health.brakeReason, health, results: [] };
  }
  if (settings.brake_tripped) {
    return {
      blockedReason: settings.brake_reason || "SES hard brake is tripped.",
      health,
      results: [],
    };
  }
  if (!dryRun && !settings.sending_enabled) {
    return {
      blockedReason: "sending_enabled is 0 (paused pending approval).",
      health,
      results: [],
    };
  }

  // US/UK/EU business-hour window: Mon-Fri 13:00-23:00 UTC (08:00-18:00 ET)
  const now = new Date();
  const dow = now.getUTCDay();
  const hr = now.getUTCHours();
  if (!dryRun && !options.ignoreWindow && (dow === 0 || dow === 6 || hr < 13 || hr >= 23)) {
    return {
      blockedReason: `Outside weekday send window (UTC ${hr}:00).`,
      health,
      results: [],
    };
  }

  if (!dryRun && health.remainingToday <= 0) {
    return {
      blockedReason: `Daily warmup cap reached (${health.sentToday}/${health.effectiveDailyCap}).`,
      health,
      results: [],
    };
  }

  const apiKey = (process.env.NOVAMAIL_API_KEY || "").trim();
  if (!dryRun && !apiKey) {
    return { blockedReason: "NOVAMAIL_API_KEY not configured.", health, results: [] };
  }

  const take = dryRun ? maxSends : Math.min(maxSends, health.remainingToday);
  // Require postal address ONLY for US/CA (CAN-SPAM / CASL); UK/AU/NZ/IE/ZA/SG eligible without postal address
  const countryFilter = settings.postal_address.trim()
    ? ""
    : "AND country NOT IN ('US', 'CA')";

  const dueRes = await queryD1(
    `SELECT * FROM nova_prospects
     WHERE status IN ('qualified', 'sending')
       AND current_step < ?
       AND (next_send_at IS NULL OR next_send_at <= datetime('now'))
       ${countryFilter}
     ORDER BY current_step ASC, created_at ASC
     LIMIT ?`,
    [TOTAL_SEQUENCE_STEPS, take],
  );
  const due = d1Rows(dueRes) as unknown as ProspectRow[];
  const results: Array<{
    domain: string;
    email: string;
    step: number;
    outcome: string;
    id?: string;
    error?: string;
  }> = [];

  const fromHeader = `${settings.from_name} <${settings.from_email}>`;

  for (const p of due) {
    if (await isSuppressed(p.email, p.domain)) {
      await queryD1(
        `UPDATE nova_prospects SET status = 'unsubscribed', next_send_at = NULL, updated_at = datetime('now') WHERE id = ?`,
        [p.id],
      );
      results.push({ domain: p.domain, email: p.email, step: p.current_step, outcome: "suppressed" });
      continue;
    }

    // Never cold-email existing NOVA users
    try {
      const uHit = await queryD1(`SELECT 1 FROM users WHERE lower(email) = ? LIMIT 1`, [
        p.email.toLowerCase(),
      ]);
      if (d1Rows(uHit).length > 0) {
        await queryD1(
          `UPDATE nova_prospects SET status = 'customer', next_send_at = NULL, updated_at = datetime('now') WHERE id = ?`,
          [p.id],
        );
        results.push({ domain: p.domain, email: p.email, step: p.current_step, outcome: "existing_customer" });
        continue;
      }
    } catch {
      // Ignore if users table schema differs
    }

    let gaps: string[] = [];
    try {
      gaps = JSON.parse(p.gaps_json || "[]") as string[];
    } catch {
      gaps = [];
    }

    const unsubUrl = buildUnsubscribeUrl(p.email, p.id);
    const rendered = buildNovaProspectEmail({
      prospect: {
        domain: p.domain,
        company: p.company || p.domain,
        email: p.email,
        platform: p.platform || "E-Commerce",
        score: p.readiness_score === null || p.readiness_score === undefined ? null : Number(p.readiness_score),
        grade: p.grade || "B",
        priceLabel: p.price_label || "",
        imageCount: Number(p.image_count ?? 0),
        hasPixel: Number(p.has_pixel ?? 0) === 1,
        gaps,
      },
      step: p.current_step,
      senderName: `${settings.from_name} team`,
      postalAddress: settings.postal_address,
      unsubscribeUrl: unsubUrl,
    });

    if (dryRun) {
      results.push({ domain: p.domain, email: p.email, step: p.current_step, outcome: "dry_run" });
      continue;
    }

    const sendRes = await sendViaNovaMail({
      apiKey,
      from: fromHeader,
      to: p.email,
      replyTo: settings.reply_to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      idempotencyKey: `nova-prs-${p.id}-s${p.current_step}`,
      headers: {
        "List-Unsubscribe": `<${unsubUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
      tags: [
        { name: "brand", value: "nova" },
        { name: "step", value: String(p.current_step) },
      ],
    });

    await queryD1(
      `INSERT INTO nova_prospect_emails
        (id, prospect_id, step, to_email, subject, provider_message_id, status, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        makeId("pem"),
        p.id,
        p.current_step,
        p.email,
        rendered.subject.slice(0, 200),
        sendRes.id || "",
        sendRes.sent ? "sent" : "failed",
        (sendRes.error || "").slice(0, 240),
      ],
    );

    if (sendRes.sent) {
      const nextStep = p.current_step + 1;
      const done = nextStep >= TOTAL_SEQUENCE_STEPS;
      const gapDays = STEP_GAP_DAYS[nextStep] ?? 5;
      await queryD1(
        `UPDATE nova_prospects
         SET current_step = ?,
             status = ?,
             next_send_at = CASE WHEN ? = 1 THEN NULL ELSE datetime('now', '+' || ? || ' days') END,
             last_error = '',
             updated_at = datetime('now')
         WHERE id = ?`,
        [nextStep, done ? "completed" : "sending", done ? 1 : 0, gapDays, p.id],
      );
      results.push({
        domain: p.domain,
        email: p.email,
        step: p.current_step,
        outcome: "sent",
        id: sendRes.id,
      });
    } else {
      await queryD1(
        `UPDATE nova_prospects SET last_error = ?, updated_at = datetime('now') WHERE id = ?`,
        [(sendRes.error || "send_failed").slice(0, 200), p.id],
      );
      results.push({
        domain: p.domain,
        email: p.email,
        step: p.current_step,
        outcome: "failed",
        error: sendRes.error,
      });
    }
  }

  return {
    blockedReason: null,
    health: await getSesHealth(settings),
    results,
  };
}
