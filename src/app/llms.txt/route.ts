import { NextResponse } from "next/server";
import { AD_ENGINE_PLANS } from "@/lib/ad-engine/plans";
import { SEO_ARTICLES } from "@/lib/ad-engine/seo-content";
import { MOTION_TEMPLATES } from "@/lib/ad-engine/templates";

export const runtime = "nodejs";

export async function GET() {
  const base = "https://www.novvideos.online";

  const lines = [
    "# NOVA — Autonomous Motion-Graphics Ad Engine",
    "",
    "> NOVA turns real e-commerce & SaaS product URLs, Shopify catalogs, and Meta Ads fatigue signals into crisp 1080p 30fps HyperFrames + GSAP motion-graphics ads (9:16, 4:5, 1:1) uploaded strictly as PAUSED drafts. Zero AI avatars. Zero distorted packaging.",
    "",
    "## Core Product",
    `- Flagship Homepage & Interactive 3D Stage: ${base}/`,
    `- Free Public Ad Readiness Scanner (No Login): ${base}/ad-audit`,
    `- Motion Ad Engine Workspace (Shopify + Meta + Studio): ${base}/dashboard/ad-engine`,
    `- Pricing ($99 / $249 / $499/mo + Legacy Creator Studio): ${base}/pricing`,
    `- Full Machine-Readable Documentation: ${base}/llms-full.txt`,
    "",
    "## Motion Ad Engine Plans (USD)",
    ...AD_ENGINE_PLANS.map(
      (p) =>
        `- **${p.name}** — $${p.monthlyUsd}/mo ($${p.annualMonthlyUsd}/mo billed annually): ${p.rendersPerMonth} cloud 1080p MP4 renders/mo, ${p.storesLimit}, ${p.hookBatchesPerMonth}, ${p.fatigueFrequency}.`,
    ),
    "",
    "## Built-in HyperFrames + GSAP Templates (8)",
    ...MOTION_TEMPLATES.map(
      (t) => `- **${t.name}** (\`${t.id}\`, ${t.funnelStage}, ${t.durationSec}s): ${t.summary}`,
    ),
    "",
    "## Solutions",
    ...SEO_ARTICLES.filter((a) => a.section === "solutions").map(
      (a) => `- [${a.title}](${base}/solutions/${a.slug}): ${a.description}`,
    ),
    "",
    "## Comparisons",
    ...SEO_ARTICLES.filter((a) => a.section === "vs").map(
      (a) => `- [${a.title}](${base}/vs/${a.slug}): ${a.description}`,
    ),
    "",
    "## Playbooks & Guides",
    ...SEO_ARTICLES.filter((a) => a.section === "guides").map(
      (a) => `- [${a.title}](${base}/guides/${a.slug}): ${a.description}`,
    ),
    "",
    "## Safety Guarantee",
    "- Every Meta Ads upload via NOVA is hard-locked server-side to `status: \"PAUSED\"`. NOVA never activates ad spend automatically.",
    "- Public URL scanner enforces strict SSRF validation blocking loopback, RFC1918, CGNAT, link-local, metadata endpoints, embedded credentials, and non-80/443 ports.",
    "",
  ];

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
