import type { Metadata } from "next";
import { Suspense } from "react";
import AdEngineWorkspace from "@/components/ad-engine/AdEngineWorkspace";

export const metadata: Metadata = {
  title: "Motion Ad Engine",
  description:
    "NOVA Motion Ad Engine workspace — Shopify catalog sync, Meta Ads fatigue radar, HyperFrames + GSAP live editor, cloud MP4 renders, and PAUSED draft uploads.",
};

export default function AdEngineDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center bg-[#050505] font-mono text-xs uppercase tracking-widest text-[#D7FF00]">
          Loading Motion Ad Engine…
        </div>
      }
    >
      <AdEngineWorkspace />
    </Suspense>
  );
}
