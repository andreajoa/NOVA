import {redistribute} from "@/lib/ads/optimize";
import { safeEqual } from "@/lib/ad-engine/crypto";
import { rows, setup } from "@/lib/ads/storage";
import { manage, sync } from "@/lib/ads/manager";
export const maxDuration = 120;
export async function GET(req: Request) {
  const key = process.env.CRON_SECRET?.trim();
  if (
    !key ||
    !safeEqual(req.headers.get("authorization") || "", "Bearer " + key)
  )
    return new Response(null, { status: 401 });
  await setup();
  const accounts = await rows(
    "SELECT DISTINCT user_id,ad_account_id FROM ad_meta_accounts WHERE status='connected' AND ad_account_id!='act_pending' ORDER BY COALESCE(last_sync_at,'') LIMIT 12",
  );
  let synced = 0,
    failed = 0;
  for (const a of accounts) {
    const owner = String(a.user_id),
      account = String(a.ad_account_id);
    try {
      const data = await sync(owner, account);
      synced++;
      for (const plan of await rows(
        "SELECT id FROM nova_ads WHERE owner=? AND account=? AND json_extract(config,'$.mode')!='manual' AND json_extract(state,'$.ad') IS NOT NULL",
        owner,
        account,
      )) {
        try {
          await manage(owner, String(plan.id), "evaluate", data);
        } catch {
          failed++;
        }
      }
      await redistribute(owner,account,data);
    } catch {
      failed++;
    } finally {
      await rows(
        "UPDATE ad_meta_accounts SET last_sync_at=CURRENT_TIMESTAMP WHERE user_id=? AND ad_account_id=?",
        owner,
        account,
      );
    }
  }
  return Response.json({ synced, failed }, { status: failed ? 502 : 200 });
}
export const POST = GET;
