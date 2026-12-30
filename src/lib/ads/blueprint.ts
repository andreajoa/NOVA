export type BlueprintGoal = "sale" | "lead" | "whatsapp" | "booking" | "traffic";
export type BlueprintMode = "assist" | "auto" | "manual";

export interface AdsBlueprint {
  goal: BlueprintGoal;
  bottleneck: string;
  url: string;
  daily: number;
  mode: BlueprintMode;
}

export const BLUEPRINT_STORAGE_KEY = "nova_ads_blueprint";

export function cleanPublicUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : "https://" + trimmed;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
    if (!parsed.hostname.includes(".")) return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

export function extractDomain(raw: string): string {
  const cleaned = cleanPublicUrl(raw);
  if (!cleaned) return "";
  try {
    return new URL(cleaned).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function guardrailNumbers(daily: number) {
  const safeDaily = Number.isFinite(daily) && daily >= 5 ? Math.round(daily) : 30;
  const dailyMax = Math.round(safeDaily * 1.5);
  const monthlyRef = safeDaily * 30;
  const minSpend = Math.max(50, safeDaily * 3);
  return { daily: safeDaily, dailyMax, monthlyRef, minSpend };
}

export function perDayCents(totalCents: number, weeks: number): number {
  return Math.round(totalCents / (weeks * 7));
}
