import { z } from "zod";
import { encryptToken, makeId } from "@/lib/ad-engine/crypto";
import { accountId, version } from "./meta";
import { Notice, rows } from "./storage";

export async function connectMeta(owner: string, raw: unknown, key: unknown) {
  const account = accountId.parse(
    String(raw)
      .trim()
      .replace(/^(?=\d+$)/, "act_"),
  );
  const token = z
    .string()
    .trim()
    .min(12)
    .max(4096)
    .regex(/^[!-~]+$/)
    .parse(key);
  const response = await fetch(
    "https://graph.facebook.com/" +
      version +
      "/" +
      account +
      "?fields=id,name,currency,account_status",
    {
      headers: { Authorization: "Bearer " + token },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    },
  );
  const info = await response.json().catch(() => null);
  if (!response.ok || info?.id !== account || info.account_status !== 1)
    throw new Notice(
      "Check the active ad account ID, token validity and Meta permissions.",
    );
  if (!["BRL", "USD", "EUR", "GBP", "AUD", "CAD"].includes(info.currency))
    throw new Notice("Account currency is not supported yet.");
  const encrypted = encryptToken(token);
  if (!encrypted) throw new Notice("Storage unavailable.");
  await rows(
    `INSERT INTO ad_meta_accounts(id,user_id,ad_account_id,account_name,currency,access_token_enc,status)
 VALUES(COALESCE((SELECT id FROM ad_meta_accounts WHERE user_id=? AND ad_account_id=? LIMIT 1),?),?,?,?,?,?,'connected')
 ON CONFLICT(id) DO UPDATE SET account_name=excluded.account_name,currency=excluded.currency,access_token_enc=excluded.access_token_enc,status='connected' WHERE ad_meta_accounts.user_id=excluded.user_id AND ad_meta_accounts.ad_account_id=excluded.ad_account_id`,
    owner,
    account,
    makeId("meta"),
    owner,
    account,
    String(info.name || account).slice(0, 120),
    info.currency,
    encrypted,
  );
  return account;
}
export async function disconnectMeta(owner: string, raw: unknown) {
  const account = accountId.parse(raw);
  const active = await rows(
    "SELECT id FROM nova_ads WHERE owner=? AND account=? AND (busy IS NOT NULL OR json_extract(config,'$.mode')!='manual') LIMIT 1",
    owner,
    account,
  );
  if (active.length)
    throw new Notice(
      "Wait for active operations to finish and switch campaigns to manual mode before disconnecting.",
    );
  await rows(
    "DELETE FROM ad_meta_accounts WHERE user_id=? AND ad_account_id=?",
    owner,
    account,
  );
}
