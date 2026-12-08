"use client";

import { useState } from "react";
import { Activity, Film, Globe, ShieldCheck } from "lucide-react";

interface PipelineLayer {
  index: string;
  title: string;
  subtitle: string;
  accent: string;
  tag: string;
  icon: "globe" | "activity" | "film" | "shield";
  bullets: string[];
  contract: string;
}

const LAYERS: PipelineLayer[] = [
  {
    index: "01",
    title: "Catalog & URL Ingest",
    subtitle: "Shopify GraphQL OAuth + SSRF-safe public URL scraper.",
    accent: "#38BDF8",
    tag: "REAL ASSETS ONLY",
    icon: "globe",
    bullets: [
      "Extracts real OG images, JSON-LD product schema & live prices",
      "Syncs active Shopify SKUs via encrypted OAuth tokens (AES-256-GCM)",
      "Blocks loopback, RFC1918, CGNAT & cloud metadata endpoints",
    ],
    contract: `POST /api/ad-engine/scan\n→ { readinessScore: 92, grade: "A+", images: [...], priceLabel: "$12/mo" }`,
  },
  {
    index: "02",
    title: "Meta Fatigue Radar + Llama 3.3",
    subtitle: "Deterministic 0–100 burnout scoring paired with 5 fresh hooks.",
    accent: "#F59E0B",
    tag: "DAILY SWEEP",
    icon: "activity",
    bullets: [
      "Scores frequency, CTR drop, ROAS decay & spend weight from 0 to 100",
      "Works via Meta Marketing API OAuth or instant Ads Manager CSV",
      "Writes 5 TOF/MOF/BOF hooks via Cloudflare Workers AI (Llama 3.3 70B)",
    ],
    contract: `evaluateAdFatigue({ freq: 4.3, ctr: 0.72, prevCtr: 1.41, roas: 1.35 })\n→ { score: 86, level: "critical", action: "Queue 3 fresh hooks" }`,
  },
  {
    index: "03",
    title: "HyperFrames + GSAP Cloud Render",
    subtitle: "Deterministic 30fps browser composition encoded to H.264 MP4.",
    accent: "#D7FF00",
    tag: "ZERO GPU TAX",
    icon: "film",
    bullets: [
      "Every frame sought cleanly via window.__hfSeek(t) @ 30fps",
      "Headless Playwright Chromium + FFmpeg on isolated cloud runners",
      "Uploads zero-egress 9:16, 4:5 & 1:1 MP4s straight to Cloudflare R2",
    ],
    contract: `window.__hfSeek(frame / 30)  // 300 deterministic frames @ 1080×1920\n→ r2://users/{uid}/ad-engine/{jobId}.mp4`,
  },
  {
    index: "04",
    title: "PAUSED Draft Meta Upload",
    subtitle: "Hard-locked server-side safety guard before any dollar moves.",
    accent: "#10B981",
    tag: "SPEND PROTECTED",
    icon: "shield",
    bullets: [
      "Upload API strictly rejects any non-PAUSED status parameter",
      "Pushes rendered video + creative straight into Ads Manager drafts",
      "Human media buyers keep 100% final approval over budget & launch",
    ],
    contract: `POST /v21.0/act_{id}/ads\n{ status: "PAUSED" } // server-enforced constant — never ACTIVE`,
  },
];

function LayerIcon({ icon, color }: { icon: PipelineLayer["icon"]; color: string }) {
  const cls = "h-5 w-5";
  if (icon === "globe") return <Globe className={cls} style={{ color }} />;
  if (icon === "activity") return <Activity className={cls} style={{ color }} />;
  if (icon === "film") return <Film className={cls} style={{ color }} />;
  return <ShieldCheck className={cls} style={{ color }} />;
}

export default function AdPipeline3D() {
  const [active, setActive] = useState(2);
  const current = LAYERS[active] ?? LAYERS[0];

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
      {/* Left: Isometric 3D Exploded Layer Stack */}
      <div className="relative flex min-h-[380px] items-center justify-center rounded-3xl border border-white/10 bg-[#080908] p-6 sm:min-h-[450px] overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 50% 50%, rgba(215,255,0,0.09), transparent 62%), linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
            backgroundSize: "100% 100%, 36px 36px, 36px 36px",
          }}
        />

        {/* Desktop true 3D isometric stack */}
        <div
          className="relative hidden h-[330px] w-[360px] sm:block"
          style={{ perspective: "1300px" }}
        >
          {LAYERS.map((layer, idx) => {
            const isSelected = idx === active;
            const offsetZ = (3 - idx) * 62 + (isSelected ? 26 : 0);
            const offsetY = idx * 46 - 48 + (isSelected ? -16 : 0);
            return (
              <button
                key={layer.index}
                type="button"
                onClick={() => setActive(idx)}
                onMouseEnter={() => setActive(idx)}
                style={{
                  transform: `translate3d(${isSelected ? 18 : 0}px, ${offsetY}px, ${offsetZ}px) rotateX(50deg) rotateZ(-26deg)`,
                  zIndex: 10 + (isSelected ? 20 : 4 - idx),
                  borderColor: isSelected ? layer.accent : "rgba(255,255,255,0.14)",
                  boxShadow: isSelected
                    ? `0 24px 60px rgba(0,0,0,0.85), 0 0 32px ${layer.accent}35`
                    : "0 18px 36px rgba(0,0,0,0.65)",
                }}
                className="absolute left-6 top-16 flex h-[175px] w-[300px] cursor-pointer flex-col justify-between rounded-2xl border-2 bg-[#0C0E0C]/95 p-5 text-left transition-all duration-500 ease-out"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="rounded-md px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-[0.18em] text-[#050505]"
                    style={{ backgroundColor: layer.accent }}
                  >
                    LAYER {layer.index}
                  </span>
                  <span className="font-mono text-[10px] tracking-[0.16em] text-[#F5F5F0]/55">
                    {layer.tag}
                  </span>
                </div>
                <div>
                  <div className="font-display text-xl font-extrabold text-[#F5F5F0]">
                    {layer.title}
                  </div>
                  <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full transition-all duration-500"
                      style={{
                        width: isSelected ? "100%" : "28%",
                        backgroundColor: layer.accent,
                      }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Mobile clean stacked selector */}
        <div className="relative z-10 grid w-full gap-2.5 sm:hidden">
          {LAYERS.map((layer, idx) => {
            const isSelected = idx === active;
            return (
              <button
                key={layer.index}
                type="button"
                onClick={() => setActive(idx)}
                className="flex items-center justify-between rounded-2xl border p-4 text-left transition"
                style={{
                  borderColor: isSelected ? layer.accent : "rgba(255,255,255,0.12)",
                  backgroundColor: isSelected ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.02)",
                }}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="rounded-md px-2 py-1 font-mono text-[10px] font-black text-[#050505]"
                    style={{ backgroundColor: layer.accent }}
                  >
                    {layer.index}
                  </span>
                  <span className="font-display text-sm font-bold text-[#F5F5F0]">
                    {layer.title}
                  </span>
                </div>
                <span className="font-mono text-[9px] text-[#F5F5F0]/45">{layer.tag}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Live Selected Layer Inspector */}
      <div className="rounded-3xl border border-white/10 bg-[#0A0B0A] p-7 md:p-8">
        <div className="flex flex-wrap items-center gap-2">
          {LAYERS.map((layer, idx) => (
            <button
              key={layer.index}
              type="button"
              onClick={() => setActive(idx)}
              className="cursor-pointer rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition"
              style={{
                borderColor: idx === active ? layer.accent : "rgba(255,255,255,0.12)",
                backgroundColor: idx === active ? `${layer.accent}1f` : "transparent",
                color: idx === active ? layer.accent : "rgba(245,245,240,0.5)",
              }}
            >
              {layer.index} · {layer.tag}
            </button>
          ))}
        </div>

        <div className="mt-6 flex items-center gap-3">
          <div
            className="grid h-11 w-11 place-items-center rounded-2xl border"
            style={{
              borderColor: `${current.accent}55`,
              backgroundColor: `${current.accent}15`,
            }}
          >
            <LayerIcon icon={current.icon} color={current.accent} />
          </div>
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em]" style={{ color: current.accent }}>
              STAGE {current.index} OF 04
            </p>
            <h3 className="font-display text-2xl font-extrabold tracking-tight text-[#F5F5F0]">
              {current.title}
            </h3>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#F5F5F0]/65">{current.subtitle}</p>

        <ul className="mt-5 space-y-3">
          {current.bullets.map((b) => (
            <li key={b} className="flex items-start gap-2.5 text-sm text-[#F5F5F0]/85">
              <span
                className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: current.accent }}
              />
              <span>{b}</span>
            </li>
          ))}
        </ul>

        <pre className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-[#050505] p-4 font-mono text-[11px] leading-relaxed text-[#F5F5F0]/80">
          <code>{current.contract}</code>
        </pre>
      </div>
    </div>
  );
}
