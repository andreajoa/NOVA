export interface AdEnginePlan {
  id: "ad_starter" | "ad_growth" | "ad_scale";
  name: string;
  tagline: string;
  monthlyUsd: number;
  annualMonthlyUsd: number;
  annualTotalUsd: number;
  highlight?: boolean;
  badge?: string;
  storesLimit: string;
  rendersPerMonth: number;
  hookBatchesPerMonth: string;
  fatigueFrequency: string;
  stripeMonthlyEnvKey: string;
  stripeAnnualEnvKey: string;
  fallbackLegacyPlan: "plus" | "ultra" | "business";
  features: string[];
}

export const AD_ENGINE_PLANS: AdEnginePlan[] = [
  {
    id: "ad_starter",
    name: "Starter",
    tagline: "For solo DTC brands replacing static banners with kinetic motion ads.",
    monthlyUsd: 99,
    annualMonthlyUsd: 82,
    annualTotalUsd: 990,
    storesLimit: "1 store / brand",
    rendersPerMonth: 40,
    hookBatchesPerMonth: "50 Llama 3.3 hook packs / mo",
    fatigueFrequency: "Weekly CSV & Meta fatigue check",
    stripeMonthlyEnvKey: "STRIPE_PRICE_AD_STARTER_MONTHLY",
    stripeAnnualEnvKey: "STRIPE_PRICE_AD_STARTER_ANNUAL",
    fallbackLegacyPlan: "plus",
    features: [
      "40 cloud MP4 renders / month (1080p 30fps)",
      "All 8 HyperFrames + GSAP motion templates",
      "9:16 Reels, 4:5 Feed & 1:1 Square ratios",
      "Unlimited standalone HyperFrames HTML exports",
      "URL product scraper + Brand Kit integration",
      "50 AI hook packs / mo (Meta Llama 3.3)",
      "Zero AI avatars — crisp real product media",
    ],
  },
  {
    id: "ad_growth",
    name: "Growth",
    tagline: "For scaling Shopify & Meta Ads brands fighting creative fatigue weekly.",
    monthlyUsd: 249,
    annualMonthlyUsd: 207,
    annualTotalUsd: 2490,
    highlight: true,
    badge: "Most Popular",
    storesLimit: "5 stores / ad accounts",
    rendersPerMonth: 200,
    hookBatchesPerMonth: "250 Llama 3.3 hook packs / mo",
    fatigueFrequency: "Daily automated Meta Ads radar",
    stripeMonthlyEnvKey: "STRIPE_PRICE_AD_GROWTH_MONTHLY",
    stripeAnnualEnvKey: "STRIPE_PRICE_AD_GROWTH_ANNUAL",
    fallbackLegacyPlan: "ultra",
    features: [
      "200 cloud MP4 renders / month on Cloudflare R2",
      "1-click Shopify catalog sync (photos, prices, SKUs)",
      "Meta Ads CSV fatigue sync (OAuth API in app review)",
      "Daily fatigue radar + NovaMail email alerts",
      "PAUSED-ready MP4 packs (1-click Meta OAuth in review)",
      "250 AI hook & angle packs / mo (Meta Llama 3.3)",
      "Includes NOVA Legacy AI Image Studio (FLUX.2)",
    ],
  },
  {
    id: "ad_scale",
    name: "Scale",
    tagline: "For performance agencies & multi-brand operators running high velocity.",
    monthlyUsd: 499,
    annualMonthlyUsd: 415,
    annualTotalUsd: 4990,
    badge: "Agencies",
    storesLimit: "Unlimited stores & accounts",
    rendersPerMonth: 750,
    hookBatchesPerMonth: "Unlimited Llama 3.3 hook packs",
    fatigueFrequency: "Daily radar + webhook & MCP API",
    stripeMonthlyEnvKey: "STRIPE_PRICE_AD_SCALE_MONTHLY",
    stripeAnnualEnvKey: "STRIPE_PRICE_AD_SCALE_ANNUAL",
    fallbackLegacyPlan: "business",
    features: [
      "750 cloud MP4 renders / month + priority queue",
      "Unlimited Shopify stores & Meta ad accounts",
      "Batch PAUSED-ready MP4 packs across client accounts",
      "White-label HTML/MP4 exports with zero watermarks",
      "Claude MCP + REST API access for agent workflows",
      "Zero-egress R2 CDN links for client approvals",
      "Dedicated onboarding & custom motion template slots",
    ],
  },
];

export const LEGACY_STUDIO_PLANS = [
  { id: "basic", name: "Creator Basic", monthlyUsd: 7, annualMonthlyUsd: 5, credits: "70 credits/mo", note: "Legacy generative studio access" },
  { id: "plus", name: "Creator Plus", monthlyUsd: 49, annualMonthlyUsd: 34, credits: "500 credits/mo", note: "Legacy generative studio + image models" },
  { id: "ultra", name: "Creator Ultra", monthlyUsd: 129, annualMonthlyUsd: 89, credits: "3,000 credits/mo", note: "Legacy unlimited image + high-volume video" },
  { id: "business", name: "Creator Business", monthlyUsd: 89, annualMonthlyUsd: 62, credits: "3.000 créditos/mês", note: "Creator Business" },
];

export function planTotalUsd(id: string, billing: string) {
  const plan = [...AD_ENGINE_PLANS, ...LEGACY_STUDIO_PLANS].find(p => p.id === id);
  if (!plan || !["monthly", "annual"].includes(billing)) return undefined;
  if (billing === "monthly") return plan.monthlyUsd;
  return "annualTotalUsd" in plan ? plan.annualTotalUsd : plan.annualMonthlyUsd * 12;
}
