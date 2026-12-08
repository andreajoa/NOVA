"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Pause, Play, RotateCcw, Sparkles } from "lucide-react";
import {
  buildHyperFramesHtml,
  getTemplateSpec,
  RATIO_DIMENSIONS,
} from "@/lib/ad-engine/templates";
import type { AspectRatio, MotionAdPayload } from "@/lib/ad-engine/types";

interface HyperFramesAdStageProps {
  payload: MotionAdPayload;
  onRatioChange?: (ratio: AspectRatio) => void;
  compact?: boolean;
  showExport?: boolean;
  showRatioControls?: boolean;
  enableTilt?: boolean;
  autoPlay?: boolean;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export default function HyperFramesAdStage({
  payload,
  onRatioChange,
  compact = false,
  showExport = true,
  showRatioControls = true,
  enableTilt = true,
  autoPlay = true,
}: HyperFramesAdStageProps) {
  const spec = useMemo(() => getTemplateSpec(payload.templateId), [payload.templateId]);
  const dims = RATIO_DIMENSIONS[payload.ratio] ?? RATIO_DIMENSIONS["9:16"];
  const duration = spec.durationSec || 10;
  const accent = /^#[0-9a-fA-F]{6}$/.test(payload.accentColor || "")
    ? payload.accentColor
    : spec.accent;
  const isLightTemplate = spec.id === "editorial-manychat";

  const [playing, setPlaying] = useState(autoPlay);
  const [timeSec, setTimeSec] = useState(0.65);
  const [failedImgUrl, setFailedImgUrl] = useState<string>("");
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 25 });
  const playingRef = useRef(autoPlay);
  const timeRef = useRef(0.65);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    let rafId = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      if (playingRef.current && !document.hidden) {
        const next = (timeRef.current + dt) % duration;
        timeRef.current = next;
        setTimeSec(next);
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [duration]);

  const seek = (sec: number) => {
    const clamped = Math.max(0, Math.min(duration - 0.01, sec));
    timeRef.current = clamped;
    setTimeSec(clamped);
  };

  const handleExportHtml = () => {
    const html = buildHyperFramesHtml(payload);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (payload.brandName || "nova")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    a.href = url;
    a.download = `nova-${slug || "ad"}-${payload.templateId}-${payload.ratio.replace(":", "x")}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Compute active beat index (0..3) and local beat progress
  const activeBeatIdx = Math.max(
    0,
    spec.beats.findIndex((b, idx) =>
      idx === spec.beats.length - 1
        ? timeSec >= b.start
        : timeSec >= b.start && timeSec < b.end,
    ),
  );
  const beat = spec.beats[activeBeatIdx] ?? spec.beats[0];
  const localT = clamp01((timeSec - beat.start) / Math.max(0.2, beat.end - beat.start));
  const enter = easeOutExpo(localT * 2.4);
  const pop = easeOutBack(localT * 2.1);
  const exitFade = localT > 0.88 && activeBeatIdx < 3 ? clamp01((1 - localT) / 0.12) : 1;
  const frameNum = Math.min(duration * 30, Math.floor(timeSec * 30));

  const validImg =
    payload.imageUrl &&
    /^https?:\/\//i.test(payload.imageUrl) &&
    failedImgUrl !== payload.imageUrl;

  const bullets = (
    payload.bullets.length > 0
      ? payload.bullets
      : [
          "Real product visuals — zero distortion",
          "Crisp kinetic type rendered at 30fps",
          "Uploaded strictly as PAUSED Meta draft",
        ]
  ).slice(0, 3);

  const stageAspectClass =
    payload.ratio === "9:16"
      ? compact
        ? "aspect-[9/16] max-w-[230px]"
        : "aspect-[9/16] max-w-[345px]"
      : payload.ratio === "4:5"
        ? compact
          ? "aspect-[4/5] max-w-[260px]"
          : "aspect-[4/5] max-w-[390px]"
        : compact
          ? "aspect-square max-w-[270px]"
          : "aspect-square max-w-[420px]";

  // Editorial Manychat alternates warm paper & obsidian surfaces per beat
  const surfaceBg =
    spec.id === "editorial-manychat"
      ? activeBeatIdx % 2 === 0
        ? "#F5F5F0"
        : "#050505"
      : spec.surface;
  const inkColor =
    spec.id === "editorial-manychat"
      ? activeBeatIdx % 2 === 0
        ? "#050505"
        : "#F5F5F0"
      : spec.ink;
  const mutedColor =
    spec.id === "editorial-manychat"
      ? activeBeatIdx % 2 === 0
        ? "#474B47"
        : "#A3A8A2"
      : "#A3A8A2";
  const cardSurface =
    spec.id === "editorial-manychat"
      ? activeBeatIdx % 2 === 0
        ? "#FFFFFF"
        : "#121412"
      : spec.secondarySurface;
  const cardBorder =
    spec.id === "editorial-manychat" && activeBeatIdx % 2 === 0
      ? "rgba(5,5,5,0.18)"
      : "rgba(255,255,255,0.14)";

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enableTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - ny) * 10,
      ry: (nx - 0.5) * 12,
      gx: nx * 100,
      gy: ny * 100,
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 25 });

  return (
    <div className="flex w-full flex-col items-center">
      {/* Ratio switcher & telemetry header */}
      {showRatioControls && !compact && (
        <div className="mb-3 flex w-full max-w-[420px] flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-[#0A0B0A]/90 p-1 backdrop-blur">
            {(["9:16", "4:5", "1:1"] as AspectRatio[]).map((r) => {
              const active = payload.ratio === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => onRatioChange?.(r)}
                  className={[
                    "cursor-pointer rounded-full px-3 py-1 font-mono text-[11px] font-bold tracking-wider transition",
                    active
                      ? "bg-[#D7FF00] text-[#050505]"
                      : "text-[#F5F5F0]/60 hover:text-[#F5F5F0]",
                  ].join(" ")}
                >
                  {r}
                </button>
              );
            })}
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#F5F5F0]/50">
            {dims.width}×{dims.height} · 30FPS
          </span>
        </div>
      )}

      {/* 3D Perspective Stage Wrapper */}
      <div
        className={`relative w-full transition-all duration-500 ${stageAspectClass}`}
        style={{ perspective: "1200px" }}
        onPointerMove={onPointerMove}
        onPointerLeave={resetTilt}
      >
        {/* Outer floating halo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 rounded-[36px] opacity-40 blur-2xl transition-colors duration-500"
          style={{
            background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, ${accent}40, transparent 68%)`,
          }}
        />

        {/* Tilted Bezel Phone / Ad Frame */}
        <div
          className="relative h-full w-full overflow-hidden rounded-[26px] border-2 shadow-[0_32px_90px_rgba(0,0,0,0.75)] transition-transform duration-150 ease-out"
          style={{
            backgroundColor: surfaceBg,
            color: inkColor,
            borderColor: `${accent}66`,
            transform: enableTilt
              ? `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`
              : undefined,
            transformStyle: "preserve-3d",
          }}
        >
          {/* Specular pointer sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 opacity-25 mix-blend-screen"
            style={{
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.35), transparent 45%)`,
            }}
          />

          {/* Architectural hairline grid inside composition */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `linear-gradient(${isLightTemplate && activeBeatIdx % 2 === 0 ? "rgba(5,5,5,0.06)" : "rgba(255,255,255,0.055)"} 1px, transparent 1px), linear-gradient(90deg, ${isLightTemplate && activeBeatIdx % 2 === 0 ? "rgba(5,5,5,0.06)" : "rgba(255,255,255,0.055)"} 1px, transparent 1px)`,
              backgroundSize: "28px 28px",
            }}
          />

          {/* Ambient corner accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full blur-3xl transition-all duration-500"
            style={{ backgroundColor: `${accent}33` }}
          />

          {/* Top Bar */}
          <div className="relative z-20 flex items-center justify-between px-4 pt-4">
            <div
              className="inline-flex items-center gap-2 rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em]"
              style={{
                backgroundColor:
                  isLightTemplate && activeBeatIdx % 2 === 0
                    ? "#050505"
                    : "rgba(255,255,255,0.08)",
                color:
                  isLightTemplate && activeBeatIdx % 2 === 0 ? "#F5F5F0" : inkColor,
                borderColor: cardBorder,
              }}
            >
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: accent }}
              />
              <span className="max-w-[115px] truncate">{payload.brandName}</span>
            </div>

            <span
              className="rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.14em]"
              style={{ color: mutedColor }}
            >
              {beat.label}
            </span>
          </div>

          {/* Template-specific urgency / flash marquee strip */}
          {(spec.id === "urgency-launch" || spec.id === "price-drop-flash") && (
            <div
              className="relative z-10 mt-2.5 overflow-hidden py-1 font-mono text-[9px] font-black uppercase tracking-[0.2em] text-[#050505]"
              style={{ backgroundColor: accent }}
            >
              <div
                className="flex w-max gap-5 whitespace-nowrap"
                style={{ transform: `translateX(${-((timeSec * 44) % 180)}px)` }}
              >
                {Array.from({ length: 6 }).map((_, i) => (
                  <span key={i}>
                    ✦ {payload.offerBadge || spec.tag} · {payload.priceLabel || payload.domain}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* MAIN SCENE CONTENT (4 choreographed beats) */}
          <div
            className="relative z-10 flex h-[calc(100%-64px)] flex-col justify-center px-5 pb-6"
            style={{ opacity: exitFade }}
          >
            {/* BEAT 0: HOOK */}
            {activeBeatIdx === 0 && (
              <div>
                {spec.id === "before-after-split" ? (
                  <div className="space-y-3">
                    <div
                      className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/12 p-3.5"
                      style={{
                        transform: `translateY(${(1 - enter) * -18}px)`,
                      }}
                    >
                      <div className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-[#EF4444]">
                        BEFORE · AD FATIGUE
                      </div>
                      <p className="mt-1 text-xs font-semibold text-[#F5F5F0]/80">
                        Stale static banners & warped AI labels driving up CPA.
                      </p>
                    </div>
                    <div
                      className="h-1 w-full rounded-full"
                      style={{
                        backgroundColor: accent,
                        transform: `scaleX(${enter})`,
                        transformOrigin: "left",
                      }}
                    />
                    <div
                      className="rounded-2xl border p-4"
                      style={{
                        backgroundColor: cardSurface,
                        borderColor: accent,
                        transform: `translateY(${(1 - enter) * 20}px)`,
                      }}
                    >
                      <div
                        className="font-mono text-[9px] font-black uppercase tracking-[0.18em]"
                        style={{ color: accent }}
                      >
                        AFTER · {payload.brandName}
                      </div>
                      <h3 className="mt-1.5 font-display text-2xl font-extrabold leading-[1.02] tracking-tight">
                        {payload.hookHeadline}
                      </h3>
                    </div>
                  </div>
                ) : spec.id === "verified-proof" ? (
                  <div>
                    <div
                      className="font-mono text-[10px] font-bold uppercase tracking-[0.2em]"
                      style={{ color: accent }}
                    >
                      {payload.proofMetricLabel}
                    </div>
                    <div
                      className="mt-1 font-mono text-6xl font-black leading-none tracking-tighter"
                      style={{
                        color: accent,
                        transform: `scale(${0.82 + pop * 0.18})`,
                        transformOrigin: "left center",
                      }}
                    >
                      {payload.proofMetricValue}
                    </div>
                    <h3
                      className="mt-4 font-display text-2xl font-extrabold leading-[1.03] tracking-tight"
                      style={{ transform: `translateY(${(1 - enter) * 18}px)` }}
                    >
                      {payload.hookHeadline}
                    </h3>
                    <p className="mt-2.5 text-xs leading-relaxed" style={{ color: mutedColor }}>
                      {payload.subheadline}
                    </p>
                  </div>
                ) : spec.id === "metric-ticker" ? (
                  <div
                    className="relative overflow-hidden rounded-2xl border p-4 font-mono"
                    style={{
                      backgroundColor: cardSurface,
                      borderColor: `${accent}66`,
                      transform: `translateY(${(1 - enter) * 18}px)`,
                    }}
                  >
                    {/* Animated laser scan bar */}
                    <div
                      className="pointer-events-none absolute inset-x-0 h-0.5 opacity-80"
                      style={{
                        backgroundColor: accent,
                        top: `${(localT * 100).toFixed(1)}%`,
                        boxShadow: `0 0 12px ${accent}`,
                      }}
                    />
                    <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.16em]" style={{ color: accent }}>
                      <span>SPEC LEDGER</span>
                      <span>LIVE · {payload.domain}</span>
                    </div>
                    <div className="my-2.5 border-t border-dashed border-white/15" />
                    <h3 className="font-display text-xl font-extrabold leading-tight tracking-tight">
                      {payload.hookHeadline}
                    </h3>
                    <p className="mt-2 font-sans text-[11px] leading-relaxed" style={{ color: mutedColor }}>
                      {payload.subheadline}
                    </p>
                    <div className="mt-3 flex items-center justify-between rounded-lg bg-black/40 px-2.5 py-1.5 text-[10px]">
                      <span style={{ color: mutedColor }}>{payload.proofMetricLabel}</span>
                      <span className="font-bold" style={{ color: accent }}>
                        {payload.proofMetricValue}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div
                      className="inline-block rounded-lg px-2.5 py-1 font-mono text-[10px] font-black uppercase tracking-[0.14em] text-[#050505]"
                      style={{
                        backgroundColor: accent,
                        transform: `translateY(${(1 - pop) * 16}px) scale(${0.88 + pop * 0.12})`,
                      }}
                    >
                      {payload.offerBadge || spec.tag}
                    </div>
                    <h3
                      className={[
                        "mt-3.5 font-display font-extrabold leading-[0.98] tracking-[-0.03em]",
                        compact ? "text-xl" : payload.ratio === "1:1" ? "text-2xl" : "text-[30px]",
                      ].join(" ")}
                      style={{
                        transform: `translateY(${(1 - enter) * 26}px) scale(${0.95 + enter * 0.05})`,
                      }}
                    >
                      {payload.hookHeadline}
                    </h3>
                    <p
                      className="mt-3 text-xs leading-relaxed"
                      style={{
                        color: mutedColor,
                        opacity: clamp01((localT - 0.1) * 3),
                        transform: `translateY(${(1 - clamp01((localT - 0.1) * 3)) * 12}px)`,
                      }}
                    >
                      {payload.subheadline}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* BEAT 1: REAL PRODUCT HERO / PILLS */}
            {activeBeatIdx === 1 && (
              <div className="space-y-3">
                <div
                  className="relative overflow-hidden rounded-2xl border-2 p-2 shadow-2xl"
                  style={{
                    backgroundColor: cardSurface,
                    borderColor: accent,
                    height: compact ? "132px" : payload.ratio === "1:1" ? "168px" : "220px",
                    transform:
                      spec.id === "product-orbit-3d"
                        ? `perspective(600px) rotateY(${(-14 + localT * 26).toFixed(1)}deg) rotateX(6deg) scale(${(0.9 + enter * 0.1).toFixed(3)})`
                        : `scale(${(0.88 + enter * 0.12 + localT * 0.03).toFixed(3)}) rotate(${(-2.5 + localT * 3.5).toFixed(2)}deg)`,
                  }}
                >
                  {validImg ? (
                    <img
                      src={payload.imageUrl}
                      alt={payload.productTitle}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImgUrl(payload.imageUrl)}
                      className="h-full w-full rounded-xl object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full flex-col items-center justify-center rounded-xl p-4 text-center"
                      style={{
                        background: `radial-gradient(circle at 30% 20%, ${accent}2e, transparent 65%), ${surfaceBg}`,
                      }}
                    >
                      <span
                        className="font-mono text-[9px] font-bold uppercase tracking-[0.2em]"
                        style={{ color: accent }}
                      >
                        {payload.domain}
                      </span>
                      <span className="mt-1.5 font-display text-lg font-extrabold leading-tight">
                        {payload.productTitle}
                      </span>
                      <span
                        className="mt-2.5 rounded-full px-3 py-1 font-mono text-[10px] font-black text-[#050505]"
                        style={{ backgroundColor: accent }}
                      >
                        {payload.priceLabel || payload.offerBadge}
                      </span>
                    </div>
                  )}

                  {/* Floating callout pins for 3D Orbit template */}
                  {spec.id === "product-orbit-3d" && (
                    <>
                      <span
                        className="absolute left-3 top-3 rounded-full px-2 py-0.5 font-mono text-[8px] font-black text-[#050505]"
                        style={{ backgroundColor: accent, opacity: clamp01(localT * 3) }}
                      >
                        ● 1080P REAL ASSET
                      </span>
                      <span
                        className="absolute bottom-3 right-3 rounded-full bg-black/80 px-2 py-0.5 font-mono text-[8px] font-bold text-white"
                        style={{ opacity: clamp01((localT - 0.2) * 3) }}
                      >
                        GSAP 30FPS
                      </span>
                    </>
                  )}
                </div>

                <div
                  className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5"
                  style={{
                    backgroundColor: cardSurface,
                    borderColor: cardBorder,
                    transform: `translateY(${(1 - enter) * 16}px)`,
                  }}
                >
                  <div className="min-w-0">
                    <div className="truncate font-mono text-[9px] uppercase tracking-[0.14em]" style={{ color: mutedColor }}>
                      {payload.domain}
                    </div>
                    <div className="truncate text-xs font-extrabold">{payload.productTitle}</div>
                  </div>
                  <span
                    className="shrink-0 rounded-lg px-2.5 py-1 font-mono text-[10px] font-black text-[#050505]"
                    style={{ backgroundColor: accent }}
                  >
                    {payload.priceLabel || "LIVE"}
                  </span>
                </div>

                {spec.id === "editorial-manychat" && (
                  <div className="flex flex-wrap gap-1.5">
                    {["REAL PHOTOS", "GSAP MOTION", "PAUSED DRAFT"].map((kw, i) => (
                      <span
                        key={kw}
                        className="rounded-full px-2.5 py-0.5 font-mono text-[9px] font-black uppercase"
                        style={{
                          backgroundColor: Math.floor(localT * 3) === i ? accent : "rgba(255,255,255,0.1)",
                          color: Math.floor(localT * 3) === i ? "#050505" : "#F5F5F0",
                        }}
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* BEAT 2: PROOF & CHECKLIST BULLETS */}
            {activeBeatIdx === 2 && (
              <div className="space-y-2.5">
                <div
                  className="flex items-center justify-between gap-2 rounded-2xl p-3.5 text-[#050505]"
                  style={{
                    backgroundColor: accent,
                    transform: `scale(${(0.9 + pop * 0.1).toFixed(3)})`,
                  }}
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[9px] font-black uppercase tracking-[0.16em] opacity-80">
                      {payload.proofMetricLabel}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] font-bold leading-snug">
                      {payload.proofQuote}
                    </p>
                  </div>
                  <div className="shrink-0 font-mono text-2xl font-black leading-none">
                    {payload.proofMetricValue}
                  </div>
                </div>

                {bullets.map((line, idx) => {
                  const rowP = easeOutExpo(clamp01((localT - idx * 0.14) * 3));
                  return (
                    <div
                      key={`${idx}-${line}`}
                      className="flex items-center gap-2.5 rounded-xl border px-3 py-2"
                      style={{
                        backgroundColor: cardSurface,
                        borderColor: cardBorder,
                        opacity: rowP,
                        transform: `translateX(${((1 - rowP) * -22).toFixed(1)}px)`,
                      }}
                    >
                      <span
                        className="grid h-5 w-5 shrink-0 place-items-center rounded-md text-[10px] font-black text-[#050505]"
                        style={{ backgroundColor: accent }}
                      >
                        ✓
                      </span>
                      <span className="line-clamp-2 text-[11px] font-semibold leading-snug">
                        {line}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* BEAT 3: CTA END CARD */}
            {activeBeatIdx === 3 && (
              <div className="flex flex-col items-center text-center">
                <div
                  className="font-mono text-[10px] font-bold uppercase tracking-[0.2em]"
                  style={{ color: accent, opacity: enter }}
                >
                  {payload.brandName} · {payload.domain}
                </div>
                <h3
                  className="mt-2.5 font-display text-2xl font-extrabold leading-[1.03] tracking-tight"
                  style={{ transform: `scale(${(0.9 + enter * 0.1).toFixed(3)})` }}
                >
                  {payload.productTitle}
                </h3>
                <div
                  className="mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-black uppercase tracking-[0.12em] text-[#050505]"
                  style={{
                    backgroundColor: accent,
                    boxShadow: `5px 5px 0 ${isLightTemplate && activeBeatIdx % 2 === 0 ? "#050505" : "#F5F5F0"}`,
                    transform: `scale(${(0.86 + pop * 0.14 + Math.sin(localT * Math.PI * 2) * 0.025).toFixed(3)})`,
                  }}
                >
                  <span>{payload.ctaText}</span>
                  <span>→</span>
                </div>
                <div className="mt-4 font-mono text-[10px]" style={{ color: mutedColor }}>
                  {payload.priceLabel || payload.offerBadge}
                </div>
              </div>
            )}
          </div>

          {/* Bottom live progress bar */}
          <div className="absolute bottom-0 left-0 right-0 z-20 h-1.5 bg-white/10">
            <div
              className="h-full"
              style={{
                width: `${((timeSec / duration) * 100).toFixed(2)}%`,
                backgroundColor: accent,
              }}
            />
          </div>
        </div>
      </div>

      {/* Interactive Timeline Scrubber + Controls */}
      {!compact && (
        <div className="mt-4 w-full max-w-[420px] rounded-2xl border border-white/10 bg-[#0A0B0A]/90 p-3 backdrop-blur">
          {/* 4-Beat segment pills */}
          <div className="grid grid-cols-4 gap-1.5">
            {spec.beats.map((b, idx) => {
              const active = idx === activeBeatIdx;
              return (
                <button
                  key={b.label}
                  type="button"
                  onClick={() => seek(b.start + 0.35)}
                  className={[
                    "cursor-pointer rounded-lg border px-2 py-1.5 text-left transition",
                    active
                      ? "border-[#D7FF00]/70 bg-[#D7FF00]/12 text-[#D7FF00]"
                      : "border-white/8 bg-white/[0.02] text-[#F5F5F0]/50 hover:border-white/20 hover:text-[#F5F5F0]",
                  ].join(" ")}
                >
                  <div className="font-mono text-[9px] font-bold tracking-[0.12em]">
                    0{idx + 1} {b.label}
                  </div>
                  <div className="font-mono text-[8px] opacity-70">
                    {b.start.toFixed(1)}–{b.end.toFixed(1)}s
                  </div>
                </button>
              );
            })}
          </div>

          {/* Range scrubber */}
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? "Pause motion preview" : "Play motion preview"}
              className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg bg-[#D7FF00] text-[#050505] transition hover:bg-[#c7ef00]"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => seek(0)}
              aria-label="Restart preview"
              className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-white/12 bg-white/[0.03] text-[#F5F5F0]/75 transition hover:border-white/30 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={0}
              max={duration}
              step={0.05}
              value={timeSec}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Timeline scrubber"
              className="h-1.5 flex-1 cursor-pointer accent-[#D7FF00]"
            />
            <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#F5F5F0]/65">
              {timeSec.toFixed(2)}s
            </span>
          </div>

          {/* Frame counter + Standalone GSAP HTML export */}
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/8 pt-2.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#F5F5F0]/45">
              <Sparkles className="h-3 w-3 text-[#D7FF00]" />
              <span>
                F{String(frameNum).padStart(3, "0")}/{duration * 30} · {spec.name}
              </span>
            </div>
            {showExport && (
              <button
                type="button"
                onClick={handleExportHtml}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D7FF00]/40 bg-[#D7FF00]/10 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D7FF00] transition hover:bg-[#D7FF00] hover:text-[#050505]"
              >
                <Download className="h-3 w-3" />
                Export HTML
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
