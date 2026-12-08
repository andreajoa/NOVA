import { generateMotionAdHooks } from "./ai";
import {
  normalizeAndValidatePublicUrl,
  safeFetchPublicHtml,
  safeFetchPublicJson,
} from "./ssrf";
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

export interface ShopifyPublicProduct {
  handle: string;
  title: string;
  vendor: string;
  description: string;
  priceLabel: string;
  compareAtLabel: string;
  currency: string;
  images: string[];
  productUrl: string;
}

interface RawShopifyProduct {
  handle?: string;
  title?: string;
  vendor?: string;
  body_html?: string;
  variants?: Array<{ price?: string | number; compare_at_price?: string | number | null }>;
  images?: Array<{ src?: string } | string>;
  image?: { src?: string } | string | null;
}

export function decodeEntities(raw: string): string {
  return raw
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
    })
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/&rsquo;|&lsquo;/gi, "'")
    .replace(/&rdquo;|&ldquo;/gi, '"')
    .replace(/&mdash;/gi, "—")
    .replace(/&ndash;/gi, "–")
    .replace(/&middot;/gi, "·")
    .replace(/\s+/g, " ")
    .trim();
}

function stripTags(html: string): string {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  );
}

function pickMeta(html: string, keys: string[]): string {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, "i"),
      new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name|itemprop)=["']${escaped}["']`, "i"),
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
  const cleaned = decodeEntities(maybeRel).trim();
  if (!cleaned || cleaned.startsWith("data:") || cleaned.startsWith("blob:") || cleaned.startsWith("javascript:")) {
    return "";
  }
  try {
    const u = new URL(cleaned.startsWith("//") ? `https:${cleaned}` : cleaned, base);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
  } catch {
    // ignore malformed relative url
  }
  return "";
}

function isLikelyProductImage(url: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  if (lower.endsWith(".svg") || lower.includes(".svg?")) return false;
  if (lower.endsWith(".ico") || lower.includes("favicon")) return false;
  if (
    /(?:^|[/._-])(logo|icon|sprite|spacer|pixel|tracking|badge|flag|payment|visa|mastercard|paypal|amex|klarna|afterpay|star-rating|avatar|placeholder|1x1|blank|loader|spinner)(?:[/._-]|$)/i.test(
      lower,
    )
  ) {
    return false;
  }
  if (lower.includes("doubleclick.net") || lower.includes("facebook.com/tr") || lower.includes("google-analytics")) {
    return false;
  }
  return true;
}

function currencySymbol(code: string): string {
  const c = (code || "USD").toUpperCase().trim();
  if (c === "BRL") return "R$";
  if (c === "GBP") return "£";
  if (c === "EUR") return "€";
  if (c === "ZAR") return "R";
  if (c === "CAD") return "CA$";
  if (c === "AUD") return "A$";
  if (c === "JPY") return "¥";
  if (c === "MXN") return "MX$";
  return "$";
}

function formatPriceNumber(raw: string | number | null | undefined, currency: string): string {
  if (raw === null || raw === undefined) return "";
  const str = String(raw).trim();
  if (!str) return "";
  const num = Number.parseFloat(str.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(num) || num <= 0) return "";
  const formatted = Number.isInteger(num) ? `${num}.00` : num.toFixed(2);
  const sym = currencySymbol(currency);
  return sym === "R$" || sym === "R" ? `${sym} ${formatted}` : `${sym}${formatted}`;
}

function inferCurrencyFromDomain(hostname: string): string {
  const h = hostname.toLowerCase();
  if (h.endsWith(".com.br") || h.endsWith(".br")) return "BRL";
  if (h.endsWith(".co.uk") || h.endsWith(".uk")) return "GBP";
  if (h.endsWith(".co.za")) return "ZAR";
  if (h.endsWith(".ca")) return "CAD";
  if (h.endsWith(".com.au") || h.endsWith(".au")) return "AUD";
  if (h.endsWith(".de") || h.endsWith(".fr") || h.endsWith(".es") || h.endsWith(".it") || h.endsWith(".nl") || h.endsWith(".pt")) {
    return "EUR";
  }
  return "USD";
}

function detectPlatform(html: string): string {
  const lower = html.toLowerCase();
  if (lower.includes("cdn.shopify.com") || lower.includes("shopify-section") || lower.includes("shopify.theme")) {
    return "Shopify";
  }
  if (lower.includes("woocommerce") || lower.includes("wp-content/plugins/woocommerce")) return "WooCommerce";
  if (lower.includes("nuvemshop") || lower.includes("tiendanube") || lower.includes("mitiendanube")) return "Nuvemshop";
  if (lower.includes("vtexassets") || lower.includes("vteximg") || lower.includes("vtex.com")) return "VTEX";
  if (lower.includes("bigcommerce")) return "BigCommerce";
  if (lower.includes("magento") || lower.includes("mage/cookies")) return "Magento";
  if (lower.includes("wixstatic.com")) return "Wix";
  if (lower.includes("__next_data__") || lower.includes("/_next/static/")) return "Next.js";
  if (lower.includes("webflow.com")) return "Webflow";
  if (lower.includes("squarespace")) return "Squarespace";
  return "Custom Web";
}

function isBotChallengeOrBlockPage(status: number, titleTag: string, html: string): boolean {
  const t = titleTag.toLowerCase();
  if (
    t === "just a moment..." ||
    t.includes("attention required") ||
    t.includes("sorry, you have been blocked") ||
    t.includes("access denied") ||
    t.includes("verify you are human") ||
    t.includes("robot or human") ||
    t.includes("are you a robot") ||
    t.includes("pardon our interruption") ||
    t.includes("security check") ||
    t.includes("ddos-guard")
  ) {
    return true;
  }
  if (status === 401 || status === 403 || status === 429) return true;
  const snippet = html.slice(0, 6000).toLowerCase();
  if (
    status === 503 &&
    (snippet.includes("cf-browser-verification") || snippet.includes("challenges.cloudflare.com"))
  ) {
    return true;
  }
  return false;
}

function extractImageUrlFromNode(node: unknown): string[] {
  const out: string[] = [];
  if (typeof node === "string") {
    out.push(node);
  } else if (Array.isArray(node)) {
    for (const item of node) out.push(...extractImageUrlFromNode(item));
  } else if (node && typeof node === "object") {
    const rec = node as Record<string, unknown>;
    if (typeof rec.url === "string") out.push(rec.url);
    else if (typeof rec.contentUrl === "string") out.push(rec.contentUrl);
  }
  return out;
}

function extractPriceFromOfferNode(offers: unknown): { price: string; currency: string } {
  const list = Array.isArray(offers) ? offers : offers ? [offers] : [];
  let bestPrice = "";
  let bestCurrency = "";
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    if (!bestCurrency && typeof o.priceCurrency === "string") bestCurrency = o.priceCurrency;
    const candidates = [
      o.price,
      o.lowPrice,
      (o.priceSpecification as Record<string, unknown> | undefined)?.price,
      o.highPrice,
    ];
    for (const c of candidates) {
      if (typeof c === "number" && c > 0) {
        bestPrice = String(c);
        break;
      }
      if (typeof c === "string") {
        const parsed = Number.parseFloat(c.replace(/[^\d.]/g, ""));
        if (Number.isFinite(parsed) && parsed > 0) {
          bestPrice = String(parsed);
          break;
        }
      }
    }
    if (bestPrice) break;
    if (o.offers) {
      const nested = extractPriceFromOfferNode(o.offers);
      if (nested.price) return nested;
    }
  }
  return { price: bestPrice, currency: bestCurrency };
}

function extractJsonLdSignals(html: string): {
  name: string;
  description: string;
  price: string;
  currency: string;
  brand: string;
  hasProductSchema: boolean;
  images: string[];
} {
  const matches = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  let name = "";
  let description = "";
  let price = "";
  let currency = "";
  let brand = "";
  let hasProductSchema = false;
  const images: string[] = [];

  for (const m of matches) {
    const raw = (m[1] || "").trim();
    if (!raw || raw.length > 350_000) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : ((parsed as { "@graph"?: unknown[] })?.["@graph"] ?? [parsed]);
      for (const node of list) {
        if (!node || typeof node !== "object") continue;
        const rec = node as Record<string, unknown>;
        const rawType = rec["@type"];
        const types = Array.isArray(rawType) ? rawType.map((t) => String(t).toLowerCase()) : [String(rawType ?? "").toLowerCase()];
        const isProduct = types.some(
          (t) => t === "product" || t === "productgroup" || t.includes("softwareapplication") || t === "offer",
        );
        if (isProduct) {
          hasProductSchema = true;
          if (!name && typeof rec.name === "string" && rec.name.trim()) {
            name = decodeEntities(rec.name.trim());
          }
          if (!description && typeof rec.description === "string" && rec.description.trim()) {
            description = stripTags(rec.description).slice(0, 320);
          }
          const b = rec.brand as { name?: string } | string | undefined;
          if (!brand && typeof b === "string") brand = decodeEntities(b);
          if (!brand && b && typeof b === "object" && typeof b.name === "string") brand = decodeEntities(b.name);

          const direct = extractPriceFromOfferNode(rec.offers);
          if (!price && direct.price) price = direct.price;
          if (!currency && direct.currency) currency = direct.currency;

          if (!price && Array.isArray(rec.hasVariant)) {
            for (const v of rec.hasVariant) {
              if (v && typeof v === "object") {
                const vo = extractPriceFromOfferNode((v as Record<string, unknown>).offers);
                if (vo.price) {
                  price = vo.price;
                  if (!currency && vo.currency) currency = vo.currency;
                  break;
                }
              }
            }
          }
          images.push(...extractImageUrlFromNode(rec.image));
        }
      }
    } catch {
      // ignore invalid JSON-LD blocks
    }
  }
  return { name, description, price, currency, brand, hasProductSchema, images };
}

function extractFallbackImages(html: string, baseUrl: string): string[] {
  const out: string[] = [];
  // Amazon / e-commerce high-res attributes
  for (const m of html.matchAll(/(?:data-old-hires|data-zoom-image|data-large_image)=["']([^"']+)["']/gi)) {
    const abs = resolveAbs(baseUrl, m[1] || "");
    if (abs && isLikelyProductImage(abs)) out.push(abs);
  }
  const amzDynamic = html.match(/id=["']landingImage["'][^>]+data-a-dynamic-image=["']([^"']+)["']/i);
  if (amzDynamic?.[1]) {
    try {
      const decoded = decodeEntities(amzDynamic[1]);
      const obj = JSON.parse(decoded) as Record<string, unknown>;
      for (const k of Object.keys(obj)) {
        const abs = resolveAbs(baseUrl, k);
        if (abs && isLikelyProductImage(abs)) out.push(abs);
      }
    } catch {
      // ignore malformed dynamic map
    }
  }
  // Standard <img> tags
  for (const m of html.matchAll(/<img\b([^>]{10,600})>/gi)) {
    const attrs = m[1] || "";
    const wMatch = attrs.match(/\bwidth=["']?(\d+)/i);
    if (wMatch && Number.parseInt(wMatch[1], 10) > 0 && Number.parseInt(wMatch[1], 10) < 120) continue;
    const srcMatch = attrs.match(/\b(?:src|data-src|data-original|data-lazy-src)=["']([^"']+)["']/i);
    if (!srcMatch?.[1]) continue;
    const abs = resolveAbs(baseUrl, srcMatch[1]);
    if (abs && isLikelyProductImage(abs)) out.push(abs);
    if (out.length >= 16) break;
  }
  return out;
}

function extractFallbackPrice(html: string, fallbackCurrency: string): { label: string; currency: string } {
  // Prefer explicit e-commerce price DOM nodes before general page text regex
  const attrPatterns = [
    /<[^>]+itemprop=["']price["'][^>]+content=["']([\d.,]+)["']/i,
    /<[^>]+content=["']([\d.,]+)["'][^>]+itemprop=["']price["']/i,
    /class=["'][^"']*a-offscreen[^"']*["'][^>]*>\s*((?:R\$|US\$|CA\$|A\$|\$|£|€)\s?\d{1,5}(?:[.,]\d{2})?)\s*</i,
    /class=["'][^"']*(?:product-price|price-item--sale|price-item--regular|woocommerce-Price-amount|andes-money-amount)[^"']*["'][^>]*>[\s\S]{0,120}?((?:R\$|US\$|CA\$|A\$|\$|£|€)\s?\d{1,5}(?:[.,]\d{3})*(?:[.,]\d{2})?)/i,
  ];
  for (const re of attrPatterns) {
    const m = html.match(re);
    const val = m?.[1]?.trim();
    if (!val) continue;
    if (/^\d/.test(val)) {
      const lbl = formatPriceNumber(val.replace(/,(?=\d{2}$)/, ".").replace(/,/g, ""), fallbackCurrency);
      if (lbl) return { label: lbl, currency: fallbackCurrency };
    } else {
      const detectedCur = val.startsWith("R$") ? "BRL" : val.startsWith("£") ? "GBP" : val.startsWith("€") ? "EUR" : fallbackCurrency;
      return { label: decodeEntities(val), currency: detectedCur };
    }
  }

  // Visible text regex: avoid catching "$0", "save $10", "free shipping over $50", or "$35/mo" carrier promos on physical products
  const cleanText = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

  const re = /(R\$|US\$|CA\$|A\$|\$|£|€)\s?(\d{1,5}(?:[.,]\d{3})*(?:[.,]\d{2})?)(\s*(?:\/\s*mo(?:nth)?|per\s+month))?/gi;
  let saasFallback = "";
  for (const m of cleanText.matchAll(re)) {
    const idx = m.index ?? 0;
    const before = cleanText.slice(Math.max(0, idx - 32), idx).toLowerCase();
    const after = cleanText.slice(idx + m[0].length, idx + m[0].length + 22).toLowerCase();
    const sym = m[1] || "$";
    const numRaw = (m[2] || "").trim();
    const normalizedNum =
      /,\d{2}$/.test(numRaw) ? numRaw.replace(/\./g, "").replace(",", ".") : numRaw.replace(/,/g, "");
    const n = Number.parseFloat(normalizedNum);
    if (!Number.isFinite(n) || n <= 0) continue;
    if (/(?:save|off|discount|over|shipping|orders|spend|bonus|credit|trade[- ]in|up to)\s*$/i.test(before)) continue;
    if (/^\s*(?:off|cash\s*back|credit|shipping|discount|instant)/i.test(after)) continue;
    const detectedCur = sym === "R$" ? "BRL" : sym === "£" ? "GBP" : sym === "€" ? "EUR" : sym === "CA$" ? "CAD" : sym === "A$" ? "AUD" : fallbackCurrency;
    const formatted = `${sym}${sym === "R$" ? " " : ""}${numRaw}`;
    if (m[3] || /^\s*(?:\/mo|for\s+\d+\s*mo|per\s+month)/i.test(after)) {
      if (!saasFallback) saasFallback = `${formatted}/mo`;
      continue;
    }
    return { label: formatted, currency: detectedCur };
  }
  return { label: saasFallback, currency: fallbackCurrency };
}

function normalizeShopifyProduct(
  origin: string,
  hostname: string,
  p: RawShopifyProduct,
  fallbackCurrency?: string,
): ShopifyPublicProduct | null {
  const title = decodeEntities(String(p.title || "").trim());
  if (!title) return null;
  const currency = fallbackCurrency || inferCurrencyFromDomain(hostname);
  const firstVar =
    (p.variants || []).find((v) => Number.parseFloat(String(v.price ?? "0")) > 0) ||
    p.variants?.[0];
  const priceLabel = formatPriceNumber(firstVar?.price, currency);
  const compareNum = Number.parseFloat(String(firstVar?.compare_at_price ?? "0"));
  const priceNum = Number.parseFloat(String(firstVar?.price ?? "0"));
  const compareAtLabel =
    Number.isFinite(compareNum) && Number.isFinite(priceNum) && compareNum > priceNum
      ? formatPriceNumber(compareNum, currency)
      : "";

  const imgSet = new Set<string>();
  const addImg = (u: string) => {
    const abs = resolveAbs(origin, u);
    if (abs && isLikelyProductImage(abs)) imgSet.add(abs);
  };
  for (const img of p.images || []) {
    if (typeof img === "string") addImg(img);
    else if (img?.src) addImg(img.src);
  }
  if (typeof p.image === "string") addImg(p.image);
  else if (p.image && typeof p.image === "object" && p.image.src) addImg(p.image.src);

  const handle = String(p.handle || "").trim();
  const productUrl = handle ? `${origin}/products/${encodeURIComponent(handle)}` : origin;

  return {
    handle,
    title: title.slice(0, 90),
    vendor: decodeEntities(String(p.vendor || "")).slice(0, 42),
    description: stripTags(String(p.body_html || "")).slice(0, 320),
    priceLabel,
    compareAtLabel,
    currency,
    images: Array.from(imgSet).slice(0, 6),
    productUrl,
  };
}

/** Public Shopify catalog importer — works on any public Shopify store with ZERO OAuth required. */
export async function fetchPublicShopifyCatalog(
  rawStoreUrl: string,
  limit = 6,
): Promise<{ origin: string; domain: string; products: ShopifyPublicProduct[] }> {
  const normalized = normalizeAndValidatePublicUrl(rawStoreUrl);
  const origin = `${normalized.protocol}//${normalized.host}`;
  const capped = Math.max(1, Math.min(12, limit));

  const res = await safeFetchPublicJson<{ products?: RawShopifyProduct[] }>(
    `${origin}/products.json?limit=${capped}`,
    { timeoutMs: 8_000 },
  );
  const finalObj = new URL(res.finalUrl || origin);
  const finalOrigin = `${finalObj.protocol}//${finalObj.host}`;
  const domain = finalObj.hostname.toLowerCase().replace(/^www\./, "");

  if (res.status === 401 || res.status === 403 || res.status === 429) {
    throw new Error(
      `BLOCKED_BY_STORE: ${domain} restricts public /products.json access (HTTP ${res.status}). Paste an individual product URL or use Manual Product Entry.`,
    );
  }
  if (!res.data?.products || !Array.isArray(res.data.products) || res.data.products.length === 0) {
    throw new Error(
      `NO_SHOPIFY_CATALOG: ${domain} does not expose a public Shopify /products.json feed. Use the single Product URL Scanner or Manual Product Entry instead.`,
    );
  }

  const products = res.data.products
    .map((p) => normalizeShopifyProduct(finalOrigin, finalObj.hostname, p))
    .filter((p): p is ShopifyPublicProduct => Boolean(p))
    .slice(0, capped);

  if (products.length === 0) {
    throw new Error(`NO_SHOPIFY_CATALOG: No active products returned from ${domain}/products.json.`);
  }
  return { origin: finalOrigin, domain, products };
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
  const reqOrigin = `${normalized.protocol}//${normalized.host}`;

  // Detect Shopify product URL pattern: /products/<handle> or /collections/<col>/products/<handle>
  const shopifyHandleMatch = normalized.pathname.match(/\/products\/([^/?#]+?)(?:\.json)?\/?$/i);
  const shopifyHandle = shopifyHandleMatch?.[1] || "";

  const shopifyProductPromise = shopifyHandle
    ? safeFetchPublicJson<{ product?: RawShopifyProduct }>(
        `${reqOrigin}/products/${encodeURIComponent(shopifyHandle)}.json`,
        { timeoutMs: 6_000 },
      ).catch(() => null)
    : Promise.resolve(null);

  const [htmlOutcome, shopifySingleRes] = await Promise.all([
    safeFetchPublicHtml(normalized.toString()).catch((e: unknown) => e as Error),
    shopifyProductPromise,
  ]);

  const htmlFetch = htmlOutcome instanceof Error ? null : htmlOutcome;
  const finalUrl = htmlFetch?.finalUrl || shopifySingleRes?.finalUrl?.replace(/\.json$/i, "") || normalized.toString();
  const finalObj = new URL(finalUrl);
  const finalOrigin = `${finalObj.protocol}//${finalObj.host}`;
  const domain = finalObj.hostname.toLowerCase().replace(/^www\./, "");
  const inferredCurrency = inferCurrencyFromDomain(finalObj.hostname);

  let shopifyProd: ShopifyPublicProduct | null = shopifySingleRes?.data?.product
    ? normalizeShopifyProduct(finalOrigin, finalObj.hostname, shopifySingleRes.data.product)
    : null;

  const html = htmlFetch?.html || "";
  const status = htmlFetch?.status ?? 0;
  const titleTag = decodeEntities((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").slice(0, 180));

  // If HTML was blocked/errored AND Shopify JSON didn't save us, throw an actionable 422 error
  if (!shopifyProd) {
    if (htmlOutcome instanceof Error) {
      throw htmlOutcome;
    }
    if (isBotChallengeOrBlockPage(status, titleTag, html)) {
      throw new Error(
        `BLOCKED_BY_STORE: ${domain} blocks automated page scanners (HTTP ${status || 403} bot protection). Paste a direct product page or use Manual Product Entry in your workspace.`,
      );
    }
    if (status === 404 || status === 410) {
      throw new Error(
        `PAGE_NOT_FOUND: That URL returned HTTP ${status} on ${domain}. Check the link or paste the store homepage.`,
      );
    }
    if (status >= 500) {
      throw new Error(
        `UPSTREAM_ERROR: ${domain} returned server error HTTP ${status}. Please retry in a moment.`,
      );
    }
    if (html.trim().length < 80) {
      throw new Error(
        `EMPTY_PAGE: ${domain} returned an empty response. Check that the URL is publicly accessible.`,
      );
    }
  }

  const h1Tag = decodeEntities(
    (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "").replace(/<[^>]+>/g, " ").slice(0, 140),
  );
  const ogTitle = pickMeta(html, ["og:title", "twitter:title"]);
  const siteName = pickMeta(html, ["og:site_name", "application-name"]);
  const metaDesc = pickMeta(html, ["og:description", "description", "twitter:description"]);
  const ogImage = resolveAbs(
    finalUrl,
    pickMeta(html, ["og:image:secure_url", "og:image", "twitter:image", "twitter:image:src"]),
  );
  const metaPrice = pickMeta(html, ["product:price:amount", "og:price:amount", "twitter:data1"]);
  const metaCurrency = pickMeta(html, ["product:price:currency", "og:price:currency"]);

  const ld = extractJsonLdSignals(html);
  let platform = shopifyProd ? "Shopify" : detectPlatform(html);

  // If this is a Shopify store homepage (no single product handle) and missing price or multi-images, enrich from /products.json
  if (platform === "Shopify" && !shopifyProd && !shopifyHandle) {
    const catRes = await safeFetchPublicJson<{ products?: RawShopifyProduct[] }>(
      `${finalOrigin}/products.json?limit=4`,
      { timeoutMs: 4_500 },
    ).catch(() => null);
    const first = catRes?.data?.products?.find((p) => (p.images?.length || 0) > 0) || catRes?.data?.products?.[0];
    if (first) {
      shopifyProd = normalizeShopifyProduct(finalOrigin, finalObj.hostname, first, metaCurrency || ld.currency || inferredCurrency);
      platform = "Shopify";
    }
  }

  // If WooCommerce store and still missing product image or price, try WooCommerce public Store API
  let wooTitle = "";
  let wooPrice = "";
  let wooDesc = "";
  const wooImages: string[] = [];
  if (platform === "WooCommerce" && (!ld.price || (!ogImage && ld.images.length === 0))) {
    const wooRes = await safeFetchPublicJson<
      Array<{
        name?: string;
        short_description?: string;
        prices?: { price?: string; currency_minor_unit?: number; currency_code?: string };
        images?: Array<{ src?: string }>;
      }>
    >(`${finalOrigin}/wp-json/wc/store/v1/products?per_page=2`, { timeoutMs: 4_500 }).catch(() => null);
    const wp = Array.isArray(wooRes?.data) ? wooRes.data[0] : null;
    if (wp) {
      wooTitle = decodeEntities(String(wp.name || ""));
      wooDesc = stripTags(String(wp.short_description || "")).slice(0, 240);
      const rawP = Number.parseFloat(String(wp.prices?.price || "0"));
      const minor = Number(wp.prices?.currency_minor_unit ?? 2);
      if (Number.isFinite(rawP) && rawP > 0) {
        wooPrice = formatPriceNumber(rawP / 10 ** minor, wp.prices?.currency_code || inferredCurrency);
      }
      for (const im of wp.images || []) {
        if (im?.src) wooImages.push(im.src);
      }
    }
  }

  const brandName = (
    siteName ||
    shopifyProd?.vendor ||
    ld.brand ||
    domain.split(".")[0]?.replace(/[-_]+/g, " ") ||
    domain
  )
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .slice(0, 42);

  const isSingleProductUrl = Boolean(shopifyHandle) || /\/(product|products|item|dp|p|produto|produtos)\//i.test(finalObj.pathname);
  const title = (
    (isSingleProductUrl && shopifyProd?.title) ||
    (isSingleProductUrl && ld.name) ||
    ogTitle ||
    ld.name ||
    h1Tag ||
    titleTag ||
    shopifyProd?.title ||
    wooTitle ||
    brandName
  ).slice(0, 90);

  const description = (
    (isSingleProductUrl && shopifyProd?.description) ||
    (isSingleProductUrl && ld.description) ||
    metaDesc ||
    ld.description ||
    shopifyProd?.description ||
    wooDesc ||
    ""
  ).slice(0, 320);

  const currency = (metaCurrency || ld.currency || shopifyProd?.currency || inferredCurrency || "USD").toUpperCase();
  const cleanMetaPrice = /^[\d.,]+$/.test(metaPrice.replace(/\s+/g, "")) ? metaPrice : "";
  const formattedStructuredPrice = formatPriceNumber(cleanMetaPrice || ld.price, currency);
  const fallbackPrice =
    !shopifyProd?.priceLabel && !formattedStructuredPrice && !wooPrice
      ? extractFallbackPrice(html, currency)
      : { label: "", currency };

  const priceLabel = (
    (isSingleProductUrl && shopifyProd?.priceLabel) ||
    formattedStructuredPrice ||
    shopifyProd?.priceLabel ||
    wooPrice ||
    fallbackPrice.label ||
    ""
  ).trim();
  const finalCurrency = fallbackPrice.label ? fallbackPrice.currency : currency;

  const imgSet = new Set<string>();
  const addImg = (u: string) => {
    const abs = resolveAbs(finalUrl, u);
    if (abs && isLikelyProductImage(abs)) imgSet.add(abs);
  };
  if (isSingleProductUrl && shopifyProd) {
    for (const si of shopifyProd.images) addImg(si);
  }
  for (const li of ld.images) addImg(li);
  if (ogImage && isLikelyProductImage(ogImage)) imgSet.add(ogImage);
  if (shopifyProd) {
    for (const si of shopifyProd.images) addImg(si);
  }
  for (const wi of wooImages) addImg(wi);
  if (imgSet.size < 2 && html) {
    for (const fi of extractFallbackImages(html, finalUrl)) addImg(fi);
  }
  const images = Array.from(imgSet).slice(0, 6);
  const imageUrl = images[0] ?? "";

  const lowerHtml = html.toLowerCase();
  const hasSocialProof =
    /\b(verified|customers|trusted|guarantee|money[- ]back|reviews|case study|free shipping|rated|avaliac|garantia|frete gr[aá]tis)\b/i.test(
      lowerHtml,
    );
  const hasMetaPixel =
    lowerHtml.includes("fbq(") ||
    lowerHtml.includes("connect.facebook.net") ||
    lowerHtml.includes("facebook-pixel") ||
    lowerHtml.includes("meta-pixel");
  const hasCta =
    /<(?:a|button)[^>]*>[\s\S]{0,80}?\b(?:buy|shop|add to cart|add to bag|start|try|get started|book|claim|order|comprar|adicionar)\b/i.test(
      html,
    ) || Boolean(shopifyProd);
  const hasStructured = ld.hasProductSchema || Boolean(shopifyProd) || Boolean(wooPrice);

  const pillars: ScanPillar[] = [
    {
      id: "hero-media",
      label: "High-res product / OG image",
      score: images.length >= 2 ? 20 : imageUrl ? 17 : 4,
      maxScore: 20,
      status: imageUrl ? "pass" : "gap",
      detail: imageUrl
        ? `${images.length} public media asset(s) extracted for motion frames.`
        : "No public product photo detected; add an image URL or upload in Workspace.",
    },
    {
      id: "hook-clarity",
      label: "Scroll-stop headline (H1 / OG)",
      score: title.length >= 8 && title.length <= 78 ? 20 : title.length >= 4 ? 14 : 4,
      maxScore: 20,
      status: title.length >= 8 && title.length <= 78 ? "pass" : "warn",
      detail: title ? `Detected: "${title.slice(0, 64)}"` : "Missing crisp H1 headline.",
    },
    {
      id: "price-offer",
      label: "Visible price / offer anchor",
      score: priceLabel ? 20 : 6,
      maxScore: 20,
      status: priceLabel ? "pass" : "warn",
      detail: priceLabel
        ? shopifyProd?.compareAtLabel
          ? `Found offer anchor: ${priceLabel} (was ${shopifyProd.compareAtLabel}).`
          : `Found offer anchor: ${priceLabel}.`
        : "No explicit price tag parsed; add a sharp offer anchor in Scene 2.",
    },
    {
      id: "structured-data",
      label: "Product / Offer JSON-LD schema",
      score: hasStructured ? 15 : 4,
      maxScore: 15,
      status: hasStructured ? "pass" : "gap",
      detail: shopifyProd
        ? "Verified live Shopify product JSON feed synced automatically."
        : ld.hasProductSchema
          ? "Structured schema enables automatic SKU sync."
          : "Add Product/SoftwareApplication JSON-LD for automatic catalog feeds.",
    },
    {
      id: "proof-cta",
      label: "Trust signals & clear CTA",
      score: (hasSocialProof ? 8 : 2) + (hasCta ? 7 : 2),
      maxScore: 15,
      status: hasSocialProof && hasCta ? "pass" : "warn",
      detail: hasSocialProof && hasCta
        ? "Direct CTA & trust keywords present."
        : "Pair a clear guarantee/proof block with a single CTA.",
    },
    {
      id: "pixel",
      label: "Meta Pixel / conversion tracking",
      score: hasMetaPixel ? 10 : 4,
      maxScore: 10,
      status: hasMetaPixel ? "pass" : "warn",
      detail: hasMetaPixel
        ? "Meta Pixel script detected on page."
        : "No Meta Pixel detected (recommended before scaling paid spend).",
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
  const offerBadge = shopifyProd?.compareAtLabel && priceLabel
    ? `SALE · ${priceLabel} (WAS ${shopifyProd.compareAtLabel})`
    : priceLabel
      ? `OFFER · ${priceLabel}`
      : `${platform.toUpperCase()} STORE`;

  const samplePayload: MotionAdPayload = {
    brandName,
    domain,
    productTitle: title.slice(0, 56),
    hookHeadline: leadHook?.headline || `Meet ${brandName}.`,
    subheadline:
      leadHook?.subheadline ||
      (description || `Built on ${platform}. See full details on ${domain}.`).slice(0, 120),
    offerBadge,
    priceLabel: priceLabel || domain,
    proofQuote: description
      ? description.slice(0, 110)
      : `Live scanned from ${domain} — ready for 9:16, 4:5 & 1:1 cloud render.`,
    proofMetricLabel: "AD READINESS SCORE",
    proofMetricValue: `${readinessScore}/100`,
    bullets: [
      imageUrl
        ? `${images.length} real product photo${images.length > 1 ? "s" : ""} framed at 1080p 30fps`
        : "Kinetic typography built with HyperFrames + GSAP",
      priceLabel
        ? `Clear price anchor (${priceLabel}) in beat 2`
        : `5 Llama 3.3 angles ready for split-testing`,
      "Uploads to Meta Ads strictly as PAUSED draft",
    ],
    ctaText: leadHook?.cta || "Shop Now",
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
    currency: finalCurrency,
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
