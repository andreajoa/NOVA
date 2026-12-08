import { isValidTemplateId } from "./templates";
import type { GeneratedHook, TemplateId } from "./types";

const WORKERS_AI_BASE = "https://api.cloudflare.com/client/v4/accounts";
const PRIMARY_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const FALLBACK_MODEL = "@cf/meta/llama-3.1-8b-instruct-fp8-fast";

function getAiCredentials(): { accountId: string; apiToken: string } | null {
  const accountId = (
    process.env.NOVA_CF_AI_ACCOUNT_ID ||
    process.env.CLOUDFLARE_AI_ACCOUNT_ID ||
    process.env.NOVA_CF_ACCOUNT_ID ||
    process.env.CLOUDFLARE_ACCOUNT_ID ||
    ""
  ).trim();
  const apiToken = (
    process.env.NOVA_CF_AI_API_TOKEN ||
    process.env.CLOUDFLARE_AI_API_TOKEN ||
    ""
  ).trim();
  if (!accountId || !apiToken) return null;
  return { accountId, apiToken };
}

export function isWorkersAiConfigured(): boolean {
  return Boolean(getAiCredentials());
}

export function buildDeterministicHooks(input: {
  brandName: string;
  productTitle: string;
  description: string;
  priceLabel: string;
  domain: string;
}): GeneratedHook[] {
  const brand = input.brandName || input.domain;
  const shortTitle = input.productTitle.length > 42 ? `${input.productTitle.slice(0, 39).trimEnd()}...` : input.productTitle;
  const priceBit = input.priceLabel ? ` — ${input.priceLabel}` : "";
  const cleanDesc = (input.description || `Explore ${shortTitle} on ${input.domain}.`).slice(0, 110);

  return [
    {
      angle: "Pattern Interrupt · Direct Outcome",
      funnel: "TOF",
      headline: `Stop Scrolling. Meet ${brand}.`,
      subheadline: cleanDesc,
      cta: "Shop Now",
      recommendedTemplate: "kinetic-hook",
      rationale: "Opens with bold kinetic contrast inside 0.8s to boost 3-second thumb-stop rate.",
    },
    {
      angle: "Problem / Fix Split",
      funnel: "MOF",
      headline: `Why Teams Switch To ${brand}`,
      subheadline: `Built around real results — zero bloated setup on ${input.domain}.`,
      cta: "See How It Works",
      recommendedTemplate: "before-after-split",
      rationale: "Dual-pane comparison isolates friction vs payoff for mid-funnel evaluators.",
    },
    {
      angle: "Verified Proof & Specs",
      funnel: "MOF",
      headline: `Every Spec. Zero Guesswork.`,
      subheadline: `${shortTitle}${priceBit}. Transparent features straight from ${input.domain}.`,
      cta: "Inspect Details",
      recommendedTemplate: "metric-ticker",
      rationale: "Monospace ledger format converts skeptical buyers better than hype copy.",
    },
    {
      angle: "Price Anchor / Offer",
      funnel: "BOF",
      headline: input.priceLabel ? `Get Started From ${input.priceLabel}` : `Upgrade With ${brand} Today`,
      subheadline: `Ready right now at ${input.domain} — refresh stale retargeting ads fast.`,
      cta: "Claim Offer",
      recommendedTemplate: "price-drop-flash",
      rationale: "Sharp price anchor + rotated real media card closes warm cart abandoners.",
    },
    {
      angle: "Editorial Brand Poster",
      funnel: "TOF",
      headline: `${shortTitle}, Rebuilt Fast.`,
      subheadline: `High-contrast typography + real media built for Meta Reels & Feed.`,
      cta: "Explore Live",
      recommendedTemplate: "editorial-manychat",
      rationale: "Paper-to-obsidian visual inversion stands out in dark social feeds.",
    },
  ];
}

function parseHooksJson(rawText: string, fallback: GeneratedHook[]): GeneratedHook[] | null {
  const match = rawText.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as { hooks?: unknown };
    if (!Array.isArray(parsed.hooks) || parsed.hooks.length < 3) return null;
    const out: GeneratedHook[] = [];
    for (let i = 0; i < parsed.hooks.length && out.length < 5; i += 1) {
      const h = parsed.hooks[i] as Record<string, unknown>;
      const headline = String(h?.headline ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, 62);
      const subheadline = String(h?.subheadline ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, 130);
      const cta = String(h?.cta ?? "Shop Now").replace(/[\r\n]+/g, " ").trim().slice(0, 26);
      const angle = String(h?.angle ?? fallback[i]?.angle ?? "Direct Hook").trim().slice(0, 48);
      const rationale = String(h?.rationale ?? "Built for sharp 3-second scroll-stop retention.").trim().slice(0, 140);
      const rawFunnel = String(h?.funnel ?? "TOF").toUpperCase();
      const funnel: "TOF" | "MOF" | "BOF" = rawFunnel === "MOF" || rawFunnel === "BOF" ? rawFunnel : "TOF";
      const rawTpl = String(h?.recommendedTemplate ?? "");
      const recommendedTemplate: TemplateId = isValidTemplateId(rawTpl)
        ? rawTpl
        : fallback[i]?.recommendedTemplate ?? "kinetic-hook";
      const wordCount = headline.split(/\s+/).filter(Boolean).length;
      if (wordCount >= 2 && headline.length >= 10 && subheadline.length >= 14) {
        out.push({ angle, funnel, headline, subheadline, cta: cta || "Shop Now", recommendedTemplate, rationale });
      }
    }
    if (out.length < 2) return null;
    // Always pad to 5 full hooks using unused deterministic angles so the UI never drops below 5
    const usedTemplates = new Set(out.map((item) => item.recommendedTemplate));
    for (const fb of fallback) {
      if (out.length >= 5) break;
      if (!usedTemplates.has(fb.recommendedTemplate)) {
        out.push(fb);
        usedTemplates.add(fb.recommendedTemplate);
      }
    }
    for (const fb of fallback) {
      if (out.length >= 5) break;
      if (!out.some((x) => x.headline === fb.headline)) out.push(fb);
    }
    return out.slice(0, 5);
  } catch {
    return null;
  }
}

export async function generateMotionAdHooks(input: {
  brandName: string;
  productTitle: string;
  description: string;
  priceLabel: string;
  domain: string;
  fatigueContext?: string;
}): Promise<{ hooks: GeneratedHook[]; provider: "workers-ai" | "deterministic" }> {
  const fallback = buildDeterministicHooks(input);
  const creds = getAiCredentials();
  if (!creds) return { hooks: fallback, provider: "deterministic" };

  const systemPrompt =
    "You are an elite US Meta Ads direct-response creative director writing sharp kinetic motion-graphics ad copy (HyperFrames + GSAP). " +
    "Never invent fake star ratings, fake testimonials, or unverified claims. " +
    "EVERY headline MUST be a punchy 3 to 6 word phrase (16 to 44 characters) naming a real product trait, outcome, or offer — NEVER a single-word label like 'Elegance' or 'Crafted'. " +
    "Each subheadline must be 45 to 115 characters grounded in the provided product details. " +
    "Return ONLY valid JSON: {\"hooks\":[{\"angle\":\"...\",\"funnel\":\"TOF|MOF|BOF\",\"headline\":\"3-6 word scroll-stop hook\",\"subheadline\":\"...\",\"cta\":\"2-3 words\",\"recommendedTemplate\":\"kinetic-hook|price-drop-flash|verified-proof|before-after-split|product-orbit-3d|metric-ticker|editorial-manychat|urgency-launch\",\"rationale\":\"1 short sentence\"}]} with exactly 5 distinct hooks.";

  const userPayload = JSON.stringify({
    brand: input.brandName,
    domain: input.domain,
    productTitle: input.productTitle,
    description: input.description.slice(0, 320),
    priceOrOffer: input.priceLabel || "Not listed",
    fatigueNote: input.fatigueContext || "Fresh creative test batch",
  });

  for (const model of [PRIMARY_MODEL, FALLBACK_MODEL]) {
    try {
      const res = await fetch(`${WORKERS_AI_BASE}/${creds.accountId}/ai/run/${model}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${creds.apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPayload },
          ],
          max_tokens: 900,
          temperature: 0.45,
        }),
        signal: AbortSignal.timeout(11_000),
      });
      if (!res.ok) continue;
      const body = (await res.json()) as {
        result?: { response?: unknown; choices?: Array<{ message?: { content?: unknown } }> };
      };
      const respField = body.result?.response;
      let rawText = "";
      if (respField && typeof respField === "object") {
        rawText = JSON.stringify(respField);
      } else if (typeof respField === "string") {
        rawText = respField;
      } else if (typeof body.result?.choices?.[0]?.message?.content === "string") {
        rawText = body.result.choices[0].message.content;
      }
      const parsed = parseHooksJson(rawText, fallback);
      if (parsed) return { hooks: parsed, provider: "workers-ai" };
    } catch {
      // try fallback model
    }
  }
  return { hooks: fallback, provider: "deterministic" };
}
