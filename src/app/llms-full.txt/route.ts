import { NextResponse } from "next/server";
import { AD_ENGINE_PLANS, LEGACY_STUDIO_PLANS } from "@/lib/ad-engine/plans";
import { SEO_ARTICLES } from "@/lib/ad-engine/seo-content";
import { MOTION_TEMPLATES, RATIO_DIMENSIONS } from "@/lib/ad-engine/templates";

export const runtime = "nodejs";

export async function GET() {
  const base = "https://www.novvideos.online";

  const blocks: string[] = [
    "# NOVA — Full Technical & Product Reference (llms-full.txt)",
    "",
    `Canonical URL: ${base}`,
    "Category: Autonomous Motion-Graphics Ad Engine (HyperFrames + GSAP) for Shopify, SaaS & Meta Ads",
    "Architecture: Next.js 16 + Cloudflare D1 + Cloudflare R2 + Cloudflare Workers AI (Meta Llama 3.3 70B) + GitHub Actions Playwright Chromium & FFmpeg Cloud Renderer",
    "",
    "## 1. What NOVA Solves",
    "Performance marketers and DTC brands need weekly creative velocity to prevent Meta Ads fatigue, without suffering distorted AI-generated product labels or high freelance After Effects retainers.",
    "NOVA pairs real product photography, verified prices, and Meta Llama 3.3 direct-response hooks with deterministic 1080p 30fps HTML/CSS/GSAP HyperFrames motion templates rendered entirely in the cloud.",
    "",
    "## 2. Deterministic Meta Ads Creative Fatigue Rubric (0–100)",
    "- **Frequency saturation (up to 36 pts):** >= 4.2x (+36), >= 3.2x (+26), >= 2.5x (+14).",
    "- **CTR decay vs baseline (up to 30 pts):** <= -30% (+30), <= -18% (+20), absolute CTR < 0.75% (+18), < 1.1% (+8).",
    "- **ROAS decay vs baseline (up to 26 pts):** <= -28% (+26), <= -15% (+16), spend >= $200 & ROAS < 1.4x (+16).",
    "- **Spend weight (up to 8 pts):** >= $1,000 (+8), >= $300 (+4).",
    "- **Bands:** 0–27 Healthy, 28–47 Watch, 48–69 Fatigued, 70–100 Critical.",
    "",
    "## 3. Supported Aspect Ratios (Deterministic `window.__hfSeek(t)` @ 30fps)",
    ...Object.entries(RATIO_DIMENSIONS).map(
      ([ratio, dim]) => `- \`${ratio}\` — ${dim.width}x${dim.height}px (${dim.label}): ${dim.placement}`,
    ),
    "",
    "## 4. All 8 Built-in Motion Templates",
    ...MOTION_TEMPLATES.flatMap((t) => [
      `### ${t.name} (\`${t.id}\`)`,
      `- Funnel Stage: ${t.funnelStage} | Tag: ${t.tag} | Duration: ${t.durationSec}s | Accent: ${t.accent}`,
      `- Summary: ${t.summary}`,
      `- Beats: ${t.beats.map((b) => `${b.label} (${b.start}s–${b.end}s: ${b.role})`).join(" → ")}`,
      "",
    ]),
    "## 5. Pricing Plans (USD)",
    ...AD_ENGINE_PLANS.flatMap((p) => [
      `### NOVA Motion Ad Engine — ${p.name}: $${p.monthlyUsd}/mo ($${p.annualMonthlyUsd}/mo annual)`,
      `${p.tagline}`,
      ...p.features.map((f) => `- ${f}`),
      "",
    ]),
    "### Legacy Creator Studio Plans (still supported)",
    ...LEGACY_STUDIO_PLANS.map(
      (lp) => `- ${lp.name}: $${lp.monthlyUsd}/mo ($${lp.annualMonthlyUsd}/mo annual) — ${lp.credits} (${lp.note})`,
    ),
    "",
    "## 6. Security & Meta Spend Safety",
    "- Meta Marketing API upload endpoint (`POST /api/ad-engine/meta/upload-draft`) rejects non-PAUSED status fields and hard-codes `status: \"PAUSED\"` on every Graph API call.",
    "- Shopify & Meta OAuth tokens are encrypted at rest with AES-256-GCM before storage in Cloudflare D1.",
    "- Shopify GDPR mandatory webhooks (`customers/data_request`, `customers/redact`, `shop/redact`) verify `X-Shopify-Hmac-SHA256` with constant-time comparison.",
    "- Render callbacks verify `X-Nova-Render-Signature` (HMAC-SHA256).",
    "",
    "## 7. Complete Knowledge Base Articles",
    ...SEO_ARTICLES.flatMap((a) => [
      `### ${a.title} (${base}/${a.section}/${a.slug})`,
      `**Direct Answer:** ${a.directAnswer}`,
      ...a.highlights.map((h) => `- ${h}`),
      ...a.sections.map((s) => `**${s.heading}:** ${s.body}`),
      ...a.faqs.map((f) => `Q: ${f.q}\nA: ${f.a}`),
      "",
    ]),
  ];

  return new NextResponse(blocks.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
