import { NextResponse } from "next/server";
import { buildNovaProspectEmail } from "@/lib/ad-engine/prospector-email";

export const runtime = "nodejs";

/** Public read-only preview of NOVA's approved 12-section outbound email layout (noindex). */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const rawDomain = (sp.get("domain") || "novaemail.online")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.\-]/g, "")
    .slice(0, 80);
  const domain = rawDomain || "novaemail.online";
  const stepRaw = Number.parseInt(sp.get("step") || "0", 10);
  const step = Number.isFinite(stepRaw) ? Math.max(0, Math.min(3, stepRaw)) : 0;
  const company = (sp.get("company") || "Sample DTC Brand").trim().slice(0, 60);
  const scoreRaw = Number.parseInt(sp.get("score") || "74", 10);
  const score = Number.isFinite(scoreRaw) ? Math.max(0, Math.min(100, scoreRaw)) : 74;
  const grade = score >= 90 ? "A+" : score >= 82 ? "A" : score >= 74 ? "B+" : score >= 65 ? "B" : "C";

  const rendered = buildNovaProspectEmail({
    prospect: {
      domain,
      company,
      email: `hello@${domain}`,
      platform: "Shopify",
      score,
      grade,
      priceLabel: "$49",
      imageCount: 4,
      hasPixel: true,
      gaps: ["Visible price / offer anchor", "Product / Offer JSON-LD schema"],
    },
    step,
    senderName: "The NOVA team",
    postalAddress: "",
    unsubscribeUrl: "https://www.novvideos.online/api/ad-engine/unsubscribe?token=preview",
  });

  return new NextResponse(rendered.html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
