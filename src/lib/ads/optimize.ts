import { meta, type Config, type State } from "./meta";
import { decision, type Metric } from "./policy";
import { log, rows, Notice } from "./storage";
import { makeId } from "@/lib/ad-engine/crypto";
import { motionPayloadSchema } from "@/lib/ad-engine/validation";

export async function outcome(
  owner: string,
  id: string,
  p: Config,
  state: State,
  metrics: Metric[],
) {
  const items = metrics.filter(
    (m) => (m.id === state.ad || m.id === state.adB) && m.set === state.set,
  );
  if (!p.source || p.source === "meta" || !items.length) return items;
  const [sales] = await rows(
    `SELECT COUNT(*) n, SUM(amount) total FROM nova_sales WHERE id=? AND currency=? AND source=? AND created>=datetime('now','-7 days') AND created<=CURRENT_TIMESTAMP AND EXISTS (SELECT 1 FROM nova_ads WHERE id=? AND owner=?)`,
    id,
    p.currency,
    p.source,
    id,
    owner,
  );
  // No positive signal is ambiguous (empty feed or no conversions). Never raise or cut on missing sales.
  if (!Number(sales?.n)) return [];
  return items.map((m, i) => ({
    ...m,
    orders: i ? 0 : Number(sales.n),
    revenue: i ? 0 : Number(sales.total),
  }));
}
export async function renew(owner: string, account: string, data: Metric[]) {
  if (!data.length) return;
  const plans = await rows(
    "SELECT id,config,state FROM nova_ads WHERE owner=? AND account=? AND json_extract(config,'$.renew')=1",
    owner,
    account,
  );
  for (const row of plans) {
    const p: Config = JSON.parse(String(row.config)),
      s: State = JSON.parse(String(row.state));
    const tired = data.find(
      (m) =>
        m.set === s.set &&
        (m.id === s.ad || m.id === s.adB) &&
        m.impressions >= 1000 &&
        m.frequency >= 3 &&
        m.clicks / m.impressions < 0.01,
    );
    if (!tired) continue;
    const id = String(row.id);
    const [previous] = await rows(
      "SELECT id FROM ad_creatives WHERE user_id=? AND id LIKE ? AND created_at>datetime('now','-7 days') LIMIT 1",
      owner,
      "renew-" + id + "-%",
    );
    if (previous) continue;
    const [base] = p.creative
      ? await rows(
          "SELECT payload_json FROM ad_creatives WHERE id=? AND user_id=?",
          p.creative,
          owner,
        )
      : [];
    const original = base ? JSON.parse(String(base.payload_json)) : {};
    const host = new URL(p.link).hostname;
    const week = Math.floor(Date.now() / 604800000);
    const intro = ["Meet", "Take a closer look at", "Discover", "In the spotlight —"];
    const payload = motionPayloadSchema.safeParse({
      ...original,
      brandName: original.brandName || host.slice(0, 60),
      domain: host.slice(0, 120),
      productTitle: p.title,
      hookHeadline: (intro[week % 4] + " " + (p.variant || p.title)).slice(
        0,
        90,
      ),
      subheadline: p.copy.slice(0, 220),
      imageUrl: original.imageUrl || p.image || "",
      ratio: original.ratio || "9:16",
      templateId: week % 2 ? "product-orbit-3d" : "kinetic-hook",
      ctaText: p.goal === "sale" ? "View product" : "Learn more",
      offerBadge: "",
      proofMetricLabel: "",
      proofMetricValue: "",
    });
    if (!payload.success) continue;
    const result = await rows(
      `INSERT OR IGNORE INTO ad_creatives(id,user_id,title,template_id,ratio,payload_json,status,meta_status) VALUES(?,?,?,?,?,?,'draft','PAUSED') RETURNING id`,
      "renew-" + id + "-" + week,
      owner,
      "New version · " + p.name,
      payload.data.templateId,
      payload.data.ratio,
      JSON.stringify(payload.data),
    );
    if (result.length)
      await log(
        owner,
        id,
        "Nova versão em Rascunhos para revisão. Frequência " +
          tired.frequency.toFixed(1) +
          " e CTR abaixo de 1%.",
      );
  }
}
type Candidate = {
  id: string;
  set: string;
  daily: number;
  amount: number;
  source: string;
  action: string;
  name: string;
};
export function pair(list: Candidate[]) {
  const donors = list
    .filter((x) => x.action === "reduce")
    .sort((a, b) => b.daily - b.amount - (a.daily - a.amount));
  for (const donor of donors) {
    const winner = list.find(
      (x) =>
        x.action === "scale" &&
        x.id !== donor.id &&
        x.set !== donor.set &&
        x.source === donor.source,
    );
    if (!winner) continue;
    const cents = Math.min(
      Math.round(100 * (donor.daily - donor.amount)),
      Math.round(100 * (winner.amount - winner.daily)),
    );
    if (cents > 0) return { donor, winner, cents };
  }
}
export async function redistribute(
  owner: string,
  account: string,
  data: Metric[],
) {
  const api = await meta(owner, account);
  const plans = await rows(
    `SELECT id,config,state FROM nova_ads WHERE owner=? AND account=? AND busy IS NULL AND json_extract(config,'$.pool')=1 AND json_extract(config,'$.mode')='auto' AND (last_action IS NULL OR last_action<datetime('now','-24 hours')) ORDER BY updated LIMIT 12`,
    owner,
    account,
  );
  if (plans.length < 2) return;
  const list: Candidate[] = [];
  for (const row of plans) {
    const id = String(row.id),
      p: Config = JSON.parse(String(row.config)),
      s: State = JSON.parse(String(row.state));
    if (
      !s.set ||
      !s.campaign ||
      !s.ad ||
      s.pending ||
      (p.variant && !s.adB) ||
      p.currency !== api.currency ||
      p.goal !== "sale"
    )
      continue;
    const items = await outcome(owner, id, p, s, data);
    if (!items.length) continue;
    const [set, month] = await Promise.all([
      api.call<{
        campaign_id: string;
        effective_status: string;
        daily_budget: string;
      }>(s.set, { fields: "campaign_id,effective_status,daily_budget" }),
      api.call<{ data: { spend: string }[] }>(s.campaign + "/insights", {
        date_preset: "this_month",
        fields: "spend",
      }),
    ]);
    if (
      set.campaign_id !== s.campaign ||
      set.effective_status !== "ACTIVE" ||
      !month.data[0]?.spend
    )
      continue;
    const daily = Number(set.daily_budget) / 100;
    const rec = decision(
      { ...p, daily: p.floor ?? p.daily },
      items,
      Number(month.data[0].spend),
      daily,
    );
    list.push({
      id,
      set: s.set,
      name: p.name,
      daily,
      amount: rec.amount,
      action: rec.action,
      source: p.source || "meta",
    });
  }
  const choice = pair(list);
  if (!choice) return;
  const { donor, winner, cents } = choice;
  const lock = makeId("pool");
  const guard = await rows(
    `UPDATE nova_ads SET busy=?,updated=CURRENT_TIMESTAMP WHERE owner=? AND account=? AND busy IS NULL AND id IN (?,?) AND json_extract(config,'$.pool')=1 AND json_extract(config,'$.mode')='auto' AND (last_action IS NULL OR last_action<datetime('now','-24 hours')) RETURNING id`,
    lock,
    owner,
    account,
    donor.id,
    winner.id,
  );
  try {
    if (guard.length !== 2) return;
    const check = async (item: Candidate, expected: number) => {
      const remote = await api.call<{
        daily_budget: string;
        effective_status: string;
      }>(item.set, { fields: "daily_budget,effective_status" });
      if (
        remote.effective_status !== "ACTIVE" ||
        Number(remote.daily_budget) !== expected
      )
        throw new Notice(
          "Orçamento alterado ou status não confirmado. Revise na Meta.",
        );
    };
    const from = Math.round(donor.daily * 100),
      to = Math.round(winner.daily * 100);
    await check(donor, from);
    await check(winner, to);
    await rows(
      "UPDATE nova_ads SET last_action=CURRENT_TIMESTAMP WHERE busy=?",
      lock,
    );
    const adjust = async (item: Candidate, budget: number) => {
      await log(
        owner,
        item.id,
        "Redistribuição solicitada para " +
          api.currency +
          " " +
          (budget / 100).toFixed(2),
      );
      const result = await api.call<{ success: boolean }>(
        item.set,
        { daily_budget: budget },
        true,
      );
      if (result.success !== true)
        throw new Notice("A Meta não confirmou a alteração.");
      await check(item, budget);
      await log(
        owner,
        item.id,
        "Orçamento confirmado em " +
          api.currency +
          " " +
          (budget / 100).toFixed(2),
      );
    };
    await adjust(donor, from - cents);
    await check(winner, to);
    await adjust(winner, to + cents);
    return choice;
  } catch (e) {
    for (const item of [donor, winner])
      await log(
        owner,
        item.id,
        "Redistribuição interrompida. Confira os dois orçamentos antes de retomar.",
      );
    throw e;
  } finally {
    await rows("UPDATE nova_ads SET busy=NULL WHERE busy=?", lock);
  }
}
