import { d1Rows, queryD1 } from "../d1";

const BUILT_IN_ADMIN_EMAIL_HASHES = new Set([
  "091aa1ecc824eae1215d77ee7551d0648e7f726c18c89587b5b7d9e1c09f6352",
]);

function splitList(value = ""): string[] {
  return String(value || "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function normalizeEmail(email = ""): string {
  return String(email || "").trim().toLowerCase();
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function claimEmail(claims?: Record<string, unknown> | null): string {
  if (!claims || typeof claims !== "object") return "";
  const direct =
    claims.email ||
    claims.emailAddress ||
    claims.primary_email_address ||
    (claims.primaryEmailAddress as { emailAddress?: string } | undefined)?.emailAddress ||
    (claims.publicMetadata as { email?: string } | undefined)?.email ||
    (claims.privateMetadata as { email?: string } | undefined)?.email ||
    "";
  if (typeof direct === "string" && direct.trim()) return normalizeEmail(direct);
  const list = claims.email_addresses || claims.emailAddresses;
  if (Array.isArray(list)) {
    for (const item of list) {
      if (typeof item === "string" && item.trim()) return normalizeEmail(item);
      if (item && typeof item === "object") {
        const rec = item as { emailAddress?: string; email_address?: string; email?: string };
        const found = rec.emailAddress || rec.email_address || rec.email;
        if (found) return normalizeEmail(found);
      }
    }
  }
  return "";
}

async function isAdminEmail(email: string): Promise<boolean> {
  const clean = normalizeEmail(email);
  if (!clean) return false;
  const configured = [
    ...splitList(process.env.NOVA_ADMIN_EMAILS),
    ...splitList(process.env.OWNER_EMAIL),
  ];
  if (configured.includes(clean)) return true;
  return BUILT_IN_ADMIN_EMAIL_HASHES.has(await sha256Hex(clean));
}

async function clerkEmailForUser(userId: string): Promise<string> {
  const key = process.env.CLERK_SECRET_KEY;
  if (!key || !userId.startsWith("user_")) return "";
  try {
    const res = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(userId)}`, {
      headers: { Authorization: `Bearer ${key}`, "User-Agent": "nova-app/1.0" },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return "";
    const u = (await res.json()) as {
      primary_email_address_id?: string;
      email_addresses?: Array<{ id?: string; email_address?: string }>;
    };
    const list = u.email_addresses || [];
    const primary = list.find((e) => e.id === u.primary_email_address_id) || list[0];
    return normalizeEmail(primary?.email_address || "");
  } catch {
    return "";
  }
}

// D1 records the paid invoice window. A login or an unexpired Stripe session alone grants nothing.
export const eligible = `(u.role='admin' OR u.plan='admin' OR (
  u.plan IN ('nova_ads','ad_starter','ad_growth','ad_scale','basic','plus','ultra','business')
  AND u.subscription_status='active' AND u.stripe_subscription_id GLOB 'sub_?*'
  AND EXISTS (SELECT 1 FROM video_subscription_cycles c
    WHERE c.user_id=u.clerk_id AND c.stripe_subscription_id=u.stripe_subscription_id
    AND c.stripe_invoice_id GLOB 'in_?*' AND c.active=1
    AND c.period_start<=unixepoch() AND c.period_end>unixepoch())))`;

export async function access(
  user: string,
  sessionClaims?: Record<string, unknown> | null,
): Promise<"admin" | "ads" | "legacy" | "none"> {
  if (!user) return "none";
  if (splitList(process.env.NOVA_ADMIN_USER_IDS).includes(user.trim().toLowerCase())) {
    return "admin";
  }
  const fromClaims = claimEmail(sessionClaims);
  if (fromClaims && (await isAdminEmail(fromClaims))) {
    return "admin";
  }

  const row = d1Rows(
    await queryD1(
      `SELECT u.role,u.plan,u.email FROM users u WHERE (u.clerk_id=? OR u.id=?) AND ${eligible} LIMIT 1`,
      [user, user],
    ),
  )[0];
  if (row) {
    if (row.role === "admin" || row.plan === "admin") return "admin";
    return row.plan === "nova_ads" || String(row.plan).startsWith("ad_") ? "ads" : "legacy";
  }

  // Fallback: match the centralized NOVA admin email list/hash even if users.role was not backfilled.
  const userRow = d1Rows(
    await queryD1(`SELECT email FROM users WHERE clerk_id=? OR id=? LIMIT 1`, [user, user]),
  )[0];
  const email =
    (typeof userRow?.email === "string" && userRow.email) ||
    (await clerkEmailForUser(user));
  if (email && (await isAdminEmail(email))) return "admin";

  return "none";
}

export function paidPath(path: string) {
  return /^\/(dashboard(?!\/settings(?:\/|$))|ad-audit|product-ad-generator|generate|brandkit|api\/(ads|ad-engine|product-ad|free-usage|free-video-generate|free-video-status|generate|huggingface|video|audio|music-video|long-video|story|talking-avatar|projects|upload|upload-url|landing-page))(\/|$)/i.test(path);
}
export function adsOnly(path: string) {
  return /^\/(dashboard\/ads|api\/(ads|ad-engine\/meta))(\/|$)/i.test(path);
}

export const managedAccounts = `
  SELECT DISTINCT user_id, ad_account_id FROM ad_meta_accounts
  WHERE status='connected' AND ad_account_id!='act_pending'
    AND EXISTS (
      SELECT 1 FROM users u
      WHERE u.clerk_id=ad_meta_accounts.user_id AND ${eligible}
        AND (u.role='admin' OR u.plan IN ('admin','nova_ads','ad_starter','ad_growth','ad_scale'))
    )
  ORDER BY COALESCE(last_sync_at,'') LIMIT 12`;
