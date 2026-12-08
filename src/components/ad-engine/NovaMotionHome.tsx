"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Cpu,
  Layers,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { AD_ENGINE_PLANS, LEGACY_STUDIO_PLANS } from "@/lib/ad-engine/plans";
import { CLIENT_SPECIMENS } from "@/lib/ad-engine/specimens";
import { MOTION_TEMPLATES } from "@/lib/ad-engine/templates";
import type {
  AspectRatio,
  GeneratedHook,
  MotionAdPayload,
  MotionTemplateSpec,
  StoreAdScanResult,
} from "@/lib/ad-engine/types";
import AdPipeline3D from "./AdPipeline3D";
import Canvas3DGrid from "./Canvas3DGrid";
import FatigueCalculator from "./FatigueCalculator";
import HyperFramesAdStage from "./HyperFramesAdStage";

const COMPARISON_ROWS = [
  {
    criterion: "Product packaging & logo fidelity",
    nova: "100% real studio photos & screenshots",
    aiVideo: "Frequent text, label & shape warping",
    agency: "100% real assets",
  },
  {
    criterion: "On-screen offer typography",
    nova: "Crisp vector HTML / CSS + GSAP 3.12",
    aiVideo: "Blurry, misspelled raster text",
    agency: "Crisp After Effects vector",
  },
  {
    criterion: "Multi-ratio outputs (9:16, 4:5, 1:1)",
    nova: "Instant from one brief — exact pixel layout",
    aiVideo: "Must re-generate & crop per aspect",
    agency: "Billed extra per resize",
  },
  {
    criterion: "Turnaround per 5 fresh ad hooks",
    nova: "Under 60 seconds in cloud browser",
    aiVideo: "10–30 min of prompt retries",
    agency: "3–7 business days",
  },
  {
    criterion: "Meta Ads spend safety",
    nova: "Hard-locked status: PAUSED server-side",
    aiVideo: "No Meta Ads integration",
    agency: "Manual file handoff",
  },
  {
    criterion: "Editable source export",
    nova: "Standalone HyperFrames + GSAP .html",
    aiVideo: "Flat MP4 only — no layers",
    agency: "Heavy .aep project + plugins",
  },
];

const HOME_FAQS = [
  {
    q: "Does NOVA ever turn on live Meta Ads spend automatically?",
    a: "Never. Every Meta Marketing API call in NOVA hard-codes status: \"PAUSED\" on the server and rejects any request attempting to pass an ACTIVE status. Your team always reviews finished drafts inside Ads Manager before spending a cent.",
  },
  {
    q: "Why HyperFrames + GSAP motion graphics instead of AI avatars or diffusion video?",
    a: "E-commerce and SaaS buyers scroll past warped labels and uncanny AI talking heads immediately. Programmatic HyperFrames motion graphics combine your real product photos, exact pricing, and agency-grade kinetic typography at crisp 1080p 30fps with near-zero render cost.",
  },
  {
    q: "Where do MP4 video renders run? Do I need to install anything?",
    a: "Everything runs 100% in the cloud. Interactive previews render live inside your browser, standalone GSAP HTML exports download in one click, and cloud 1080p 30fps MP4 encoding runs on headless Playwright Chromium + FFmpeg saved to Cloudflare R2.",
  },
  {
    q: "Can I use NOVA without Shopify OAuth or Meta App Review?",
    a: "Yes. Paste any public store or product URL to scrape real OG images, JSON-LD schema and prices right away, and upload a standard CSV export from Meta Ads Manager to run the 0–100 creative fatigue radar immediately.",
  },
  {
    q: "Are the original NOVA AI image & video studio tools still available?",
    a: "Yes. Every existing account, credit wallet, Brand Kit, template, and legacy Creator Studio tool (/dashboard/generate, /dashboard/models, /dashboard/free, /claude) stays intact inside your dashboard alongside the new Motion Ad Engine.",
  },
];

const MARQUEE_ITEMS = [
  "HYPERFRAMES + GSAP 3.12",
  "ZERO AI AVATARS",
  "100% REAL PRODUCT MEDIA",
  "1080P 30FPS CLOUD MP4",
  "9:16 · 4:5 · 1:1 AUTO-RATIO",
  "META LLAMA 3.3 70B HOOKS",
  "HARD-LOCKED PAUSED DRAFTS",
  "CLOUDFLARE D1 + R2 EDGE",
];

type FunnelFilter = "ALL" | MotionTemplateSpec["funnelStage"];

export default function NovaMotionHome() {
  const [urlInput, setUrlInput] = useState("novaemail.online");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [scanResult, setScanResult] = useState<StoreAdScanResult | null>(null);
  const [payload, setPayload] = useState<MotionAdPayload>(CLIENT_SPECIMENS["novaemail.online"]);
  const [activeHookIdx, setActiveHookIdx] = useState(0);
  const [funnelFilter, setFunnelFilter] = useState<FunnelFilter>("ALL");
  const [annual, setAnnual] = useState(true);
  const [showLegacy, setShowLegacy] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const runLiveScan = async (targetUrl: string, preset?: "novaemail.online" | "citeshelf.online") => {
    const clean = targetUrl.trim();
    if (!clean && !preset) return;
    setScanning(true);
    setScanError("");
    try {
      const res = await fetch("/api/ad-engine/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preset && !clean ? { preset } : { url: clean, preset }),
      });
      const rawText = await res.text();
      let data = {} as StoreAdScanResult & { error?: string };
      try {
        data = JSON.parse(rawText) as StoreAdScanResult & { error?: string };
      } catch {
        data = { error: `Could not read that URL (HTTP ${res.status}). Check the link or try a direct product page.` } as StoreAdScanResult & { error?: string };
      }
      if (!res.ok) {
        setScanError(data.error || `Could not scan that URL (HTTP ${res.status}).`);
        return;
      }
      setScanResult(data);
      setPayload((prev) => ({
        ...data.samplePayload,
        ratio: prev.ratio,
      }));
      setActiveHookIdx(0);
    } catch {
      setScanError("Network error while scanning URL. Please try again.");
    } finally {
      setScanning(false);
    }
  };

  const loadSpecimenInstant = (domain: "novaemail.online" | "citeshelf.online") => {
    setUrlInput(domain);
    setScanError("");
    setPayload((prev) => ({ ...CLIENT_SPECIMENS[domain], ratio: prev.ratio }));
    void runLiveScan("", domain);
  };

  const applyHook = (hook: GeneratedHook, idx: number) => {
    setActiveHookIdx(idx);
    const tpl = MOTION_TEMPLATES.find((t) => t.id === hook.recommendedTemplate);
    setPayload((prev) => ({
      ...prev,
      hookHeadline: hook.headline,
      subheadline: hook.subheadline,
      ctaText: hook.cta,
      templateId: hook.recommendedTemplate,
      accentColor: tpl?.accent || prev.accentColor,
    }));
  };

  const selectTemplate = (tpl: MotionTemplateSpec) => {
    setPayload((prev) => ({
      ...prev,
      templateId: tpl.id,
      accentColor: tpl.accent,
    }));
    const heroEl = document.getElementById("live-stage");
    heroEl?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleRatioChange = (ratio: AspectRatio) => {
    setPayload((prev) => ({ ...prev, ratio }));
  };

  const filteredTemplates =
    funnelFilter === "ALL"
      ? MOTION_TEMPLATES
      : MOTION_TEMPLATES.filter((t) => t.funnelStage === funnelFilter);

  return (
    <main className="relative min-h-screen overflow-x-clip bg-[#050505] text-[#F5F5F0]">
      {/* ======================== SECTION 1: KINETIC 3D HERO ======================== */}
      <section className="relative overflow-hidden border-b border-white/10">
        <Canvas3DGrid />

        <div className="relative z-10 mx-auto grid max-w-[1440px] items-center gap-12 px-5 pb-20 pt-10 md:px-8 lg:grid-cols-[1.12fr_0.88fr] lg:pb-24 lg:pt-14">
          {/* Left editorial column */}
          <div>
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#D7FF00]/35 bg-[#D7FF00]/10 px-3.5 py-1.5 backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-[#D7FF00] shadow-[0_0_10px_#D7FF00]" />
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D7FF00]">
                NOVA 2.0 · HYPERFRAMES + GSAP CLOUD ENGINE
              </span>
            </div>

            <h1 className="mt-6 font-display text-[44px] font-extrabold leading-[0.94] tracking-[-0.04em] text-[#F5F5F0] sm:text-[60px] xl:text-[74px]">
              Turn any store URL into{" "}
              <span className="inline-block rounded-2xl bg-[#D7FF00] px-3 py-0.5 text-[#050505]">
                motion ads
              </span>{" "}
              that beat fatigue.
            </h1>

            <p className="answer mt-6 max-w-2xl text-base leading-relaxed text-[#F5F5F0]/70 sm:text-lg">
              Nobody wants uncanny AI video slop anymore. NOVA pairs your{" "}
              <strong className="text-[#F5F5F0]">real product photos &amp; live prices</strong> with
              deterministic <strong className="text-[#F5F5F0]">HyperFrames + GSAP</strong> motion
              graphics, Meta Ads fatigue radar, and{" "}
              <strong className="text-[#D7FF00]">100% cloud 30fps MP4 rendering</strong> — pushed
              strictly as <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#D7FF00]">PAUSED</code> drafts.
            </p>

            {/* Live interactive URL scanner bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runLiveScan(urlInput);
              }}
              className="mt-8 rounded-2xl border border-white/15 bg-[#0A0B0A]/90 p-2 shadow-[0_24px_70px_rgba(0,0,0,0.65)] backdrop-blur-xl focus-within:border-[#D7FF00]/65"
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Paste any Shopify store or product URL (e.g. novaemail.online)"
                  aria-label="Store or product URL to scan"
                  className="h-12 flex-1 rounded-xl border border-white/10 bg-[#050505] px-4 font-mono text-sm text-[#F5F5F0] placeholder:text-[#F5F5F0]/35 focus:border-[#D7FF00]/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={scanning}
                  className="inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D7FF00] px-6 text-xs font-black uppercase tracking-[0.14em] text-[#050505] transition hover:bg-[#c7ef00] disabled:opacity-60"
                >
                  {scanning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Scanning…
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4" />
                      Build Live Ad
                    </>
                  )}
                </button>
              </div>

              {/* Instant verified specimen chips */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1.5 pb-1 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#F5F5F0]/40">
                    Try real specimen:
                  </span>
                  {(["novaemail.online", "citeshelf.online"] as const).map((dom) => (
                    <button
                      key={dom}
                      type="button"
                      onClick={() => loadSpecimenInstant(dom)}
                      className={[
                        "cursor-pointer rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold transition",
                        payload.domain === dom
                          ? "border-[#D7FF00] bg-[#D7FF00]/15 text-[#D7FF00]"
                          : "border-white/12 bg-white/[0.03] text-[#F5F5F0]/65 hover:border-white/30 hover:text-white",
                      ].join(" ")}
                    >
                      {dom}
                    </button>
                  ))}
                </div>
                <Link
                  href="/ad-audit"
                  className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#F5F5F0]/55 no-underline hover:text-[#D7FF00]"
                >
                  Full 6-Pillar Audit →
                </Link>
              </div>
            </form>

            {scanError && (
              <div className="mt-3 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-2.5 text-xs text-[#FCA5A5]">
                {scanError}
              </div>
            )}

            {/* Dynamic Live Scan Score + Clickable Llama 3.3 Hooks */}
            {scanResult && (
              <div className="mt-5 rounded-2xl border border-[#D7FF00]/30 bg-[#0A0B0A]/90 p-4 backdrop-blur">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-lg bg-[#D7FF00] px-2.5 py-1 font-mono text-xs font-black text-[#050505]">
                      {scanResult.readinessScore}/100 ({scanResult.grade})
                    </span>
                    <span className="text-xs font-bold text-[#F5F5F0]">
                      {scanResult.brandName} ·{" "}
                      <span className="font-mono font-normal text-[#F5F5F0]/55">
                        {scanResult.platform}
                      </span>
                    </span>
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#10B981]">
                    {scanResult.hookProvider === "workers-ai"
                      ? "● Live Llama 3.3 70B Hooks"
                      : scanResult.isPreset
                        ? "● Verified Specimen"
                        : "● Instant Hooks Ready"}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {scanResult.hooks.map((hook, idx) => (
                    <button
                      key={`${hook.funnel}-${idx}`}
                      type="button"
                      onClick={() => applyHook(hook, idx)}
                      className={[
                        "cursor-pointer rounded-xl border px-3 py-1.5 text-left text-[11px] transition",
                        idx === activeHookIdx
                          ? "border-[#D7FF00] bg-[#D7FF00]/15 text-[#F5F5F0]"
                          : "border-white/10 bg-white/[0.02] text-[#F5F5F0]/60 hover:border-white/25 hover:text-white",
                      ].join(" ")}
                    >
                      <span className="mr-1.5 font-mono text-[9px] font-black text-[#D7FF00]">
                        {hook.funnel}
                      </span>
                      <span className="font-semibold">{hook.headline}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Primary CTA buttons */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard/ad-engine"
                className="inline-flex items-center gap-2 rounded-xl bg-[#F5F5F0] px-6 py-3.5 text-xs font-black uppercase tracking-[0.14em] text-[#050505] no-underline transition hover:bg-[#D7FF00]"
              >
                Open Motion Studio
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="#templates"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.03] px-5 py-3.5 text-xs font-black uppercase tracking-[0.14em] text-[#F5F5F0] no-underline transition hover:border-[#D7FF00]/50 hover:text-[#D7FF00]"
              >
                <Play className="h-3.5 w-3.5" />
                Explore 8 Templates
              </Link>
            </div>

            {/* Verified architectural spec chips (zero fake testimonials) */}
            <div className="mt-8 grid max-w-xl grid-cols-3 gap-3 border-t border-white/10 pt-6">
              <div>
                <div className="font-mono text-2xl font-black text-[#D7FF00]">8</div>
                <div className="mt-0.5 text-[11px] text-[#F5F5F0]/55">
                  GSAP HyperFrames templates
                </div>
              </div>
              <div>
                <div className="font-mono text-2xl font-black text-[#F5F5F0]">3</div>
                <div className="mt-0.5 text-[11px] text-[#F5F5F0]/55">
                  Ratios (9:16, 4:5, 1:1)
                </div>
              </div>
              <div>
                <div className="font-mono text-2xl font-black text-[#10B981]">PAUSED</div>
                <div className="mt-0.5 text-[11px] text-[#F5F5F0]/55">
                  Hard-locked Meta draft mode
                </div>
              </div>
            </div>
          </div>

          {/* Right column: Floating 3D Interactive HyperFrames Stage */}
          <div id="live-stage" className="relative flex flex-col items-center">
            <HyperFramesAdStage
              payload={payload}
              onRatioChange={handleRatioChange}
              enableTilt
              autoPlay
              showExport
              showRatioControls
            />
          </div>
        </div>
      </section>

      {/* ======================== SECTION 2: KINETIC MARQUEE TAPE ======================== */}
      <div className="overflow-hidden border-b border-white/10 bg-[#D7FF00] py-3 text-[#050505]">
        <div
          className="flex w-max items-center gap-8 whitespace-nowrap font-mono text-xs font-black uppercase tracking-[0.2em]"
          style={{ animation: "marquee 26s linear infinite" }}
        >
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span key={`${idx}-${item}`} className="inline-flex items-center gap-3">
              <span>✦</span>
              <span>{item}</span>
            </span>
          ))}
        </div>
      </div>

      {/* ======================== SECTION 3: WHY HYPERFRAMES BEATS RAW AI VIDEO ======================== */}
      <section className="mx-auto max-w-[1440px] px-5 py-20 md:px-8 lg:py-24">
        <div className="max-w-3xl">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#D7FF00]">
            01 · THE SHIFT
          </p>
          <h2 className="mt-3 font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-5xl">
            Raw diffusion video warps your product.{" "}
            <span className="text-[#F5F5F0]/45">Programmatic motion sells it.</span>
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#F5F5F0]/65 sm:text-base">
            Direct-response teams do not need another $0.80/clip GPU lottery that misspells your
            offer badge. They need crisp, repeatable agency-grade motion graphics tied directly to
            ad-account fatigue data.
          </p>
        </div>

        <div className="mt-10 overflow-x-auto rounded-3xl border border-white/10 bg-[#0A0B0A]">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.02] font-mono text-[11px] uppercase tracking-[0.16em]">
                <th className="px-6 py-4 text-[#F5F5F0]/50">Criterion</th>
                <th className="px-6 py-4 text-[#D7FF00]">NOVA HyperFrames</th>
                <th className="px-6 py-4 text-[#F5F5F0]/55">AI Video / Avatars</th>
                <th className="px-6 py-4 text-[#F5F5F0]/55">After Effects Agency</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map((row) => (
                <tr
                  key={row.criterion}
                  className="border-b border-white/8 last:border-b-0 hover:bg-white/[0.02]"
                >
                  <td className="px-6 py-4 font-semibold text-[#F5F5F0]">{row.criterion}</td>
                  <td className="px-6 py-4 font-semibold text-[#D7FF00]">
                    <span className="inline-flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0" />
                      {row.nova}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-[#F5F5F0]/55">{row.aiVideo}</td>
                  <td className="px-6 py-4 text-[#F5F5F0]/55">{row.agency}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ======================== SECTION 4: 3D ISOMETRIC PIPELINE ======================== */}
      <section className="border-y border-white/10 bg-[#070807] py-20 lg:py-24">
        <div className="mx-auto max-w-[1440px] px-5 md:px-8">
          <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#D7FF00]">
                02 · 100% CLOUD ARCHITECTURE
              </p>
              <h2 className="mt-3 font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-5xl">
                Four automated layers. Zero local installs.
              </h2>
            </div>
            <p className="max-w-sm text-sm text-[#F5F5F0]/55">
              Hover or click any isometric layer to inspect the live route contract running on
              Cloudflare edge + headless cloud Chromium.
            </p>
          </div>

          <AdPipeline3D />
        </div>
      </section>

      {/* ======================== SECTION 5: 8 PLAYABLE HYPERFRAMES TEMPLATES ======================== */}
      <section id="templates" className="mx-auto max-w-[1440px] px-5 py-20 md:px-8 lg:py-24">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#D7FF00]">
              03 · TEMPLATE SYSTEM
            </p>
            <h2 className="mt-3 font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-5xl">
              8 agency-choreographed GSAP templates.
            </h2>
            <p className="mt-3 text-sm text-[#F5F5F0]/60 sm:text-base">
              Click any card to load it immediately into the live 3D hero player with your scanned
              brand, or export its standalone HTML composition.
            </p>
          </div>

          <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-[#0A0B0A] p-1.5">
            {(["ALL", "TOF Cold", "MOF Proof", "BOF Retargeting"] as FunnelFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFunnelFilter(f)}
                className={[
                  "cursor-pointer rounded-xl px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-wider transition",
                  funnelFilter === f
                    ? "bg-[#D7FF00] text-[#050505]"
                    : "text-[#F5F5F0]/60 hover:text-white",
                ].join(" ")}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filteredTemplates.map((tpl) => {
            const isSelected = payload.templateId === tpl.id;
            const isLight = tpl.id === "editorial-manychat";
            return (
              <article
                key={tpl.id}
                className={[
                  "group flex flex-col justify-between rounded-3xl border p-5 transition duration-300",
                  isSelected
                    ? "border-[#D7FF00] bg-[#0F110D] shadow-[0_0_50px_rgba(215,255,0,0.14)]"
                    : "border-white/10 bg-[#0A0B0A] hover:border-white/25",
                ].join(" ")}
              >
                <div>
                  {/* Live styled mini poster preview */}
                  <div
                    className="relative mb-4 flex h-40 flex-col justify-between overflow-hidden rounded-2xl border p-4 transition-transform duration-300 group-hover:-translate-y-0.5"
                    style={{
                      backgroundColor: tpl.surface,
                      color: tpl.ink,
                      borderColor: `${tpl.accent}55`,
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl"
                      style={{ backgroundColor: `${tpl.accent}44` }}
                    />
                    <div className="relative z-10 flex items-center justify-between">
                      <span
                        className="rounded-md px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-[#050505]"
                        style={{ backgroundColor: tpl.accent }}
                      >
                        {tpl.tag}
                      </span>
                      <span
                        className="font-mono text-[9px] font-bold"
                        style={{ color: isLight ? "#444" : "rgba(245,245,240,0.55)" }}
                      >
                        {tpl.durationSec}s · 30fps
                      </span>
                    </div>
                    <div className="relative z-10">
                      <div className="font-display text-lg font-extrabold leading-tight">
                        {tpl.name}
                      </div>
                      <div className="mt-2 flex gap-1">
                        {tpl.beats.map((b) => (
                          <span
                            key={b.label}
                            className="h-1 flex-1 rounded-full"
                            style={{ backgroundColor: tpl.accent, opacity: 0.7 }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#F5F5F0]/45">
                      {tpl.funnelStage}
                    </span>
                    <span className="font-mono text-[10px] text-[#F5F5F0]/40">
                      9:16 · 4:5 · 1:1
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-lg font-extrabold text-[#F5F5F0]">
                    {tpl.name}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#F5F5F0]/60">{tpl.summary}</p>
                </div>

                <div className="mt-5 flex items-center gap-2 pt-3 border-t border-white/8">
                  <button
                    type="button"
                    onClick={() => selectTemplate(tpl)}
                    className={[
                      "flex-1 cursor-pointer rounded-xl py-2.5 font-mono text-[10px] font-black uppercase tracking-wider transition",
                      isSelected
                        ? "bg-[#D7FF00] text-[#050505]"
                        : "border border-white/15 bg-white/[0.04] text-[#F5F5F0] hover:border-[#D7FF00] hover:text-[#D7FF00]",
                    ].join(" ")}
                  >
                    {isSelected ? "Playing Live" : "Load In Stage"}
                  </button>
                  <Link
                    href={`/dashboard/ad-engine?template=${tpl.id}`}
                    className="rounded-xl border border-white/12 px-3 py-2.5 font-mono text-[10px] font-bold text-[#F5F5F0]/70 no-underline transition hover:border-[#D7FF00]/60 hover:text-[#D7FF00]"
                    title="Customize inside Motion Studio"
                  >
                    Edit →
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* ======================== SECTION 6: VERIFIED FIRST-PARTY SPECIMENS ======================== */}
      <section className="border-y border-white/10 bg-[#070807] py-20">
        <div className="mx-auto max-w-[1440px] px-5 md:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#10B981]">
              04 · REAL LIVE SPECIMENS (ZERO FAKE LOGOS)
            </p>
            <h2 className="mt-3 font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-5xl">
              Tested on real production domains.
            </h2>
            <p className="mt-3 text-sm text-[#F5F5F0]/60 sm:text-base">
              We never publish fabricated 5-star reviews or borrowed brand badges. Click either
              live first-party domain below — or scan your own store URL above.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {(["novaemail.online", "citeshelf.online"] as const).map((domain) => {
              const sp = CLIENT_SPECIMENS[domain];
              return (
                <div
                  key={domain}
                  className="flex flex-col justify-between rounded-3xl border border-white/10 bg-[#0A0B0A] p-7"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[10px] font-black uppercase tracking-[0.14em] text-[#050505]"
                        style={{ backgroundColor: sp.accentColor }}
                      >
                        {sp.brandName} · {sp.domain}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#F5F5F0]/65">
                        {sp.priceLabel}
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-[#F5F5F0]">
                      &ldquo;{sp.hookHeadline}&rdquo;
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#F5F5F0]/65">
                      {sp.subheadline}
                    </p>
                    <ul className="mt-4 space-y-2 text-xs text-[#F5F5F0]/75">
                      {sp.bullets.map((b) => (
                        <li key={b} className="flex items-center gap-2">
                          <span
                            className="inline-block h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: sp.accentColor }}
                          />
                          {b}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-3 border-t border-white/10 pt-5">
                    <button
                      type="button"
                      onClick={() => {
                        loadSpecimenInstant(domain);
                        document
                          .getElementById("live-stage")
                          ?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }}
                      className="cursor-pointer rounded-xl bg-[#D7FF00] px-4 py-2.5 font-mono text-[11px] font-black uppercase tracking-wider text-[#050505] transition hover:bg-[#c7ef00]"
                    >
                      Play In 3D Stage
                    </button>
                    <Link
                      href={`/ad-audit?url=${encodeURIComponent(domain)}`}
                      className="rounded-xl border border-white/15 px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#F5F5F0]/80 no-underline transition hover:border-white/35 hover:text-white"
                    >
                      Run Live Scan →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ======================== SECTION 7: FATIGUE & ROI SIMULATOR ======================== */}
      <section className="mx-auto max-w-[1440px] px-5 py-20 md:px-8 lg:py-24">
        <div className="mb-10 max-w-3xl">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#F59E0B]">
            05 · FATIGUE RADAR SIMULATOR
          </p>
          <h2 className="mt-3 font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-5xl">
            Test our exact 0–100 Meta fatigue rubric live.
          </h2>
          <p className="mt-3 text-sm text-[#F5F5F0]/60 sm:text-base">
            Slide frequency, CTR decay, and ROAS drop to see when NOVA alerts your team and queues
            fresh HyperFrames hooks — before CPA eats your margin.
          </p>
        </div>

        <FatigueCalculator />
      </section>

      {/* ======================== SECTION 8: PRICING ($99 / $249 / $499) ======================== */}
      <section id="pricing" className="border-y border-white/10 bg-[#070807] py-20 lg:py-24">
        <div className="mx-auto max-w-[1440px] px-5 md:px-8">
          <div className="flex flex-col items-center text-center">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#D7FF00]">
              06 · TRANSPARENT PRICING
            </p>
            <h2 className="mt-3 font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-5xl">
              Replace $5k/mo retainers. Zero GPU credit anxiety.
            </h2>
            <p className="mt-3 max-w-xl text-sm text-[#F5F5F0]/60">
              Every plan includes unlimited standalone HyperFrames HTML exports, real product photo
              framing, and hard-locked PAUSED Meta draft safety.
            </p>

            {/* Billing toggle */}
            <div className="mt-7 inline-flex items-center gap-3 rounded-full border border-white/12 bg-[#0A0B0A] px-4 py-2 text-xs">
              <span className={annual ? "text-[#F5F5F0]/50" : "font-bold text-[#F5F5F0]"}>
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
              <span className={annual ? "font-bold text-[#F5F5F0]" : "text-[#F5F5F0]/50"}>
                Annual
              </span>
              <span className="rounded-full bg-[#D7FF00]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#D7FF00]">
                2 MONTHS FREE
              </span>
            </div>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {AD_ENGINE_PLANS.map((plan) => {
              const price = annual ? plan.annualMonthlyUsd : plan.monthlyUsd;
              return (
                <article
                  key={plan.id}
                  className={[
                    "relative flex flex-col justify-between rounded-3xl border p-7 transition",
                    plan.highlight
                      ? "border-[#D7FF00] bg-[#0D100B] shadow-[0_0_70px_rgba(215,255,0,0.14)]"
                      : "border-white/10 bg-[#0A0B0A]",
                  ].join(" ")}
                >
                  {plan.badge && (
                    <span
                      className={[
                        "absolute right-6 top-6 rounded-full px-3 py-1 font-mono text-[10px] font-black uppercase tracking-[0.14em]",
                        plan.highlight
                          ? "bg-[#D7FF00] text-[#050505]"
                          : "border border-white/15 bg-white/[0.05] text-[#F5F5F0]/80",
                      ].join(" ")}
                    >
                      {plan.badge}
                    </span>
                  )}

                  <div>
                    <h3 className="font-mono text-xs font-black uppercase tracking-[0.22em] text-[#D7FF00]">
                      {plan.name}
                    </h3>
                    <p className="mt-2.5 min-h-[42px] text-sm text-[#F5F5F0]/60">{plan.tagline}</p>

                    <div className="mt-6 flex items-baseline gap-2">
                      <span className="font-display text-5xl font-extrabold tracking-tight text-[#F5F5F0]">
                        ${price}
                      </span>
                      <span className="font-mono text-xs text-[#F5F5F0]/45">/mo</span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#F5F5F0]/45">
                      {annual
                        ? `Billed $${plan.annualTotalUsd.toLocaleString("en-US")}/year`
                        : "Billed monthly · cancel anytime"}
                    </p>

                    <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl border border-white/8 bg-[#050505] p-3 font-mono text-[10px]">
                      <div>
                        <span className="block text-[#F5F5F0]/40">CLOUD MP4S</span>
                        <span className="font-bold text-[#F5F5F0]">{plan.rendersPerMonth}/mo</span>
                      </div>
                      <div>
                        <span className="block text-[#F5F5F0]/40">STORES</span>
                        <span className="font-bold text-[#F5F5F0]">{plan.storesLimit}</span>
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
                    Start {plan.name} →
                  </Link>
                </article>
              );
            })}
          </div>

          {/* Collapsible Legacy Creator Studio Plans */}
          <div className="mt-10 rounded-3xl border border-white/10 bg-[#0A0B0A] p-5">
            <button
              type="button"
              onClick={() => setShowLegacy((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between gap-4 text-left"
            >
              <div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#F5F5F0]/45">
                  EXISTING NOVA SUBSCRIBERS
                </span>
                <p className="mt-1 text-sm font-bold text-[#F5F5F0]">
                  Looking for Legacy Creator Studio credit plans ($7 / $49 / $129)?
                </p>
              </div>
              <ChevronDown
                className={`h-5 w-5 text-[#D7FF00] transition-transform ${showLegacy ? "rotate-180" : ""}`}
              />
            </button>

            {showLegacy && (
              <div className="mt-5 grid gap-4 border-t border-white/10 pt-5 md:grid-cols-3">
                {LEGACY_STUDIO_PLANS.map((lp) => (
                  <div
                    key={lp.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#050505] p-5"
                  >
                    <div>
                      <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#F5F5F0]/70">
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
                      className="mt-4 inline-flex h-10 items-center justify-center rounded-xl border border-white/15 text-[11px] font-bold uppercase tracking-wider text-[#F5F5F0] no-underline hover:border-[#D7FF00] hover:text-[#D7FF00]"
                    >
                      Select {lp.name}
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ======================== SECTION 9: FAQ ======================== */}
      <section className="mx-auto max-w-[1000px] px-5 py-20 md:px-8">
        <div className="text-center">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#D7FF00]">
            07 · FAQ
          </p>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
            Technical &amp; safety questions
          </h2>
        </div>

        <div className="mt-10 space-y-3">
          {HOME_FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="rounded-2xl border border-white/10 bg-[#0A0B0A] transition"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-5 text-left"
                >
                  <span className="text-sm font-bold text-[#F5F5F0] sm:text-base">{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#D7FF00] transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {isOpen && (
                  <p className="border-t border-white/8 px-6 py-4 text-sm leading-relaxed text-[#F5F5F0]/65">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ======================== SECTION 10: FINALE CTA & FOOTER ======================== */}
      <section className="mx-auto max-w-[1440px] px-5 pb-20 md:px-8">
        <div className="relative overflow-hidden rounded-[32px] border border-[#D7FF00] bg-[#D7FF00] p-8 text-[#050505] md:p-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "linear-gradient(#050505 1px, transparent 1px), linear-gradient(90deg, #050505 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />
          <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#050505] px-3.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D7FF00]">
                <Sparkles className="h-3.5 w-3.5" />
                ZERO CREDIT CARD FOR FREE SCAN
              </div>
              <h2 className="mt-4 font-display text-3xl font-extrabold leading-[0.98] tracking-[-0.03em] sm:text-5xl">
                Audit your product URL &amp; download a playable GSAP ad now.
              </h2>
              <p className="mt-3 text-sm font-medium text-[#050505]/75 sm:text-base">
                Real product framing · 5 Meta Llama 3.3 hooks · Standalone HTML or cloud 1080p MP4.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/ad-audit"
                className="inline-flex h-13 items-center gap-2 rounded-2xl bg-[#050505] px-7 text-xs font-black uppercase tracking-[0.14em] text-[#D7FF00] no-underline shadow-[6px_6px_0_rgba(5,5,5,0.28)] transition hover:translate-x-[-2px] hover:translate-y-[-2px]"
              >
                Run Free Ad Audit →
              </Link>
              <Link
                href="/dashboard/ad-engine"
                className="inline-flex h-13 items-center gap-2 rounded-2xl border-2 border-[#050505] bg-transparent px-6 text-xs font-black uppercase tracking-[0.14em] text-[#050505] no-underline transition hover:bg-[#050505] hover:text-[#F5F5F0]"
              >
                Open Workspace
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 bg-[#040404] py-14 text-xs text-[#F5F5F0]/55">
        <div className="mx-auto grid max-w-[1440px] gap-10 px-5 md:grid-cols-2 md:px-8 lg:grid-cols-5">
          <div className="lg:col-span-1">
            <div className="flex items-center gap-2.5">
              <img
                src="/nova/logo-nova.jpeg"
                alt="NOVA"
                className="h-9 w-auto rounded-lg object-contain"
              />
              <span className="rounded bg-[#D7FF00]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#D7FF00]">
                2.0
              </span>
            </div>
            <p className="mt-4 leading-relaxed text-[#F5F5F0]/45">
              Autonomous HyperFrames + GSAP motion-graphics ad engine for Shopify, SaaS &amp; Meta
              Ads teams.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 font-mono text-[10px] text-[#F5F5F0]/45">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" /> PAUSED lock
              </span>
              <span className="inline-flex items-center gap-1">
                <Cpu className="h-3.5 w-3.5 text-[#D7FF00]" /> Edge AI
              </span>
              <span className="inline-flex items-center gap-1">
                <Layers className="h-3.5 w-3.5 text-[#38BDF8]" /> R2 CDN
              </span>
            </div>
          </div>

          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#F5F5F0]/80">
              Platform
            </p>
            <ul className="mt-3 space-y-2">
              <li><Link href="/ad-audit" className="no-underline hover:text-[#D7FF00]">Free URL Ad Audit</Link></li>
              <li><Link href="/dashboard/ad-engine" className="no-underline hover:text-[#D7FF00]">Motion Ad Engine</Link></li>
              <li><Link href="/pricing" className="no-underline hover:text-[#D7FF00]">Pricing ($99–$499)</Link></li>
              <li><Link href="/dashboard/free" className="no-underline hover:text-[#D7FF00]">Legacy AI Studio</Link></li>
              <li><Link href="/claude" className="no-underline hover:text-[#D7FF00]">Claude MCP Connect</Link></li>
            </ul>
          </div>

          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#F5F5F0]/80">
              Solutions
            </p>
            <ul className="mt-3 space-y-2">
              <li><Link href="/solutions/shopify-brands" className="no-underline hover:text-[#D7FF00]">Shopify Brands</Link></li>
              <li><Link href="/solutions/meta-ads-fatigue" className="no-underline hover:text-[#D7FF00]">Meta Fatigue Radar</Link></li>
              <li><Link href="/solutions/dtc-agencies" className="no-underline hover:text-[#D7FF00]">DTC Agencies</Link></li>
              <li><Link href="/solutions/saas-launch-motion" className="no-underline hover:text-[#D7FF00]">SaaS Launch Motion</Link></li>
            </ul>
          </div>

          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#F5F5F0]/80">
              Compare
            </p>
            <ul className="mt-3 space-y-2">
              <li><Link href="/vs/arcads" className="no-underline hover:text-[#D7FF00]">NOVA vs Arcads</Link></li>
              <li><Link href="/vs/creatify" className="no-underline hover:text-[#D7FF00]">NOVA vs Creatify</Link></li>
              <li><Link href="/vs/pencil-ai" className="no-underline hover:text-[#D7FF00]">NOVA vs Pencil AI</Link></li>
              <li><Link href="/vs/manual-editors" className="no-underline hover:text-[#D7FF00]">NOVA vs Freelancers</Link></li>
            </ul>
          </div>

          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#F5F5F0]/80">
              Guides &amp; AI Docs
            </p>
            <ul className="mt-3 space-y-2">
              <li><Link href="/guides/detect-meta-ads-fatigue" className="no-underline hover:text-[#D7FF00]">Detect Meta Fatigue</Link></li>
              <li><Link href="/guides/hyperframes-motion-ads-vs-ai-avatars" className="no-underline hover:text-[#D7FF00]">Motion vs AI Avatars</Link></li>
              <li><Link href="/guides/high-converting-9x16-hook-formulas" className="no-underline hover:text-[#D7FF00]">9:16 Hook Formulas</Link></li>
              <li><Link href="/guides/paused-draft-creative-testing-workflow" className="no-underline hover:text-[#D7FF00]">PAUSED Testing Workflow</Link></li>
              <li><Link href="/llms.txt" className="font-mono text-[#D7FF00]/80 no-underline hover:text-[#D7FF00]">llms.txt</Link> · <Link href="/llms-full.txt" className="font-mono text-[#D7FF00]/80 no-underline hover:text-[#D7FF00]">llms-full.txt</Link></li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-12 flex max-w-[1440px] flex-wrap items-center justify-between gap-4 border-t border-white/8 px-5 pt-6 text-[11px] text-[#F5F5F0]/40 md:px-8">
          <span>© {new Date().getFullYear()} NOVA · novvideos.online</span>
          <div className="flex gap-5">
            <Link href="/terms" className="no-underline hover:text-white">Terms</Link>
            <Link href="/privacy" className="no-underline hover:text-white">Privacy</Link>
            <Link href="/contact" className="no-underline hover:text-white">Contact</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
