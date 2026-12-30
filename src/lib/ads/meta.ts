import { z } from "zod";
import { decryptToken } from "@/lib/ad-engine/crypto";
import { metric } from "./policy";
import { Notice, rows } from "./storage";
export const version = "v25.0";
export const accountId = z.string().regex(/^act_\d+$/);
const money = z.number().min(1).max(1000000).multipleOf(0.01);
export const config = z
  .object({
    account: accountId,
    name: z.string().trim().min(2).max(90),
    page: z.string().regex(/^\d+$/),
    country: z.string().regex(/^[A-Z]{2}$/),
    goal: z.enum(["traffic", "sale", "lead", "whatsapp", "booking"]),
    pixel: z.string().regex(/^\d*$/),
    link: z
      .url()
      .regex(/^https:\/\//)
      .max(1900),
    title: z.string().trim().min(2).max(100),
    variant: z.string().trim().max(100).optional(),
    copy: z.string().trim().min(2).max(500),
    creative: z.string().max(100),
    image: z.string().max(2000),
    mode: z.enum(["manual", "assist", "auto"]),
    source:z.enum(["meta","shopify","flownexa","novamail"]).optional(),
    pool:z.boolean().optional(),
    floor:money.optional(),
    renew:z.boolean().optional(),
    daily: money,
    minimum: money,
    maximum: money,
    monthly: money,
    target: z.number().min(0.1).max(1000),
    currency: z.enum(["BRL", "USD", "EUR", "GBP", "CAD", "AUD"]),
  })
  .refine(
    (p) =>
      (!p.pool || (p.mode==="auto" && p.goal==="sale" && p.floor && p.floor<=p.daily)) &&
      p.daily <= p.maximum &&
      p.maximum <= p.monthly &&
      ((p.goal !== "sale" && p.goal !== "lead") || !!p.pixel) &&
      (p.mode === "manual" || p.goal === "sale") &&
      !!(p.creative || p.image),
  );
export type Config = z.infer<typeof config>;
export type State = {
  campaign?: string;
  set?: string;
  video?: string;
  creative?: string;
  ad?: string;
  adB?: string;
  creativeB?: string;
  pending?: string;
  last?: string;
};
export async function meta(owner: string, account: string) {
  const [a] = await rows(
    "SELECT * FROM ad_meta_accounts WHERE user_id=? AND ad_account_id=? AND status='connected' LIMIT 1",
    owner,
    accountId.parse(account),
  );
  const token = decryptToken(String(a?.access_token_enc || ""));
  if (!token) throw new Notice("Reconecte a conta Meta");
  async function call<T>(
    path: string,
    params: Record<string, unknown>,
    post = false,
  ): Promise<T> {
    const args = new URLSearchParams(
      Object.entries(params).map(([k, v]) => [
        k,
        typeof v === "string" ? v : JSON.stringify(v),
      ]),
    );
    const res = await fetch(
      "https://graph.facebook.com/" +
        version +
        "/" +
        path +
        (post ? "" : "?" + args),
      {
        headers: { Authorization: "Bearer " + token },
        method: post ? "POST" : "GET",
        body: post ? args : undefined,
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
      },
    );
    const data = await res.json();
    if (!res.ok || data.error)
      throw new ProviderError(
        "Meta " +
          (Number(data.error?.code) || res.status) +
          " • " +
          (
            data.error?.error_user_title ||
            "Verifique permissões e parâmetros no Gerenciador"
          ).slice(0, 130),
      );
    return data;
  }
  async function insights() {
    const list = [];
    let after = "";
    for (let i = 0; i < 25; i++) {
      const page = await call<{
        data: Parameters<typeof metric>[0][];
        paging?: { next?: string; cursors?: { after: string } };
      }>(account + "/insights", {
        level: "ad",
        date_preset: "last_7d",
        fields:
          "ad_id,ad_name,campaign_name,adset_id,spend,clicks,impressions,frequency,actions,action_values",
        limit: 100,
        ...(after ? { after } : {}),
      });
      list.push(...page.data.map(metric));
      if (!page.paging?.next) return list;
      after = page.paging.cursors?.after || "";
      if (!after) break;
    }
    throw new Notice("Relatório incompleto. Automação suspensa.");
  }
  return { call, insights, currency: String(a.currency) };
}
export class ProviderError extends Notice {}
