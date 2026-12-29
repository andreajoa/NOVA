import { NextResponse } from "next/server";
import { z } from "zod";
import { buildDeterministicHooks } from "@/lib/ad-engine/ai";
import { REAL_SPECIMEN_PAYLOADS, scanStoreForMotionAds } from "@/lib/ad-engine/scanner";
import type { StoreAdScanResult } from "@/lib/ad-engine/types";

export const runtime = "nodejs";
export const maxDuration = 25;

const WINDOW_MS = 60_000;
const MAX_REQ_PER_WINDOW = 15;
const rateBucket = new Map<string, number[]>();

const scanBodySchema = z.object({
  language: z.enum(["pt","en"]).optional(),
  url: z.string().trim().max(2048).optional(),
  preset: z.enum(["novaemail.online", "citeshelf.online"]).optional(),
});

function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (rateBucket.size > 500) {
    for (const [k, stamps] of rateBucket.entries()) {
      const fresh = stamps.filter((t) => now - t < WINDOW_MS);
      if (fresh.length === 0) rateBucket.delete(k);
      else rateBucket.set(k, fresh);
    }
  }
  const existing = (rateBucket.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (existing.length >= MAX_REQ_PER_WINDOW) {
    const oldest = existing[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSec };
  }
  existing.push(now);
  rateBucket.set(ip, existing);
  return { allowed: true, retryAfterSec: 0 };
}

function buildPresetResult(domain: "novaemail.online" | "citeshelf.online"): StoreAdScanResult {
  const payload = REAL_SPECIMEN_PAYLOADS[domain];
  const hooks = buildDeterministicHooks({
    brandName: payload.brandName,
    productTitle: payload.productTitle,
    description: payload.subheadline,
    priceLabel: payload.priceLabel,
    domain: payload.domain,
  });
  const isNovaMail = domain === "novaemail.online";
  return {
    url: `https://${domain}`,
    domain,
    brandName: payload.brandName,
    title: payload.productTitle,
    description: payload.subheadline,
    priceLabel: payload.priceLabel,
    currency: "USD",
    imageUrl: payload.imageUrl,
    images: payload.imageUrl ? [payload.imageUrl] : [],
    platform: isNovaMail ? "Next.js + Cloudflare" : "Cloudflare Workers",
    readinessScore: isNovaMail ? 92 : 88,
    grade: isNovaMail ? "A+" : "A",
    pillars: [
      {
        id: "hero-media",
        label: "High-res product / OG image",
        score: isNovaMail ? 20 : 14,
        maxScore: 20,
        status: isNovaMail ? "pass" : "warn",
        detail: isNovaMail
          ? "Verified live OG preview card available for motion framing."
          : "Kinetic vector-first specimen ready; upload a product screenshot for photo frames.",
      },
      {
        id: "hook-clarity",
        label: "Scroll-stop headline (H1 / OG)",
        score: 20,
        maxScore: 20,
        status: "pass",
        detail: `Clear headline: "${payload.hookHeadline}"`,
      },
      {
        id: "price-offer",
        label: "Visible price / offer anchor",
        score: 20,
        maxScore: 20,
        status: "pass",
        detail: `Verified public entry pricing: ${payload.priceLabel}.`,
      },
      {
        id: "structured-data",
        label: "Product / Offer JSON-LD schema",
        score: 15,
        maxScore: 15,
        status: "pass",
        detail: "SoftwareApplication & Offer JSON-LD schema published.",
      },
      {
        id: "proof-cta",
        label: "Trust signals & clear CTA",
        score: 13,
        maxScore: 15,
        status: "pass",
        detail: "First-party proof claims paired with direct CTA.",
      },
      {
        id: "pixel",
        label: "Meta Pixel / conversion tracking",
        score: isNovaMail ? 4 : 6,
        maxScore: 10,
        status: "warn",
        detail: "Install Meta Pixel & Conversions API before activating spend.",
      },
    ],
    hooks,
    hookProvider: "deterministic",
    samplePayload: payload,
    scannedAt: new Date().toISOString(),
    isPreset: true,
  };
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Rate limit reached. Wait a moment before scanning another URL." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = scanBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid scan parameters." },
      { status: 400 },
    );
  }

  const { url, preset } = parsed.data;

  if (preset && !url) {
    return NextResponse.json(buildPresetResult(preset));
  }

  if (!url) {
    return NextResponse.json(
      { error: "Provide a public store or product URL to audit." },
      { status: 400 },
    );
  }

  try {
    const result = await scanStoreForMotionAds(url,parsed.data.language);
    return NextResponse.json(result);
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : "Could not scan the provided URL.";
    const isSecurityOrSyntax =
      /private, local|loopback ip|internal ip|invalid url|valid public|only http|standard ports|credentials|too many redirects/i.test(
        rawMsg,
      );
    const codeMatch = rawMsg.match(/^([A-Z_]+):\s*/);
    const code = codeMatch?.[1] || (isSecurityOrSyntax ? "INVALID_URL" : "SCAN_FAILED");
    const cleanMsg = rawMsg.replace(/^[A-Z_]+:\s*/, "");
    if (preset && !isSecurityOrSyntax) {
      return NextResponse.json(buildPresetResult(preset));
    }
    // Always return 400 or 422 JSON (never 502) so edge proxies preserve our readable error body.
    return NextResponse.json(
      { error: cleanMsg, code },
      { status: isSecurityOrSyntax ? 400 : 422 },
    );
  }
}
