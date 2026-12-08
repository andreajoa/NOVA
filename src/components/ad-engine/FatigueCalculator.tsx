"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { evaluateAdFatigue } from "@/lib/ad-engine/fatigue";

const LEVEL_META = {
  healthy: { label: "HEALTHY", color: "#10B981", bg: "rgba(16,185,129,0.14)" },
  watch: { label: "WATCH", color: "#F59E0B", bg: "rgba(245,158,11,0.14)" },
  fatigued: { label: "FATIGUED", color: "#FB923C", bg: "rgba(251,146,60,0.14)" },
  critical: { label: "CRITICAL", color: "#EF4444", bg: "rgba(239,68,68,0.14)" },
} as const;

export default function FatigueCalculator() {
  const [spendUsd, setSpendUsd] = useState(1400);
  const [frequency, setFrequency] = useState(3.6);
  const [ctrDropPct, setCtrDropPct] = useState(24);
  const [roasDropPct, setRoasDropPct] = useState(20);
  const [variantsPerMonth, setVariantsPerMonth] = useState(80);

  const baselineCtr = 1.6;
  const baselineRoas = 2.8;
  const currentCtr = Number((baselineCtr * (1 - ctrDropPct / 100)).toFixed(2));
  const currentRoas = Number((baselineRoas * (1 - roasDropPct / 100)).toFixed(2));

  const evaluation = useMemo(
    () =>
      evaluateAdFatigue({
        spendUsd,
        impressions: Math.round(spendUsd * 65),
        ctrPct: currentCtr,
        prevCtrPct: baselineCtr,
        frequency,
        roas: currentRoas,
        prevRoas: baselineRoas,
      }),
    [spendUsd, currentCtr, frequency, currentRoas],
  );

  const meta = LEVEL_META[evaluation.level];
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - evaluation.score / 100);

  const recommendedNovaCost =
    variantsPerMonth <= 40 ? 99 : variantsPerMonth <= 200 ? 249 : 499;
  const recommendedPlanName =
    variantsPerMonth <= 40 ? "Starter" : variantsPerMonth <= 200 ? "Growth" : "Scale";
  const freelanceEstimate = variantsPerMonth * 75;
  const gpuVideoEstimate = Math.round(variantsPerMonth * 3.8 * 1.4); // retries + multi-ratio
  const maxBar = Math.max(freelanceEstimate, gpuVideoEstimate, recommendedNovaCost, 500);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
      {/* Left: Tactile Sliders */}
      <div className="rounded-3xl border border-white/10 bg-[#0A0B0A] p-6 md:p-8">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#D7FF00]">
            LIVE FATIGUE RUBRIC
          </span>
          <span className="font-mono text-[10px] text-[#F5F5F0]/45">
            SAME ENGINE AS /DASHBOARD/AD-ENGINE
          </span>
        </div>

        <div className="mt-6 space-y-5">
          <div>
            <div className="mb-2 flex justify-between text-xs font-semibold">
              <span className="text-[#F5F5F0]/75">7-day ad spend</span>
              <span className="font-mono tabular-nums text-[#F5F5F0]">
                ${spendUsd.toLocaleString("en-US")}
              </span>
            </div>
            <input
              type="range"
              min={100}
              max={10000}
              step={100}
              value={spendUsd}
              onChange={(e) => setSpendUsd(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-[#D7FF00]"
            />
          </div>

          <div>
            <div className="mb-2 flex justify-between text-xs font-semibold">
              <span className="text-[#F5F5F0]/75">Meta ad frequency (repeat views)</span>
              <span className="font-mono tabular-nums text-[#F5F5F0]">
                {frequency.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={1.0}
              max={6.5}
              step={0.1}
              value={frequency}
              onChange={(e) => setFrequency(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-[#D7FF00]"
            />
          </div>

          <div>
            <div className="mb-2 flex justify-between text-xs font-semibold">
              <span className="text-[#F5F5F0]/75">
                CTR drop vs baseline ({baselineCtr.toFixed(1)}% → {currentCtr.toFixed(2)}%)
              </span>
              <span className="font-mono tabular-nums text-[#F5F5F0]">-{ctrDropPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={60}
              step={2}
              value={ctrDropPct}
              onChange={(e) => setCtrDropPct(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-[#D7FF00]"
            />
          </div>

          <div>
            <div className="mb-2 flex justify-between text-xs font-semibold">
              <span className="text-[#F5F5F0]/75">
                ROAS drop vs baseline ({baselineRoas.toFixed(1)}× → {currentRoas.toFixed(2)}×)
              </span>
              <span className="font-mono tabular-nums text-[#F5F5F0]">-{roasDropPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={55}
              step={2}
              value={roasDropPct}
              onChange={(e) => setRoasDropPct(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-[#D7FF00]"
            />
          </div>

          <div className="border-t border-white/10 pt-4">
            <div className="mb-2 flex justify-between text-xs font-semibold">
              <span className="text-[#F5F5F0]/75">Motion ad variants rendered / month</span>
              <span className="font-mono tabular-nums text-[#D7FF00]">
                {variantsPerMonth} MP4s
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={400}
              step={5}
              value={variantsPerMonth}
              onChange={(e) => setVariantsPerMonth(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-[#D7FF00]"
            />
          </div>
        </div>
      </div>

      {/* Right: SVG Gauge + Production Cost Delta */}
      <div className="flex flex-col justify-between gap-6 rounded-3xl border border-white/10 bg-[#0A0B0A] p-6 md:p-8">
        <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
          <div className="relative grid h-36 w-36 shrink-0 place-items-center">
            <svg className="h-36 w-36 -rotate-90" viewBox="0 0 140 140" aria-hidden="true">
              <circle
                cx="70"
                cy="70"
                r={radius}
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="12"
                fill="none"
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                stroke={meta.color}
                strokeWidth="12"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                style={{ transition: "stroke-dashoffset 0.35s ease, stroke 0.35s ease" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-4xl font-black tabular-nums text-[#F5F5F0]">
                {evaluation.score}
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#F5F5F0]/45">
                / 100 RISK
              </span>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <span
              className="inline-block rounded-full px-3 py-1 font-mono text-[10px] font-black uppercase tracking-[0.16em]"
              style={{ color: meta.color, backgroundColor: meta.bg }}
            >
              ● {meta.label}
            </span>
            <p className="mt-3 text-sm font-semibold leading-snug text-[#F5F5F0]">
              {evaluation.recommendation}
            </p>
            <ul className="mt-2.5 space-y-1 text-xs text-[#F5F5F0]/55">
              {evaluation.reasons.map((r) => (
                <li key={r}>· {r}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Monthly Cost Comparison Bars */}
        <div className="rounded-2xl border border-white/10 bg-[#050505] p-5">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#F5F5F0]/50">
            EST. MONTHLY COST FOR {variantsPerMonth} VARIANTS (9:16 + 4:5 + 1:1)
          </div>

          <div className="mt-4 space-y-3.5 text-xs">
            <div>
              <div className="mb-1 flex justify-between">
                <span className="text-[#F5F5F0]/60">Freelance After Effects (~$75/variant)</span>
                <span className="font-mono font-bold text-[#F5F5F0]/75">
                  ${freelanceEstimate.toLocaleString("en-US")}/mo
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/8">
                <div
                  className="h-full rounded-full bg-white/30 transition-all duration-300"
                  style={{ width: `${Math.max(6, (freelanceEstimate / maxBar) * 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between">
                <span className="text-[#F5F5F0]/60">GPU Diffusion AI Video + Rerolls</span>
                <span className="font-mono font-bold text-[#F59E0B]">
                  ~${gpuVideoEstimate.toLocaleString("en-US")}/mo
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/8">
                <div
                  className="h-full rounded-full bg-[#F59E0B] transition-all duration-300"
                  style={{ width: `${Math.max(8, (gpuVideoEstimate / maxBar) * 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between">
                <span className="font-bold text-[#D7FF00]">
                  NOVA {recommendedPlanName} (HyperFrames Cloud)
                </span>
                <span className="font-mono font-black text-[#D7FF00]">
                  ${recommendedNovaCost}/mo
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/8">
                <div
                  className="h-full rounded-full bg-[#D7FF00] transition-all duration-300"
                  style={{ width: `${Math.max(8, (recommendedNovaCost / maxBar) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3.5">
            <span className="text-[11px] text-[#F5F5F0]/50">
              Modeled estimate · Real CSV scoring inside workspace
            </span>
            <Link
              href="/dashboard/ad-engine"
              className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#D7FF00] no-underline hover:underline"
            >
              Import Meta CSV →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
