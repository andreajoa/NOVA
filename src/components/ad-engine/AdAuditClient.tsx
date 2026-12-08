"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Zap,
} from "lucide-react";
import { CLIENT_SPECIMENS } from "@/lib/ad-engine/specimens";
import { MOTION_TEMPLATES } from "@/lib/ad-engine/templates";
import type {
  AspectRatio,
  GeneratedHook,
  MotionAdPayload,
  StoreAdScanResult,
} from "@/lib/ad-engine/types";
import HyperFramesAdStage from "./HyperFramesAdStage";

export default function AdAuditClient() {
  const searchParams = useSearchParams();
  const initialUrl = searchParams.get("url")?.trim() || "";

  const [urlInput, setUrlInput] = useState(initialUrl || "novaemail.online");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<StoreAdScanResult | null>(null);
  const [payload, setPayload] = useState<MotionAdPayload>(CLIENT_SPECIMENS["novaemail.online"]);
  const [activeHookIdx, setActiveHookIdx] = useState(0);
  const autoRanRef = useRef(false);

  const runScan = useCallback(
    async (target: string, preset?: "novaemail.online" | "citeshelf.online") => {
      const clean = target.trim();
      if (!clean && !preset) return;
      setLoading(true);
      setError("");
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
          data = { error: `Could not read that URL (HTTP ${res.status}). Check the link or use Manual Product Entry in Workspace.` } as StoreAdScanResult & { error?: string };
        }
        if (!res.ok) {
          setError(data.error || `Could not scan that URL (HTTP ${res.status}).`);
          return;
        }
        setResult(data);
        setPayload((prev) => ({ ...data.samplePayload, ratio: prev.ratio }));
        setActiveHookIdx(0);
      } catch {
        setError("Network error while auditing URL. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (autoRanRef.current) return;
    autoRanRef.current = true;
    if (initialUrl) {
      const id = window.setTimeout(() => {
        void runScan(initialUrl);
      }, 0);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(() => {
      void runScan("", "novaemail.online");
    }, 0);
    return () => window.clearTimeout(id);
  }, [initialUrl, runScan]);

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

  const handleRatioChange = (ratio: AspectRatio) => {
    setPayload((prev) => ({ ...prev, ratio }));
  };

  return (
    <main className="min-h-screen bg-[#050505] px-5 py-12 text-[#F5F5F0] md:px-8">
      <div className="mx-auto max-w-[1400px]">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#D7FF00]/35 bg-[#D7FF00]/10 px-3.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D7FF00]">
            FREE PUBLIC TOOL · NO LOGIN REQUIRED
          </span>
          <h1 className="mt-4 font-display text-4xl font-extrabold leading-[0.98] tracking-[-0.03em] sm:text-5xl">
            6-Pillar Motion Ad Readiness Scanner
          </h1>
          <p className="answer mt-3 text-sm leading-relaxed text-[#F5F5F0]/65 sm:text-base">
            Paste any public Shopify store, product page, or SaaS landing page. NOVA inspects real
            images, JSON-LD product schema, price anchors, Meta Pixel presence, writes 5 direct-response
            hooks with Meta Llama 3.3, and compiles a live downloadable HyperFrames + GSAP ad.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runScan(urlInput);
          }}
          className="mt-8 rounded-2xl border border-white/15 bg-[#0A0B0A] p-2.5 focus-within:border-[#D7FF00]/65"
        >
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://yourstore.com/products/hero-sku"
              aria-label="Store or product URL"
              className="h-12 flex-1 rounded-xl border border-white/10 bg-[#050505] px-4 font-mono text-sm text-[#F5F5F0] placeholder:text-[#F5F5F0]/35 focus:border-[#D7FF00]/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D7FF00] px-7 text-xs font-black uppercase tracking-[0.14em] text-[#050505] transition hover:bg-[#c7ef00] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Auditing…
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4" />
                  Run Live Scan
                </>
              )}
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 px-1.5 text-[11px]">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#F5F5F0]/45">
              Verified presets:
            </span>
            {(["novaemail.online", "citeshelf.online"] as const).map((dom) => (
              <button
                key={dom}
                type="button"
                onClick={() => {
                  setUrlInput(dom);
                  void runScan(dom, dom);
                }}
                className="cursor-pointer rounded-full border border-white/12 bg-white/[0.03] px-3 py-0.5 font-mono text-[10px] font-bold text-[#F5F5F0]/75 transition hover:border-[#D7FF00] hover:text-[#D7FF00]"
              >
                {dom}
              </button>
            ))}
            <span className="ml-auto font-mono text-[10px] text-[#F5F5F0]/35">
              SSRF-protected · Private IPs blocked
            </span>
          </div>
        </form>

        {error && (
          <div className="mt-4 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm text-[#FCA5A5]">
            {error}
          </div>
        )}

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left: Score breakdown + 5 hooks */}
          <div className="space-y-6">
            {result && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-[#0A0B0A] p-6">
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D7FF00]">
                      {result.platform} · {result.domain}
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-extrabold text-[#F5F5F0]">
                      {result.brandName} — {result.title}
                    </h2>
                    <p className="mt-1 text-xs text-[#F5F5F0]/55">
                      Offer anchor:{" "}
                      <span className="font-mono text-[#F5F5F0]">
                        {result.priceLabel || "Not detected"}
                      </span>{" "}
                      · Assets found:{" "}
                      <span className="font-mono text-[#F5F5F0]">{result.images.length}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 rounded-2xl border border-[#D7FF00]/40 bg-[#D7FF00]/10 px-5 py-3">
                    <div className="font-mono text-4xl font-black text-[#D7FF00]">
                      {result.readinessScore}
                    </div>
                    <div className="font-mono text-[10px] leading-tight text-[#F5F5F0]/70">
                      <div className="font-black text-[#D7FF00]">GRADE {result.grade}</div>
                      <div>/ 100 PTS</div>
                    </div>
                  </div>
                </div>

                {/* 6 Pillars */}
                <div className="rounded-3xl border border-white/10 bg-[#0A0B0A] p-6">
                  <h3 className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#F5F5F0]/60">
                    6-PILLAR BREAKDOWN
                  </h3>
                  <div className="mt-4 space-y-3.5">
                    {result.pillars.map((p) => {
                      const pct = Math.round((p.score / p.maxScore) * 100);
                      const color =
                        p.status === "pass"
                          ? "#10B981"
                          : p.status === "warn"
                            ? "#F59E0B"
                            : "#EF4444";
                      return (
                        <div
                          key={p.id}
                          className="rounded-2xl border border-white/8 bg-[#050505] p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-sm font-bold text-[#F5F5F0]">
                              {p.status === "pass" ? (
                                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                              ) : p.status === "warn" ? (
                                <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
                              ) : (
                                <ShieldAlert className="h-4 w-4 text-[#EF4444]" />
                              )}
                              <span>{p.label}</span>
                            </div>
                            <span
                              className="font-mono text-xs font-black tabular-nums"
                              style={{ color }}
                            >
                              {p.score}/{p.maxScore}
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/8">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{ width: `${pct}%`, backgroundColor: color }}
                            />
                          </div>
                          <p className="mt-2 text-xs text-[#F5F5F0]/55">{p.detail}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 5 Direct-Response Hooks */}
                <div className="rounded-3xl border border-white/10 bg-[#0A0B0A] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#D7FF00]">
                      5 MOTION HOOK ANGLES (CLICK TO PREVIEW)
                    </h3>
                    <span className="font-mono text-[10px] uppercase text-[#10B981]">
                      {result.hookProvider === "workers-ai"
                        ? "● Meta Llama 3.3 70B"
                        : "● Deterministic Pack"}
                    </span>
                  </div>
                  <div className="mt-4 space-y-2.5">
                    {result.hooks.map((h, idx) => {
                      const active = idx === activeHookIdx;
                      return (
                        <button
                          key={`${h.angle}-${idx}`}
                          type="button"
                          onClick={() => applyHook(h, idx)}
                          className={[
                            "block w-full cursor-pointer rounded-2xl border p-4 text-left transition",
                            active
                              ? "border-[#D7FF00] bg-[#D7FF00]/10"
                              : "border-white/8 bg-[#050505] hover:border-white/25",
                          ].join(" ")}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[#D7FF00]">
                              {h.funnel} · {h.angle}
                            </span>
                            <span className="font-mono text-[10px] text-[#F5F5F0]/45">
                              {h.recommendedTemplate}
                            </span>
                          </div>
                          <div className="mt-1.5 font-display text-lg font-extrabold text-[#F5F5F0]">
                            {h.headline}
                          </div>
                          <p className="mt-1 text-xs text-[#F5F5F0]/65">{h.subheadline}</p>
                          <p className="mt-2 font-mono text-[10px] text-[#F5F5F0]/45">
                            Why: {h.rationale}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#D7FF00]/35 bg-[#D7FF00]/8 p-6">
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#F5F5F0]">
                  Save product, render 1080p MP4 &amp; push PAUSED draft to Meta
                </h3>
                <p className="mt-1 text-xs text-[#F5F5F0]/60">
                  Open the full Motion Ad Engine workspace with Shopify OAuth, Meta CSV fatigue
                  radar, and R2 cloud storage.
                </p>
              </div>
              <Link
                href={result?.url ? `/dashboard/ad-engine?tab=products&url=${encodeURIComponent(result.url)}` : "/dashboard/ad-engine"}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D7FF00] px-5 py-3 text-xs font-black uppercase tracking-[0.14em] text-[#050505] no-underline hover:bg-[#c7ef00]"
              >
                Open Workspace <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Right: Live Playable Stage */}
          <div className="lg:sticky lg:top-24">
            <div className="rounded-3xl border border-white/10 bg-[#0A0B0A] p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D7FF00]">
                  LIVE HYPERFRAMES PREVIEW
                </span>
                <select
                  value={payload.templateId}
                  onChange={(e) => {
                    const tpl = MOTION_TEMPLATES.find((t) => t.id === e.target.value);
                    if (tpl) {
                      setPayload((p) => ({ ...p, templateId: tpl.id, accentColor: tpl.accent }));
                    }
                  }}
                  aria-label="Choose motion template"
                  className="rounded-lg border border-white/15 bg-[#050505] px-2.5 py-1 font-mono text-[10px] text-[#F5F5F0] focus:border-[#D7FF00] focus:outline-none"
                >
                  {MOTION_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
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
        </div>
      </div>
    </main>
  );
}
