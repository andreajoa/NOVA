export type Metric = {
  id: string;
  name: string;
  campaign: string;
  set: string;
  spend: number;
  clicks: number;
  impressions: number;
  orders: number;
  revenue: number;
  frequency: number;
};
type Action = { action_type: string; value: string };
type Insight = {
  ad_id: string;
  ad_name: string;
  campaign_name: string;
  adset_id: string;
  spend: string;
  clicks: string;
  impressions: string;
  frequency: string;
  actions?: Action[];
  action_values?: Action[];
};
export function metric(row: Insight): Metric {
  const purchase = (a: Action[] = []) => {
    for (const key of [
      "purchase",
      "omni_purchase",
      "offsite_conversion.fb_pixel_purchase",
    ]) {
      const match = a.find((x) => x.action_type === key);
      if (match) return Number(match.value);
    }
    return 0;
  };
  const m = {
    id: row.ad_id,
    name: row.ad_name,
    campaign: row.campaign_name,
    set: row.adset_id,
    spend: Number(row.spend),
    clicks: Number(row.clicks),
    impressions: Number(row.impressions),
    frequency: Number(row.frequency || 0),
    orders: purchase(row.actions),
    revenue: purchase(row.action_values),
  };
  if (
    !m.id ||
    Object.values(m).some(
      (v) => typeof v === "number" && (!Number.isFinite(v) || v < 0),
    )
  )
    throw Error("Dados incompletos");
  return m;
}
export type Plan = {
  mode: "manual" | "assist" | "auto";
  daily: number;
  maximum: number;
  monthly: number;
  target: number;
  minimum: number;
};
export function decision(p: Plan, m: Metric[], month: number, daily: number) {
  const spend = m.reduce((s, x) => s + x.spend, 0),
    revenue = m.reduce((s, x) => s + x.revenue, 0),
    orders = m.reduce((s, x) => s + x.orders, 0);
  const ratio = spend ? revenue / spend : 0;
  const hold = {
    action: "hold",
    amount: daily,
    reason: "Aguardando mais dados",
  };
  if (
    ![month, daily, spend, revenue, orders].every(
      (x) => Number.isFinite(x) && x >= 0,
    ) ||
    !daily
  )
    return hold;
  if (month + daily > p.monthly || daily > p.maximum)
    return { action: "pause", amount: 0, reason: "Limite da campanha" };
  if (p.mode === "manual" || spend < p.minimum) return hold;
  if (ratio < p.target * 0.5)
    return {
      action: "pause",
      amount: 0,
      reason: "ROAS abaixo de metade da meta",
    };
  if (ratio < p.target && daily > p.daily)
    return {
      action: "reduce",
      amount: Math.max(p.daily, Math.ceil(Math.round(daily * 100) * 90 / 100) / 100),
      reason: "ROAS abaixo da meta",
    };
  const amount = Math.min(
    Math.floor(Math.round(daily * 100) * 110 / 100) / 100,
    p.maximum,
    Math.floor((p.monthly - month) * 100) / 100,
  );
  if (orders >= 3 && ratio >= p.target * 1.2 && amount > daily)
    return {
      action: "scale",
      amount,
      reason: "Três ou mais compras e ROAS acima da meta em pelo menos 20%",
    };
  return { ...hold, reason: "Manter orçamento" };
}
