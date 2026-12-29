import type { AspectRatio, MotionAdPayload, MotionTemplateSpec, TemplateId } from "./types";

export const RATIO_DIMENSIONS: Record<AspectRatio, { width: number; height: number; label: string; placement: string }> = {
  "9:16": { width: 1080, height: 1920, label: "9:16 Vertical", placement: "Reels · Stories · TikTok" },
  "4:5": { width: 1080, height: 1350, label: "4:5 Portrait", placement: "Meta Feed (IG & FB)" },
  "1:1": { width: 1080, height: 1080, label: "1:1 Square", placement: "Carousel · Advantage+" },
};

export const MOTION_TEMPLATES: MotionTemplateSpec[] = [
  {
    id: "kinetic-hook",
    name: "Kinetic Hook Slam",
    tag: "FAST SCROLL-STOP",
    funnelStage: "TOF Cold",
    durationSec: 10,
    summary: "Oversized acid-lime kinetic type bursts behind a sharp framed product shot, flipping into 3 benefit ticks and a locked CTA bar.",
    beats: [
      { label: "HOOK", start: 0, end: 2.5, role: "Pattern-interrupt typographic slam" },
      { label: "PRODUCT", start: 2.5, end: 5.5, role: "Real image zoom + offer badge" },
      { label: "PROOF", start: 5.5, end: 8.0, role: "3 crisp checkmark benefits" },
      { label: "CTA", start: 8.0, end: 10.0, role: "High-contrast swipe-up end card" },
    ],
    accent: "#D7FF00",
    surface: "#050505",
    secondarySurface: "#111311",
    ink: "#F5F5F0",
    ratios: ["9:16", "4:5", "1:1"],
  },
  {
    id: "price-drop-flash",
    name: "Price Anchor Flash",
    tag: "DIRECT OFFER",
    funnelStage: "BOF Retargeting",
    durationSec: 10,
    summary: "High-contrast Swiss ticker strip + crisp offer box engineered for Meta Advantage+ shopping campaigns and seasonal promos.",
    beats: [
      { label: "FLASH", start: 0, end: 2.2, role: "Offer pill drop + price counter" },
      { label: "HERO", start: 2.2, end: 5.6, role: "Tilted product frame reveal" },
      { label: "VALUE", start: 5.6, end: 8.1, role: "Live savings comparison bar" },
      { label: "CTA", start: 8.1, end: 10.0, role: "Urgency action button lockup" },
    ],
    accent: "#F59E0B",
    surface: "#090806",
    secondarySurface: "#17140E",
    ink: "#FBF9F4",
    ratios: ["9:16", "4:5", "1:1"],
  },
  {
    id: "verified-proof",
    name: "Floating Proof Card",
    tag: "AUTHORITY · ROI",
    funnelStage: "MOF Proof",
    durationSec: 10,
    summary: "Editorial light-to-dark shift spotlighting a real verified product metric or quote flying over sharp product frames.",
    beats: [
      { label: "METRIC", start: 0, end: 2.6, role: "Giant tabular KPI count-up" },
      { label: "QUOTE", start: 2.6, end: 5.6, role: "Floating proof callout card" },
      { label: "DEMO", start: 5.6, end: 8.1, role: "Real product + 3 proof points" },
      { label: "CTA", start: 8.1, end: 10.0, role: "Domain & offer end slate" },
    ],
    accent: "#10B981",
    surface: "#050B09",
    secondarySurface: "#0D1A15",
    ink: "#F2F7F5",
    ratios: ["9:16", "4:5", "1:1"],
  },
  {
    id: "before-after-split",
    name: "Split Problem / Fix",
    tag: "COMPARISON",
    funnelStage: "MOF Proof",
    durationSec: 10,
    summary: "Razor-sharp dual-pane split wipe contrasting the customer's old bottleneck on top against your live solution underneath.",
    beats: [
      { label: "PAIN", start: 0, end: 2.5, role: "Old workflow red-bar friction" },
      { label: "WIPE", start: 2.5, end: 5.4, role: "Diagonal lime shutter wipe" },
      { label: "SOLUTION", start: 5.4, end: 8.0, role: "Product preview + speed delta" },
      { label: "CTA", start: 8.0, end: 10.0, role: "Direct switch invitation" },
    ],
    accent: "#D7FF00",
    surface: "#080909",
    secondarySurface: "#141616",
    ink: "#F5F5F0",
    ratios: ["9:16", "4:5", "1:1"],
  },
  {
    id: "product-orbit-3d",
    name: "3D Isometric Orbit",
    tag: "PREMIUM SHOWCASE",
    funnelStage: "TOF Cold",
    durationSec: 10,
    summary: "Perspective-tilted product card with floating callout pins, architectural gridlines, and smooth cubic camera push.",
    beats: [
      { label: "ORBIT", start: 0, end: 2.8, role: "3D plane sweep onto canvas" },
      { label: "PINS", start: 2.8, end: 5.8, role: "3 callout spec pins pop in" },
      { label: "PRICE", start: 5.8, end: 8.2, role: "Crisp pricing badge glide" },
      { label: "CTA", start: 8.2, end: 10.0, role: "Minimalist studio lockup" },
    ],
    accent: "#38BDF8",
    surface: "#05080D",
    secondarySurface: "#0D1521",
    ink: "#F1F5F9",
    ratios: ["9:16", "4:5", "1:1"],
  },
  {
    id: "metric-ticker",
    name: "Receipt & Data Stack",
    tag: "NUMBERS FIRST",
    funnelStage: "MOF Proof",
    durationSec: 10,
    summary: "Monospace ledger reveal stacking concrete specs, time saved, and live audit score — built for skeptical B2B and DTC buyers.",
    beats: [
      { label: "LEDGER", start: 0, end: 2.6, role: "Monospace header + scan bar" },
      { label: "ROWS", start: 2.6, end: 5.8, role: "3 animated spec rows" },
      { label: "TOTAL", start: 5.8, end: 8.1, role: "Highlighted payoff line" },
      { label: "CTA", start: 8.1, end: 10.0, role: "Clean URL verification card" },
    ],
    accent: "#FB923C",
    surface: "#0A0807",
    secondarySurface: "#181310",
    ink: "#FAF6F2",
    ratios: ["9:16", "4:5", "1:1"],
  },
  {
    id: "editorial-manychat",
    name: "Editorial Type Morph",
    tag: "BRAND SIGNATURE",
    funnelStage: "TOF Cold",
    durationSec: 10,
    summary: "Bold agency-grade poster rhythm inspired by modern Swiss campaigns: inverted paper-to-obsidian cuts and pill keyword swaps.",
    beats: [
      { label: "POSTER", start: 0, end: 2.5, role: "Inverted high-contrast card" },
      { label: "PILLS", start: 2.5, end: 5.5, role: "Beat-synced keyword pills" },
      { label: "FRAME", start: 5.5, end: 8.0, role: "Rotated tilted preview deck" },
      { label: "CTA", start: 8.0, end: 10.0, role: "Grid outline end card" },
    ],
    accent: "#D7FF00",
    surface: "#F5F5F0",
    secondarySurface: "#050505",
    ink: "#050505",
    ratios: ["9:16", "4:5", "1:1"],
  },
  {
    id: "urgency-launch",
    name: "Drop / Restock Pulse",
    tag: "NEW LAUNCH",
    funnelStage: "BOF Retargeting",
    durationSec: 10,
    summary: "High-energy launch bulletin with animated horizontal marquee tape, countdown frame bars, and crisp real photography.",
    beats: [
      { label: "ALERT", start: 0, end: 2.4, role: "Ticker ribbon + drop badge" },
      { label: "REVEAL", start: 2.4, end: 5.6, role: "Scale-snap product reveal" },
      { label: "PERKS", start: 5.6, end: 8.0, role: "Fast bullet stack" },
      { label: "CTA", start: 8.0, end: 10.0, role: "Direct shop-now lockup" },
    ],
    accent: "#22C55E",
    surface: "#040A06",
    secondarySurface: "#0C1911",
    ink: "#F3FAF5",
    ratios: ["9:16", "4:5", "1:1"],
  },
];

export function getTemplateSpec(id: string): MotionTemplateSpec {
  return MOTION_TEMPLATES.find((t) => t.id === id) ?? MOTION_TEMPLATES[0];
}

function escapeHtml(raw: string): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeColor(hex: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex.trim()) ? hex.trim() : fallback;
}

function sanitizeImageUrl(url: string): string {
  const s = (url || "").trim();
  if (/^https?:\/\//i.test(s)) return s;
  return "";
}

/**
 * Generates a self-contained HyperFrames + GSAP 3.12 HTML composition ready for deterministic
 * 30fps frame-by-frame capture in headless Chromium via `window.__hfSeek(seconds)`.
 */
export function buildHyperFramesHtml(payload: MotionAdPayload): string {
  const spec = getTemplateSpec(payload.templateId);
  const dims = RATIO_DIMENSIONS[payload.ratio] ?? RATIO_DIMENSIONS["9:16"];
  const accent = sanitizeColor(payload.accentColor, spec.accent);
  const isLight = spec.id === "editorial-manychat";
  const bg = spec.surface;
  const cardBg = isLight ? "#FFFFFF" : spec.secondarySurface;
  const ink = spec.ink;
  const muted = isLight ? "#444845" : "#A3A8A2";
  const imgUrl = sanitizeImageUrl(payload.imageUrl);
  const bullets = (payload.bullets.length > 0
    ? payload.bullets
    : ["Real product visuals — zero distortion", "Crisp kinetic typography at 30 fps", "Uploaded strictly as PAUSED draft"]
  ).slice(0, 3);

  const imgBlock = imgUrl
    ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(payload.productTitle)}" referrerpolicy="no-referrer" onerror="this.style.display='none'" style="width:100%;height:100%;object-fit:cover;display:block;border-radius:26px;" />`
    : `<div style="width:100%;height:100%;border-radius:26px;background:radial-gradient(circle at 30% 20%,${accent}33,transparent 60%),${cardBg};border:2px solid ${accent}55;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:48px;text-align:center;">
         <div style="font-family:'JetBrains Mono',monospace;font-size:22px;letter-spacing:0.2em;color:${accent};text-transform:uppercase;">${escapeHtml(payload.domain)}</div>
         <div style="font-size:52px;font-weight:800;line-height:1.06;color:${ink};margin-top:20px;">${escapeHtml(payload.productTitle)}</div>
         <div style="margin-top:28px;padding:14px 28px;border-radius:999px;background:${accent};color:#050505;font-weight:900;font-size:28px;">${escapeHtml(payload.priceLabel || payload.offerBadge)}</div>
       </div>`;

  const bulletHtml = bullets
    .map(
      (b, idx) => `
      <div class="b-row b-row-${idx}" style="display:flex;align-items:center;gap:22px;background:${cardBg};border:2px solid ${isLight ? "#101414" : "rgba(255,255,255,0.12)"};border-radius:22px;padding:28px 32px;">
        <div style="width:52px;height:52px;flex:0 0 52px;border-radius:14px;background:${accent};color:#050505;font-weight:900;font-size:28px;display:flex;align-items:center;justify-content:center;">✓</div>
        <div style="font-size:34px;font-weight:700;line-height:1.22;color:${ink};">${escapeHtml(b)}</div>
      </div>`,
    )
    .join("\n");

  const padX = dims.width >= 1080 ? 80 : 56;
  const heroSize = payload.ratio === "1:1" ? 82 : payload.ratio === "4:5" ? 90 : 102;
  const stageImgH = payload.ratio === "1:1" ? 460 : payload.ratio === "4:5" ? 590 : 780;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=${dims.width},height=${dims.height},initial-scale=1" />
<title>${escapeHtml(payload.brandName)} — ${escapeHtml(spec.name)} (${payload.ratio})</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=Inter:wght@400;600;700;800&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:${dims.width}px;height:${dims.height}px;overflow:hidden;background:${bg};color:${ink};font-family:'Bricolage Grotesque','Inter',system-ui,sans-serif;}
  #stage{position:relative;width:${dims.width}px;height:${dims.height}px;overflow:hidden;background:${bg};}
  .grid-bg{position:absolute;inset:0;background-image:linear-gradient(${isLight ? "rgba(5,5,5,0.06)" : "rgba(255,255,255,0.05)"} 1px,transparent 1px),linear-gradient(90deg,${isLight ? "rgba(5,5,5,0.06)" : "rgba(255,255,255,0.05)"} 1px,transparent 1px);background-size:72px 72px;}
  .glow{position:absolute;width:780px;height:780px;border-radius:50%;background:radial-gradient(circle,${accent}2c 0%,transparent 65%);top:-220px;right:-200px;pointer-events:none;}
  .scene{position:absolute;inset:0;padding:${padX}px;display:flex;flex-direction:column;justify-content:center;opacity:0;visibility:hidden;}
  .topbar{position:absolute;top:52px;left:${padX}px;right:${padX}px;display:flex;justify-content:space-between;align-items:center;z-index:20;}
  .brand-pill{display:inline-flex;align-items:center;gap:14px;padding:12px 24px;border-radius:999px;background:${isLight ? "#050505" : "rgba(255,255,255,0.08)"};color:${isLight ? "#F5F5F0" : ink};border:1px solid ${isLight ? "#050505" : "rgba(255,255,255,0.16)"};font-family:'JetBrains Mono',monospace;font-size:22px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;}
  .dot{width:12px;height:12px;border-radius:50%;background:${accent};display:inline-block;}
  .tag-pill{font-family:'JetBrains Mono',monospace;font-size:20px;font-weight:700;letter-spacing:0.14em;color:${muted};text-transform:uppercase;}
  .progress{position:absolute;bottom:0;left:0;height:10px;background:${accent};width:0%;z-index:30;}
</style>
</head>
<body>
<div id="stage" data-template="${escapeHtml(spec.id)}" data-ratio="${escapeHtml(payload.ratio)}" data-duration="${spec.durationSec}" data-fps="30">
  <div class="grid-bg"></div>
  <div class="glow"></div>

  <div class="topbar">
    <div class="brand-pill"><span class="dot"></span>${escapeHtml(payload.brandName)}</div>
    <div class="tag-pill">${escapeHtml(payload.domain)}</div>
  </div>

  <!-- SCENE 1: HOOK (0.0s -> 2.6s) -->
  <section class="scene" id="s1">
    <div class="s1-kicker" style="display:inline-block;align-self:flex-start;padding:14px 28px;border-radius:14px;background:${accent};color:#050505;font-family:'JetBrains Mono',monospace;font-size:24px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;margin-bottom:36px;">${escapeHtml(payload.offerBadge)}</div>
    <h1 class="s1-title" style="font-size:${heroSize}px;font-weight:800;line-height:0.98;letter-spacing:-0.03em;color:${ink};">${escapeHtml(payload.hookHeadline)}</h1>
    <p class="s1-sub" style="margin-top:38px;font-family:'Inter',sans-serif;font-size:36px;line-height:1.35;color:${muted};max-width:860px;">${escapeHtml(payload.subheadline)}</p>
  </section>

  <!-- SCENE 2: REAL PRODUCT HERO (2.5s -> 5.6s) -->
  <section class="scene" id="s2">
    <div class="s2-frame" style="width:100%;height:${stageImgH}px;border-radius:32px;padding:14px;background:${cardBg};border:3px solid ${accent};box-shadow:0 40px 100px rgba(0,0,0,0.45);transform-origin:center;">
      ${imgBlock}
    </div>
    <div class="s2-bar" style="margin-top:34px;display:flex;justify-content:space-between;align-items:center;padding:26px 34px;border-radius:22px;background:${cardBg};border:2px solid ${isLight ? "#101414" : "rgba(255,255,255,0.12)"};">
      <div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:20px;color:${muted};letter-spacing:0.12em;text-transform:uppercase;">${escapeHtml(payload.domain)}</div>
        <div style="font-size:38px;font-weight:800;color:${ink};margin-top:4px;">${escapeHtml(payload.productTitle)}</div>
      </div>
      <div style="padding:14px 28px;border-radius:16px;background:${accent};color:#050505;font-family:'JetBrains Mono',monospace;font-size:30px;font-weight:800;white-space:nowrap;">${escapeHtml(payload.priceLabel || payload.offerBadge)}</div>
    </div>
  </section>

  <!-- SCENE 3: PROOF & BULLETS (5.5s -> 8.1s) -->
  <section class="scene" id="s3">
    <div class="s3-metric" style="padding:36px 40px;border-radius:28px;background:${accent};color:#050505;margin-bottom:32px;display:flex;justify-content:space-between;align-items:center;">
      <div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:22px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;">${escapeHtml(payload.proofMetricLabel)}</div>
        <div style="font-family:'Inter',sans-serif;font-size:30px;font-weight:700;margin-top:8px;max-width:560px;">${escapeHtml(payload.proofQuote)}</div>
      </div>
      <div style="font-family:'JetBrains Mono',monospace;font-size:74px;font-weight:800;line-height:1;">${escapeHtml(payload.proofMetricValue)}</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:20px;">
      ${bulletHtml}
    </div>
  </section>

  <!-- SCENE 4: CTA END CARD (8.0s -> 10.0s) -->
  <section class="scene" id="s4" style="align-items:center;text-align:center;">
    <div class="s4-badge" style="font-family:'JetBrains Mono',monospace;font-size:24px;font-weight:700;letter-spacing:0.2em;text-transform:uppercase;color:${accent};margin-bottom:28px;">${escapeHtml(payload.brandName)} &middot; ${escapeHtml(payload.domain)}</div>
    <h2 class="s4-head" style="font-size:${Math.round(heroSize * 0.88)}px;font-weight:800;line-height:1.02;letter-spacing:-0.03em;color:${ink};max-width:880px;">${escapeHtml(payload.productTitle)}</h2>
    <div class="s4-btn" style="margin-top:52px;padding:32px 68px;border-radius:20px;background:${accent};color:#050505;font-size:42px;font-weight:900;letter-spacing:0.04em;text-transform:uppercase;box-shadow:10px 10px 0 ${isLight ? "#050505" : "#FFFFFF"};">${escapeHtml(payload.ctaText)} &rarr;</div>
    <div style="margin-top:34px;font-family:'JetBrains Mono',monospace;font-size:24px;color:${muted};">${escapeHtml(payload.priceLabel || payload.offerBadge)}</div>
  </section>

  <div class="progress" id="prog"></div>
</div>
<script>
(function(){
  var dur = ${spec.durationSec};
  var tl = gsap.timeline({ paused: false, repeat: -1 });
  tl.set(".scene", { autoAlpha: 0 });
  tl.to("#prog", { width: "100%", duration: dur, ease: "none" }, 0);

  // Scene 1: Hook
  tl.set("#s1", { autoAlpha: 1 }, 0)
    .from(".s1-kicker", { y: 40, opacity: 0, duration: 0.45, ease: "back.out(1.7)" }, 0.05)
    .from(".s1-title", { y: 70, opacity: 0, scale: 0.94, duration: 0.55, ease: "expo.out" }, 0.18)
    .from(".s1-sub", { y: 36, opacity: 0, duration: 0.45, ease: "power3.out" }, 0.45)
    .to("#s1", { autoAlpha: 0, y: -40, duration: 0.3, ease: "power2.in" }, 2.35);

  // Scene 2: Real product frame
  tl.set("#s2", { autoAlpha: 1 }, 2.55)
    .from(".s2-frame", { scale: 0.86, rotation: -3, opacity: 0, duration: 0.65, ease: "expo.out" }, 2.58)
    .to(".s2-frame", { scale: 1.03, rotation: 0.5, duration: 2.3, ease: "sine.inOut" }, 3.15)
    .from(".s2-bar", { y: 50, opacity: 0, duration: 0.48, ease: "power3.out" }, 2.95)
    .to("#s2", { autoAlpha: 0, scale: 1.05, duration: 0.28, ease: "power2.in" }, 5.35);

  // Scene 3: Proof & bullets
  tl.set("#s3", { autoAlpha: 1 }, 5.55)
    .from(".s3-metric", { scale: 0.9, y: 45, opacity: 0, duration: 0.5, ease: "back.out(1.5)" }, 5.58)
    .from(".b-row", { x: -60, opacity: 0, stagger: 0.16, duration: 0.45, ease: "power3.out" }, 5.9)
    .to("#s3", { autoAlpha: 0, y: -35, duration: 0.28, ease: "power2.in" }, 7.85);

  // Scene 4: CTA End Card
  tl.set("#s4", { autoAlpha: 1 }, 8.05)
    .from(".s4-badge", { y: 24, opacity: 0, duration: 0.35, ease: "power2.out" }, 8.08)
    .from(".s4-head", { scale: 0.9, opacity: 0, duration: 0.45, ease: "expo.out" }, 8.18)
    .from(".s4-btn", { y: 40, scale: 0.88, opacity: 0, duration: 0.48, ease: "back.out(1.9)" }, 8.4)
    .to(".s4-btn", { scale: 1.04, duration: 0.35, yoyo: true, repeat: 1, ease: "sine.inOut" }, 9.1);

  window.__hfMeta = { width: ${dims.width}, height: ${dims.height}, fps: 30, duration: dur };
  window.__hfSeek = function(sec) {
    tl.pause();
    tl.progress(Math.max(0, Math.min(1, sec / dur)));
  };
  if (new URLSearchParams(location.search).get("capture") === "1") {
    tl.pause(0);
  }
})();
</script>
</body>
</html>`;
}

export function isValidTemplateId(raw: string): raw is TemplateId {
  return MOTION_TEMPLATES.some((t) => t.id === raw);
}

export function isValidAspectRatio(raw: string): raw is AspectRatio {
  return raw === "9:16" || raw === "4:5" || raw === "1:1";
}
