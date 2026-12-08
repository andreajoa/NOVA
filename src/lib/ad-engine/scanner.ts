import { generateMotionAdHooks } from "./ai";
import { normalizeAndValidatePublicUrl, safeFetchPublicHtml } from "./ssrf";
import type { MotionAdPayload, ScanPillar, StoreAdScanResult } from "./types";

/** 100% real, verified first-party brand specimens (zero invented numbers or testimonials). */
export const REAL_SPECIMEN_PAYLOADS: Record<string, MotionAdPayload> = {
  "novaemail.online": {
    brandName: "NovaMail",
    domain: "novaemail.online",
    productTitle: "Email Marketing, CRM & API",
    hookHeadline: "Unlimited Contacts. Zero Contact Tax.",
    subheadline: "Email marketing, visual automations and a Resend-compatible API from your own verified domain.",
    offerBadge: "FROM $12 / MO",
    priceLabel: "$12/mo · 10k emails",
    proofQuote: "Real verified platform: DKIM, SPF & DMARC setup plus unlimited subscribers on every tier.",
    proofMetricLabel: "LIVE AUDIT SPECIMEN",
    proofMetricValue: "$12",
    bullets: [
      "Unlimited contacts — pay only for emails sent",
      "1-click SPF, DKIM & DMARC domain auth",
      "Built-in Kanban CRM, funnels & webhooks",
    ],
    ctaText: "Start Sending",
    imageUrl: "https://novaemail.online/og.png",
    accentColor: "#D7FF00",
    templateId: "kinetic-hook",
    ratio: "9:16",
  },
  "citeshelf.online": {
    brandName: "CiteShelf",
    domain: "citeshelf.online",
    productTitle: "AI Shopping & GEO Engine",
    hookHeadline: "Get Cited Inside ChatGPT Search.",
    subheadline: "Publish llms-full.txt, clean .md product mirrors and AI shopping feeds directly from Cloudflare edge.",
    offerBadge: "FREE 8-PILLAR SCAN",
    priceLabel: "From $49/mo",
    proofQuote: "Measures 16 AI crawlers, llms.txt, llms-full.txt, JSON-LD & Speakable DOM signals live.",
    proofMetricLabel: "AI CRAWLERS CHECKED",
    proofMetricValue: "16/16",
    bullets: [
      "Full llms-full.txt hosted with zero truncation",
      "Clean per-SKU Markdown mirrors on Cloudflare",
      "Live Meta Llama 3.3 prompt & gap tracker",
    ],
    ctaText: "Run Free Audit",
    imageUrl: "",
    accentColor: "#10B981",
    templateId: "verified-proof",
    ratio: "9:16",
  },
};

function decodeEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pickMeta(html: string, keys: string[]): string {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, "i"),
      new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`, "i"),
    ];
    for (const re of patterns) {
      const m = html.match(re);
      if (m?.[1]) return decodeEntities(m[1]);
    }
  }
  return "";
}

function resolveAbs(base: string, maybeRel: string): string {
  if (!maybeRel) return "";
  try {
    const u = new URL(maybeRel.trim(), base);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
  } catch {
    // ignore malformed relative url
  }
  return "";
}

function detectPlatform(html: string): string {
  const lower = html.toLowerCase();
  if (lower.includes("cdn.shopify.com") || lower.includes("shopify-section")) return "Shopify";
  if (lower.includes("woocommerce") || lower.includes("wp-content/plugins/woocommerce")) return "WooCommerce";
  if (lower.includes("bigcommerce")) return "BigCommerce";
  if (lower.includes("__next_data__") || lower.includes("/_next/static/")) return "Next.js";
  if (lower.includes("webflow.com")) return "Webflow";
  if (lower.includes("squarespace")) return "Squarespace";
  return "Custom Web";
}

function extractJsonLdSignals(html: string): {
  price: string;
  currency: string;
  brand: string;
  hasProductSchema: boolean;
  images: string[];
} {
  const matches = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  let price = "";
  let currency = "USD";
  let brand = "";
  let hasProductSchema = false;
  const images: string[] = [];

  for (const m of matches) {
    const raw = (m[1] || "").trim();
    if (!raw || raw.length > 200_000) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : (parsed as { "@graph"?: unknown[] })?.["@graph"] ?? [parsed];
      for (const node of list) {
        if (!node || typeof node !== "object") continue;
        const rec = node as Record<string, unknown>;
        const typ = String(rec["@type"] ?? "").toLowerCase();
        if (typ.includes("product") || typ.includes("softwareapplication") || typ.includes("offer")) {
          hasProductSchema = true;
          const b = rec.brand as { name?: string } | string | undefined;
          if (!brand && typeof b === "string") brand = b;
          if (!brand && b && typeof b === "object" && typeof b.name === "string") brand = b.name;
          const offers = Array.isArray(rec.offers) ? rec.offers[0] : rec.offers;
          if (offers && typeof offers === "object") {
            const o = offers as Record<string, unknown>;
            if (!price && (typeof o.price === "string" || typeof o.price === "number")) {
              price = String(o.price);
            }
            if (typeof o.priceCurrency === "string") currency = o.priceCurrency;
          }
          const img = rec.image;
          if (typeof img === "string") images.push(img);
          else if (Array.isArray(img)) {
            for (const x of img) if (typeof x === "string") images.push(x);
          }
        }
      }
    } catch {
      // ignore invalid JSON-LD blocks
    }
  }
  return { price, currency, brand, hasProductSchema, images };
}

function gradeFor(score: number): string {
  if (score >= 90) return "A+";
  if (score >= 82) return "A";
  if (score >= 74) return "B+";
  if (score >= 65) return "B";
  if (score >= 52) return "C";
  return "D";
}

export async function scanStoreForMotionAds(rawUrl: string): Promise<StoreAdScanResult> {
  const normalized = normalizeAndValidatePublicUrl(rawUrl);
  const { finalUrl, html } = await safeFetchPublicHtml(normalized.toString());
  const finalObj = new URL(finalUrl);
  const domain = finalObj.hostname.toLowerCase().replace(/^www\./, "");

  const titleTag = decodeEntities((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").slice(0, 160));
  const h1Tag = decodeEntities((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "").replace(/<[^>]+>/g, " ").slice(0, 140));
  const ogTitle = pickMeta(html, ["og:title", "twitter:title"]);
  const siteName = pickMeta(html, ["og:site_name", "application-name"]);
  const description = pickMeta(html, ["og:description", "description", "twitter:description"]);
  const ogImage = resolveAbs(finalUrl, pickMeta(html, ["og:image", "og:image:secure_url", "twitter:image"]));
  const metaPrice = pickMeta(html, ["product:price:amount", "og:price:amount"]);
  const metaCurrency = pickMeta(html, ["product:price:currency", "og:price:currency"]);

  const ld = extractJsonLdSignals(html);
  const platform = detectPlatform(html);

  const brandName = (siteName || ld.brand || domain.split(".")[0] || domain)
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .slice(0, 42);
  const title = (ogTitle || h1Tag || titleTag || brandName).slice(0, 90);

  // Regex fallback for visible USD/GBP/EUR/AUD pricing
  const regexPrice = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .match(/(?:US\$|\$|£|€)\s?\d{1,4}(?:[.,]\d{2})?(?:\s*\/\s*mo(?:nth)?)?/i)?.[0];

  const currency = metaCurrency || ld.currency || "USD";
  const rawPrice = metaPrice || ld.price;
  const priceLabel = rawPrice
    ? `${currency === "GBP" ? "£" : currency === "EUR" ? "€" : "$"}${rawPrice}`
    : (regexPrice || "").trim();

  const imgSet = new Set<string>();
  if (ogImage) imgSet.add(ogImage);
  for (const li of ld.images) {
    const abs = resolveAbs(finalUrl, li);
    if (abs) imgSet.add(abs);
  }
  const images = Array.from(imgSet).slice(0, 6);
  const imageUrl = images[0] ?? "";

  const lowerHtml = html.toLowerCase();
  const hasSocialProof = /\b(verified|customers|trusted|guarantee|money[- ]back|reviews|case study|live)\b/i.test(lowerHtml);
  const hasMetaPixel = lowerHtml.includes("fbq(") || lowerHtml.includes("connect.facebook.net");
  const hasCta = /<(?:a|button)[^>]*>\s*(?:buy|shop|add to cart|start|try|get started|book|claim)/i.test(html);

  const pillars: ScanPillar[] = [
    {
      id: "hero-media",
      label: "High-res product / OG image",
      score: imageUrl ? 20 : 4,
      maxScore: 20,
      status: imageUrl ? "pass" : "gap",
      detail: imageUrl ? `${images.length} public media asset(s) detected for motion frames.` : "No og:image or JSON-LD product photo detected.",
    },
    {
      id: "hook-clarity",
      label: "Scroll-stop headline (H1 / OG)",
      score: title.length >= 10 && title.length <= 75 ? 20 : title.length >= 4 ? 12 : 4,
      maxScore: 20,
      status: title.length >= 10 && title.length <= 75 ? "pass" : "warn",
      detail: title ? `Detected: "${title.slice(0, 64)}"` : "Missing crisp H1 headline.",
    },
    {
      id: "price-offer",
      label: "Visible price / offer anchor",
      score: priceLabel ? 20 : 6,
      maxScore: 20,
      status: priceLabel ? "pass" : "warn",
      detail: priceLabel ? `Found offer anchor: ${priceLabel}.` : "No explicit price tag parsed; add a sharp offer anchor in Scene 2.",
    },
    {
      id: "structured-data",
      label: "Product / Offer JSON-LD schema",
      score: ld.hasProductSchema ? 15 : 4,
      maxScore: 15,
      status: ld.hasProductSchema ? "pass" : "gap",
      detail: ld.hasProductSchema ? "Structured schema enables automatic SKU sync." : "Add Product/SoftwareApplication JSON-LD for catalog feeds.",
    },
    {
      id: "proof-cta",
      label: "Trust signals & clear CTA",
      score: (hasSocialProof ? 8 : 2) + (hasCta ? 7 : 2),
      maxScore: 15,
      status: hasSocialProof && hasCta ? "pass" : "warn",
      detail: hasSocialProof && hasCta ? "Direct CTA & trust keywords present." : "Pair clear guarantee/proof block with a single CTA.",
    },
    {
      id: "pixel",
      label: "Meta Pixel / conversion tracking",
      score: hasMetaPixel ? 10 : 4,
      maxScore: 10,
      status: hasMetaPixel ? "pass" : "warn",
      detail: hasMetaPixel ? "Meta Pixel script detected on page." : "No Meta Pixel detected (recommended before scaling ads).",
    },
  ];

  const readinessScore = pillars.reduce((sum, p) => sum + p.score, 0);
  const { hooks, provider } = await generateMotionAdHooks({
    brandName,
    productTitle: title,
    description: description || `${title} on ${domain}`,
    priceLabel,
    domain,
  });

  const leadHook = hooks[0];
  const samplePayload: MotionAdPayload = {
    brandName,
    domain,
    productTitle: title.slice(0, 56),
    hookHeadline: leadHook?.headline || `Meet ${brandName}.`,
    subheadline: leadHook?.subheadline || (description || `Built on ${platform}. See full details on ${domain}.`).slice(0, 120),
    offerBadge: priceLabel ? `OFFER · ${priceLabel}` : `${platform.toUpperCase()} STORE`,
    priceLabel: priceLabel || domain,
    proofQuote: description ? description.slice(0, 110) : `Live scanned from ${domain} — ready for 9:16, 4:5 & 1:1 cloud render.`,
    proofMetricLabel: "AD READINESS SCORE",
    proofMetricValue: `${readinessScore}/100`,
    bullets: [
      imageUrl ? "Real product image framed at 1080p 30fps" : "Kinetic typography built with HyperFrames + GSAP",
      priceLabel ? `Clear price anchor (${priceLabel}) in beat 2` : `5 Llama 3.3 angles ready for split-testing`,
      "Uploads to Meta Ads strictly as PAUSED draft",
    ],
    ctaText: leadHook?.cta || "Learn More",
    imageUrl,
    accentColor: "#D7FF00",
    templateId: leadHook?.recommendedTemplate || "kinetic-hook",
    ratio: "9:16",
  };

  return {
    url: finalUrl,
    domain,
    brandName,
    title,
    description,
    priceLabel,
    currency,
    imageUrl,
    images,
    platform,
    readinessScore,
    grade: gradeFor(readinessScore),
    pillars,
    hooks,
    hookProvider: provider,
    samplePayload,
    scannedAt: new Date().toISOString(),
  };
}
