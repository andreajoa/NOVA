import { adLanguage } from "@/lib/ads/product-scan";
import { auth } from "@clerk/nextjs/server";
import { z } from "zod";
import { scanStoreForMotionAds } from "@/lib/ad-engine/scanner";
import { mediaAdvice } from "@/lib/ad-engine/ai";
import { novaOrigin } from "@/lib/ads/origin";
import { rows, setup } from "@/lib/ads/storage";
import type { Metric } from "@/lib/ads/policy";
import type { StoreAdScanResult } from "@/lib/ad-engine/types";
export const maxDuration = 80;
const input = z.object({
  account: z
    .string()
    .regex(/^act_\d+$/)
    .optional(),
  goal: z.enum(["sale", "traffic", "lead", "booking", "whatsapp"]),
  urls: z
    .array(
      z
        .url()
        .regex(/^https:\/\//)
        .max(1600),
    )
    .max(3),
  daily: z.number().positive().max(1000000),
  currency: z.enum(["BRL", "USD", "EUR", "GBP", "CAD", "AUD"]),
  question: z.string().trim().min(2).max(600),
  history: z
    .array(
      z.object({ question: z.string().max(600), answer: z.string().max(1800) }),
    )
    .max(3),
});
const advice: Record<string, [string, string]> = {
  "hero-media": ["Product photo", "Show the product in use above the fold and set a sharing image."],
  "hook-clarity": ["Headline", "State what you sell and who it is for in the first headline."],
  "price-offer": ["Offer", "Show the price and purchase terms next to the button."],
  "structured-data": ["Product data", "Include structured product data with price, currency and availability."],
  "proof-cta": ["Trust and action", "Use one clear button and verifiable delivery or return details."],
  pixel: ["Tracking", "Check conversion events in Events Manager. Tracking may load only after consent."],
};
function summary(s: StoreAdScanResult) {
  return {
    domain: s.domain,
    title: s.title.slice(0, 110),
    price: s.priceLabel,
    score: s.readinessScore,
    checks: s.pillars.map((p) => ({
      label: advice[p.id]?.[0] || p.label,
      score: p.score,
      max: p.maxScore,
      fix: p.status === "pass" ? "" : advice[p.id]?.[1],
    })),
  };
}
const requests = new Map<string, number>();
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response(null, { status: 401 });
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site" ||
    (req.headers.has("origin") && req.headers.get("origin") !== novaOrigin(req))
  )
    return new Response(null, { status: 403 });
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { error: "Check the question, budget and HTTPS links." },
      { status: 400 },
    );
  const now = Date.now();
  for (const [id, t] of requests) if (now - t > 3000) requests.delete(id);
  if (requests.has(userId))
    return Response.json(
      { error: "Wait a few seconds before asking again." },
      { status: 429 },
    );
  requests.set(userId, now);
  const { account, urls, ...params } = parsed.data;
  let report = null;
  if (account) {
    await setup();
    const [row] = await rows(
      "SELECT data,checked FROM nova_reports WHERE owner=? AND account=?",
      userId,
      account,
    );
    if (row) {
      const { data, currency } = JSON.parse(String(row.data)) as {
        data: Metric[];
        currency: string;
      };
      const totals = data.reduce(
        (a, m) => ({
          spend: a.spend + m.spend,
          revenue: a.revenue + m.revenue,
          orders: a.orders + m.orders,
          clicks: a.clicks + m.clicks,
        }),
        { spend: 0, revenue: 0, orders: 0, clicks: 0 },
      );
      report = {
        ...totals,
        currency,
        checked: row.checked,
        roas: totals.spend
          ? Number((totals.revenue / totals.spend).toFixed(2))
          : null,
      };
    }
  }
  const sites = await Promise.all(
    urls.map(async (url) => {
      try {
        return summary(await scanStoreForMotionAds(url, adLanguage));
      } catch {
        return null;
      }
    }),
  );
  const own = sites[0];
  const priorities =
    own?.checks
      .filter((c) => c.fix)
      .sort((a, b) => b.max - b.score - (a.max - a.score)) || [];
  const comparison = sites
    .slice(1)
    .map((site) =>
      site && own
        ? site.checks
            .filter((c, i) => c.score > own.checks[i]?.score)
            .map((c) => c.label)
        : [],
    );
  const ai = await mediaAdvice({ ...params, report, sites, comparison });
  const goal = {
    sale: "cost per purchase and ROAS",
    traffic: "cost per click",
    lead: "cost per lead",
    booking: "clicks and confirmed bookings",
    whatsapp: "clicks and qualified conversations",
  }[params.goal];
  const fallback = [
    report
      ? `Last Meta sync at ${report.checked} UTC. Spend ${report.currency} ${report.spend.toFixed(2)}, purchases ${report.orders}, ROAS ${report.roas ?? "unavailable"}.`
      : "No report has been synced for this account yet.",
    priorities[0]?.fix,
    `Test two headlines with the same audience and image. Keep the total daily budget at ${params.currency} ${params.daily}. Compare ${goal}.`,
  ]
    .filter(Boolean)
    .join(" ");
  return Response.json(
    {
      sites,
      comparison,
      answer: ai || fallback,
      provider: ai ? "AI" : "Rules",
      report,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
