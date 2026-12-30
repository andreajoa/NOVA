import { d1Rows, queryD1 } from "../d1";

// D1 records the paid invoice window. A login or an unexpired Stripe session alone grants nothing.
export const eligible = `(u.role='admin' OR (
  u.plan IN ('nova_ads','ad_starter','ad_growth','ad_scale','basic','plus','ultra','business')
  AND u.subscription_status='active' AND u.stripe_subscription_id GLOB 'sub_?*'
  AND EXISTS (SELECT 1 FROM video_subscription_cycles c
    WHERE c.user_id=u.clerk_id AND c.stripe_subscription_id=u.stripe_subscription_id
    AND c.stripe_invoice_id GLOB 'in_?*' AND c.active=1
    AND c.period_start<=unixepoch() AND c.period_end>unixepoch())))`;

export async function access(user: string) {
  const row = d1Rows(await queryD1(
    `SELECT u.role,u.plan FROM users u WHERE u.clerk_id=? AND ${eligible} LIMIT 1`, [user]
  ))[0];
  if (!row) return "none";
  if (row.role === "admin") return "admin";
  return row.plan === "nova_ads" || String(row.plan).startsWith("ad_") ? "ads" : "legacy";
}
export function paidPath(path: string) {
  return /^\/(dashboard(?!\/settings(?:\/|$))|ad-audit|product-ad-generator|generate|brandkit|api\/(ads|ad-engine|product-ad|free-usage|free-video-generate|free-video-status|generate|huggingface|video|audio|music-video|long-video|story|talking-avatar|projects|upload|upload-url|landing-page))(\/|$)/i.test(path);
}
export function adsOnly(path:string) {
  return /^\/(dashboard\/ads|api\/(ads|ad-engine\/meta))(\/|$)/i.test(path)
}

export const managedAccounts = `
  SELECT DISTINCT user_id, ad_account_id FROM ad_meta_accounts
  WHERE status='connected' AND ad_account_id!='act_pending'
    AND EXISTS (
      SELECT 1 FROM users u
      WHERE u.clerk_id=ad_meta_accounts.user_id AND ${eligible}
        AND (u.role='admin' OR u.plan IN ('nova_ads','ad_starter','ad_growth','ad_scale'))
    )
  ORDER BY COALESCE(last_sync_at,'') LIMIT 12`;
