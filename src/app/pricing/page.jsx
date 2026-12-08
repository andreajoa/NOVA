"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ChevronDown, ShieldCheck } from "lucide-react";
import { AD_ENGINE_PLANS, LEGACY_STUDIO_PLANS } from "@/lib/ad-engine/plans";

const LEGACY_BUSINESS = {
  id: "business",
  name: "Creator Business",
  monthlyUsd: 89,
  annualMonthlyUsd: 62,
  credits: "3,000 shared credits/mo",
  note: "Legacy multi-seat generative studio workspace",
};

const MATRIX_ROWS = [
  { label: "Cloud 1080p 30fps MP4 renders / mo", starter: "40", growth: "200", scale: "750" },
  { label: "Standalone HyperFrames + GSAP HTML export", starter: "Unlimited", growth: "Unlimited", scale: "Unlimited" },
  { label: "All 8 agency motion templates", starter: "Included", growth: "Included", scale: "Included" },
  { label: "Aspect ratios (9:16, 4:5, 1:1)", starter: "All 3", growth: "All 3", scale: "All 3" },
  { label: "Connected stores / ad accounts", starter: "1", growth: "5", scale: "Unlimited" },
  { label: "Meta Llama 3.3 hook packs / mo", starter: "50", growth: "250", scale: "Unlimited" },
  { label: "Shopify catalog sync (photos & prices)", starter: "URL scan", growth: "1-click sync", scale: "1-click sync" },
  { label: "Meta Ads Fatigue Radar", starter: "CSV import", growth: "CSV + alerts (API beta)", scale: "CSV + alerts (API beta)" },
  { label: "Meta draft push (hard-locked PAUSED)", starter: "MP4 export", growth: "MP4 now · OAuth in review", scale: "MP4 now · OAuth in review" },
  { label: "White-label / zero watermark", starter: "Yes", growth: "Yes", scale: "Yes" },
];

const PRICING_FAQS = [
  {
    q: "Does NOVA charge GPU credits per motion ad render?",
    a: "No. HyperFrames + GSAP motion ads are rendered deterministically with headless Chromium + FFmpeg on cloud CPU runners, so plans include high monthly 1080p MP4 quotas with predictable flat pricing.",
  },
  {
    q: "Can existing NOVA subscribers keep their legacy credit plan?",
    a: "Yes. All legacy Creator Basic ($7), Plus ($49), Ultra ($129), and Business ($89) subscriptions and Stripe price IDs remain active and selectable below.",
  },
  {
    q: "Will NOVA ever publish a live Meta Ad with active spend?",
    a: "Never. Every Meta Marketing API upload hard-codes status: PAUSED server-side. Your team always reviews and turns on ads manually inside Meta Ads Manager.",
  },
  {
    q: "Can I try the scanner before subscribing?",
    a: "Yes — visit /ad-audit to scan any public store URL for free, preview all 8 templates live, and download a standalone HyperFrames + GSAP HTML composition without a credit card.",
  },
];

export default function PricingPage() {
  const [annual, setAnnual] = useState(true);
  const [showLegacy, setShowLegacy] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);

  const allLegacy = [...LEGACY_STUDIO_PLANS, LEGACY_BUSINESS];

  return (
    <main className="min-h-screen bg-[#050505] px-5 pb-24 pt-12 text-[#F5F5F0] md:px-8">
      <div className="mx-auto max-w-[1440px]">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-[28px] border border-[#D7FF00]/30 bg-[#0A0C09] p-7 md:p-11">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#D7FF00]/12 blur-3xl"
          />
          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#D7FF00]/35 bg-[#D7FF00]/10 px-3 py-1 font-mono text-[10px] font-black uppercase tracking-[0.18em] text-[#D7FF00]">
                NOVA 2.0 · MOTION AD ENGINE PRICING
              </span>
              <h1 className="mt-4 font-display text-3xl font-extrabold leading-[1.0] tracking-[-0.03em] sm:text-5xl">
                Predictable flat pricing for high-velocity motion ads.
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#F5F5F0]/65 sm:text-base">
                Save <span className="font-bold text-[#D7FF00]">2 months free</span> on annual
                billing. Every tier includes real product media framing, unlimited standalone GSAP
                HTML exports, and server-enforced{" "}
                <span className="font-mono text-xs text-[#10B981]">PAUSED</span> Meta draft safety.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/ad-audit"
                className="rounded-xl border border-white/15 bg-white/[0.04] px-5 py-3.5 text-xs font-black uppercase tracking-[0.14em] text-[#F5F5F0] no-underline transition hover:border-[#D7FF00] hover:text-[#D7FF00]"
              >
                Free URL Audit
              </Link>
              <Link
                href="#plans"
                className="rounded-xl bg-[#D7FF00] px-6 py-3.5 text-xs font-black uppercase tracking-[0.14em] text-[#050505] no-underline transition hover:bg-[#c7ef00]"
              >
                Compare Plans ↓
              </Link>
            </div>
          </div>
        </section>

        {/* Flagship Plans */}
        <section id="plans" className="pt-14">
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-3 rounded-full border border-white/12 bg-[#0A0B0A] px-4 py-2 text-xs">
              <span className={annual ? "text-[#F5F5F0]/45" : "font-bold text-[#F5F5F0]"}>
                Monthly
              </span>
              <button
                type="button"
                onClick={() => setAnnual((v) => !v)}
                aria-label="Toggle annual billing"
                className={`relative h-6 w-11 cursor-pointer rounded-full transition ${annual ? "bg-[#D7FF00]" : "bg-white/20"}`}
              >
                <span
                  className={`absolute top-1 h-4 w-4 rounded-full transition ${annual ? "left-6 bg-[#050505]" : "left-1 bg-white"}`}
                />
              </button>
              <span className={annual ? "font-bold text-[#F5F5F0]" : "text-[#F5F5F0]/45"}>
                Annual
              </span>
              <span className="rounded-full bg-[#D7FF00]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#D7FF00]">
                2 MONTHS FREE
              </span>
            </div>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {AD_ENGINE_PLANS.map((plan) => {
              const displayPrice = annual ? plan.annualMonthlyUsd : plan.monthlyUsd;
              return (
                <article
                  key={plan.id}
                  className={[
                    "relative flex flex-col justify-between rounded-3xl border p-7 transition",
                    plan.highlight
                      ? "border-[#D7FF00] bg-[#0D100B] shadow-[0_0_70px_rgba(215,255,0,0.16)]"
                      : "border-white/10 bg-[#0A0B0A]",
                  ].join(" ")}
                >
                  {plan.badge && (
                    <span
                      className={[
                        "absolute right-6 top-6 rounded-full px-3 py-1 font-mono text-[10px] font-black uppercase tracking-[0.14em]",
                        plan.highlight
                          ? "bg-[#D7FF00] text-[#050505]"
                          : "border border-white/15 bg-white/[0.06] text-[#F5F5F0]/80",
                      ].join(" ")}
                    >
                      {plan.badge}
                    </span>
                  )}

                  <div>
                    <h2 className="font-mono text-xs font-black uppercase tracking-[0.22em] text-[#D7FF00]">
                      {plan.name}
                    </h2>
                    <p className="mt-2.5 min-h-[42px] text-sm text-[#F5F5F0]/60">{plan.tagline}</p>

                    <div className="mt-6 flex items-baseline gap-2">
                      <span className="font-display text-5xl font-extrabold tracking-tight text-[#F5F5F0]">
                        ${displayPrice}
                      </span>
                      <span className="font-mono text-xs text-[#F5F5F0]/45">/mo</span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#F5F5F0]/45">
                      {annual
                        ? `$${plan.annualTotalUsd.toLocaleString("en-US")} billed annually`
                        : "Billed monthly · cancel anytime"}
                    </p>

                    <div className="mt-6 grid grid-cols-2 gap-2.5 rounded-2xl border border-white/8 bg-[#050505] p-3.5 font-mono text-[10px]">
                      <div>
                        <span className="block text-[#F5F5F0]/40">CLOUD MP4</span>
                        <span className="font-bold text-[#F5F5F0]">{plan.rendersPerMonth}/mo</span>
                      </div>
                      <div>
                        <span className="block text-[#F5F5F0]/40">STORES</span>
                        <span className="font-bold text-[#F5F5F0]">{plan.storesLimit}</span>
                      </div>
                      <div className="col-span-2 border-t border-white/8 pt-2">
                        <span className="block text-[#F5F5F0]/40">FATIGUE RADAR</span>
                        <span className="font-bold text-[#10B981]">{plan.fatigueFrequency}</span>
                      </div>
                    </div>

                    <ul className="mt-6 space-y-3 text-sm text-[#F5F5F0]/80">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#D7FF00]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={`/checkout/plan?plan=${plan.id}&billing=${annual ? "annual" : "monthly"}`}
                    className={[
                      "mt-8 inline-flex h-12 w-full items-center justify-center rounded-xl text-xs font-black uppercase tracking-[0.14em] no-underline transition",
                      plan.highlight
                        ? "bg-[#D7FF00] text-[#050505] hover:bg-[#c7ef00]"
                        : "border border-white/15 bg-white/[0.06] text-[#F5F5F0] hover:border-[#D7FF00] hover:text-[#D7FF00]",
                    ].join(" ")}
                  >
                    Choose {plan.name} →
                  </Link>
                </article>
              );
            })}
          </div>

          <div className="mt-6 flex items-center justify-center gap-2 font-mono text-[11px] text-[#F5F5F0]/50">
            <ShieldCheck className="h-4 w-4 text-[#10B981]" />
            <span>Stripe secure checkout · Cancel anytime · Zero automatic ad spend</span>
          </div>
        </section>

        {/* Feature Comparison Matrix */}
        <section className="mt-16 overflow-x-auto rounded-3xl border border-white/10 bg-[#0A0B0A]">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.02] font-mono text-[11px] uppercase tracking-[0.16em]">
                <th className="px-6 py-4 text-[#F5F5F0]/55">Capability</th>
                <th className="px-6 py-4 text-[#F5F5F0]">Starter ($99)</th>
                <th className="px-6 py-4 text-[#D7FF00]">Growth ($249)</th>
                <th className="px-6 py-4 text-[#F5F5F0]">Scale ($499)</th>
              </tr>
            </thead>
            <tbody>
              {MATRIX_ROWS.map((row) => (
                <tr key={row.label} className="border-b border-white/8 last:border-b-0">
                  <td className="px-6 py-3.5 text-[#F5F5F0]/80">{row.label}</td>
                  <td className="px-6 py-3.5 font-mono text-xs text-[#F5F5F0]/65">{row.starter}</td>
                  <td className="px-6 py-3.5 font-mono text-xs font-bold text-[#D7FF00]">
                    {row.growth}
                  </td>
                  <td className="px-6 py-3.5 font-mono text-xs text-[#F5F5F0]/80">{row.scale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Legacy Creator Studio Collapsible Section */}
        <section className="mt-12 rounded-3xl border border-white/10 bg-[#0A0B0A] p-6">
          <button
            type="button"
            onClick={() => setShowLegacy((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between gap-4 text-left"
          >
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#F5F5F0]/45">
                LEGACY COMPATIBILITY
              </span>
              <h2 className="mt-1 font-display text-xl font-extrabold text-[#F5F5F0]">
                NOVA Creator Studio Credit Plans ($7 / $49 / $129 / $89)
              </h2>
              <p className="mt-1 text-xs text-[#F5F5F0]/50">
                All existing generative video &amp; image credit plans remain available for legacy
                studio workflows.
              </p>
            </div>
            <ChevronDown
              className={`h-5 w-5 shrink-0 text-[#D7FF00] transition-transform ${showLegacy ? "rotate-180" : ""}`}
            />
          </button>

          {showLegacy && (
            <div className="mt-6 grid gap-4 border-t border-white/10 pt-6 sm:grid-cols-2 lg:grid-cols-4">
              {allLegacy.map((lp) => (
                <div
                  key={lp.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#050505] p-5"
                >
                  <div>
                    <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#F5F5F0]/75">
                      {lp.name}
                    </div>
                    <div className="mt-2 font-display text-3xl font-extrabold text-[#F5F5F0]">
                      ${annual ? lp.annualMonthlyUsd : lp.monthlyUsd}
                      <span className="ml-1 font-mono text-xs font-normal text-[#F5F5F0]/45">
                        /mo
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#D7FF00]">{lp.credits}</p>
                    <p className="mt-2 text-xs text-[#F5F5F0]/50">{lp.note}</p>
                  </div>
                  <Link
                    href={`/checkout/plan?plan=${lp.id}&billing=${annual ? "annual" : "monthly"}`}
                    className="mt-5 inline-flex h-10 items-center justify-center rounded-xl border border-white/15 text-[11px] font-black uppercase tracking-wider text-[#F5F5F0] no-underline hover:border-[#D7FF00] hover:text-[#D7FF00]"
                  >
                    Get {lp.name.replace("Creator ", "")}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* FAQs */}
        <section className="mx-auto mt-16 max-w-[960px]">
          <h2 className="text-center font-display text-3xl font-extrabold tracking-tight">
            Pricing FAQ
          </h2>
          <div className="mt-8 space-y-3">
            {PRICING_FAQS.map((item, idx) => (
              <div key={item.q} className="rounded-2xl border border-white/10 bg-[#0A0B0A]">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-4 text-left"
                >
                  <span className="text-sm font-bold text-[#F5F5F0]">{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#D7FF00] transition-transform ${openFaq === idx ? "rotate-180" : ""}`}
                  />
                </button>
                {openFaq === idx && (
                  <p className="border-t border-white/8 px-6 py-4 text-sm leading-relaxed text-[#F5F5F0]/65">
                    {item.a}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
