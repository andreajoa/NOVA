import type { Metadata } from "next";
import { Suspense } from "react";
import AdAuditClient from "@/components/ad-engine/AdAuditClient";

export const metadata: Metadata = {
  title: "Free Motion Ad Readiness Scanner",
  description:
    "Audit any public Shopify store or product URL in seconds. Check real image assets, price anchors, JSON-LD schema, Meta Pixel, get 5 Meta Llama 3.3 hooks and download a playable GSAP ad.",
  alternates: { canonical: "https://www.novvideos.online/ad-audit" },
};

export default function AdAuditPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center bg-[#050505] font-mono text-xs uppercase tracking-widest text-[#D7FF00]">
          Loading scanner…
        </div>
      }
    >
      <AdAuditClient />
    </Suspense>
  );
}
