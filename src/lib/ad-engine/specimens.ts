import type { MotionAdPayload } from "./types";

/** Client-safe verified first-party brand specimens (no Node builtins, zero invented metrics). */
export const CLIENT_SPECIMENS: Record<"novaemail.online" | "citeshelf.online", MotionAdPayload> = {
  "novaemail.online": {
    brandName: "NovaMail",
    domain: "novaemail.online",
    productTitle: "Email Marketing, CRM & API",
    hookHeadline: "Unlimited Contacts. Zero Contact Tax.",
    subheadline:
      "Email marketing, visual automations and a Resend-compatible API from your own verified domain.",
    offerBadge: "FROM $12 / MO",
    priceLabel: "$12/mo · 10k emails",
    proofQuote:
      "Verified live platform: 2048-bit DKIM, SPF & DMARC plus unlimited subscribers on every tier.",
    proofMetricLabel: "LIVE SPECIMEN",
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
    subheadline:
      "Publish llms-full.txt, clean .md product mirrors and AI shopping feeds directly from Cloudflare edge.",
    offerBadge: "FREE 8-PILLAR SCAN",
    priceLabel: "From $49/mo",
    proofQuote:
      "Checks 16 AI crawlers, llms.txt, llms-full.txt, JSON-LD & Speakable DOM signals live.",
    proofMetricLabel: "AI CRAWLERS",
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
