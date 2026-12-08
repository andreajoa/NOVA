/**
 * Exact 12-section approved NovaMail email layout (prospectores/novamail/layout_aprovado.html,
 * commit aeaf555, 07/12/2026) mapped 1:1 onto NOVA's obsidian / acid-lime / warm-paper palette.
 * Zero purple, zero blue #2846E8, zero fake stars, zero postal address when empty.
 */

const NOVA_EMAIL_THEME = {
  prim: "#050505",          // NOVA obsidian primary surface
  lime: "#D7FF00",          // NOVA acid lime highlight (always paired with #050505 text!)
  limeTape: "#D7FF00",      // Outlook-safe solid tape strip
  mint: "#10B981",          // Emerald checkmark & secondary gradient stop
  pillDark: "#171A16",      // Elevated charcoal pill fill on #050505
  ink: "#050505",           // High-contrast editorial ink on warm paper
  bg: "#F5F5F0",            // Warm off-white paper canvas (matches NOVA --foreground)
  softOnPrim: "#C7CAC2",    // Readable light gray copy on obsidian
  iconBg: "#D7FF00",        // Solid acid-lime 56x56 icon badge
  divider: "#2A2E28",       // Solid hairline divider on obsidian
  display: "'Bricolage Grotesque',Arial,Helvetica,sans-serif",
  body: "'Instrument Sans',Arial,Helvetica,sans-serif",
  mono: "'JetBrains Mono',Menlo,Consolas,monospace",
  preheaderPad: "&#8199;&#65279;&#847;".repeat(45),
} as const;

export interface NovaEmailProspectContext {
  domain: string;
  company: string;
  email: string;
  platform: string;
  score: number | null;
  grade: string;
  priceLabel: string;
  imageCount: number;
  hasPixel: boolean;
  gaps: string[];
}

export interface RenderedNovaEmail {
  subject: string;
  preheader: string;
  html: string;
  text: string;
}

function escapeHtml(raw: string): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderSafeBold(raw: string): string {
  return escapeHtml(raw).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}

function stripMarkers(raw: string): string {
  return raw.replace(/\[\[(.+?)\]\]/g, "$1").replace(/\*\*(.+?)\*\*/g, "$1");
}

function heroTitleMetrics(title: string): { fontSize: number; lineHeight: number } {
  const n = title.length;
  if (n <= 20) return { fontSize: 84, lineHeight: 80 };
  if (n <= 32) return { fontSize: 66, lineHeight: 64 };
  if (n <= 48) return { fontSize: 52, lineHeight: 52 };
  return { fontSize: 42, lineHeight: 44 };
}

export function renderNovaApprovedEmailHtml(input: {
  subject: string;
  preheader: string;
  headline: string;
  company: string;
  domain: string;
  recipientEmail: string;
  platform: string;
  score: number | null;
  grade: string;
  paragraphs: string[];
  dashedNote: string;
  promiseItems: string[];
  ctaLabel: string;
  ctaUrl: string;
  bottomCtaLabel: string;
  tapedNoteHtml: string;
  senderName: string;
  rootUrl: string;
  utmQuery: string;
  postalAddress: string;
  unsubscribeUrl: string;
}): string {
  const C = NOVA_EMAIL_THEME;
  const lk = (path: string) => {
    const clean = path.startsWith("http") ? path : `${input.rootUrl}${path}`;
    return `${clean}${clean.includes("?") ? "&" : "?"}${input.utmQuery}`;
  };

  const cleanTitle = stripMarkers(input.headline).trim();
  const { fontSize, lineHeight } = heroTitleMetrics(cleanTitle);

  const bodyHtml = input.paragraphs
    .map((p) => `<p style="margin:0 0 14px">${renderSafeBold(p)}</p>`)
    .join("");

  const hasScore = input.score !== null;
  const topCardBig = hasScore ? `${input.score}` : "$0";
  const offerLeftTop = hasScore ? "AD SCORE" : "RUN YOUR";
  const offerLeftMid = hasScore ? `${input.score}/100` : "6-PILLAR";
  const offerLeftBot = hasScore ? `GRADE ${input.grade || "B"}` : "AD AUDIT";
  const offerMidSize = hasScore ? 50 : 42;

  const previewTitle = input.domain.length <= 20 ? input.domain : `${input.domain.slice(0, 18)}…`;
  const previewBannerText = hasScore
    ? `${input.score}/100 · GRADE ${input.grade || "B"}`
    : "LIVE AD AUDIT";
  const platformTag = (input.platform || "E-COMMERCE").toUpperCase().slice(0, 14);

  const promiseListHtml = (
    input.promiseItems.length > 0
      ? input.promiseItems
      : [
          "100% real product photos — zero AI warp",
          "8 HyperFrames + GSAP motion templates",
          "9:16 Reels, 4:5 Feed & 1:1 Square",
          "Meta drafts hard-locked to PAUSED",
          "Unlimited standalone HTML exports",
        ]
  )
    .map((item) => `<span style="color:${C.mint}">&#10004;</span> ${renderSafeBold(item)}`)
    .join("<br>\n        ");

  const sigName = input.senderName.trim() || "The NOVA team";
  const postalSegment = input.postalAddress.trim()
    ? ` Postal address: ${escapeHtml(input.postalAddress.trim())}.`
    : "";
  const contactEmail = input.recipientEmail.trim() || `your public address on ${input.domain}`;

  const footerLegalHtml =
    `You got this email because ${escapeHtml(contactEmail)} is publicly listed as the business contact for ` +
    `${escapeHtml(input.company || input.domain)} (source: OpenStreetMap and your business website). ` +
    `This is a promotional message from NOVA &middot; novvideos.online &middot; hello@novvideos.online.${postalSegment} ` +
    `<a href="${escapeHtml(input.unsubscribeUrl)}" style="color:${C.lime};font-weight:700;text-decoration:underline">Unsubscribe in one click</a>; ` +
    `it takes effect immediately.`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>${escapeHtml(input.subject)}</title>
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Instrument+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&display=swap" rel="stylesheet">
<style>
  body{margin:0;padding:0;background:${C.bg}}
  a{text-decoration:none}
  @media (max-width:620px){
    .w{width:100%!important}
    .px{padding-left:20px!important;padding-right:20px!important}
    .hero{font-size:52px!important;line-height:50px!important}
    .stack{display:block!important;width:100%!important;border:0!important;padding:10px 0!important}
    .pill{width:46%!important}
  }
</style>
</head>
<body bgcolor="${C.bg}" style="margin:0;padding:0;background-color:${C.bg};background:${C.bg}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(input.preheader)}${C.preheaderPad}</div>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background-color:${C.bg};background:${C.bg}">
<tr><td align="center" style="padding:24px 0">
<table role="presentation" class="w" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px">

<!-- 1. Offer bar -->
<tr><td bgcolor="${C.prim}" style="background-color:${C.prim};background:${C.prim};padding:18px 22px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td width="130" valign="middle">
      <table role="presentation" cellpadding="0" cellspacing="0" style="transform:rotate(-6deg)"><tr><td bgcolor="${C.lime}" style="background-color:${C.lime};background-image:linear-gradient(135deg,${C.lime},${C.mint});border-radius:10px;width:118px;height:74px;text-align:center;vertical-align:middle;border:3px solid #ffffff">
        <span style="font-family:${C.display};font-weight:800;font-size:38px;line-height:38px;color:${C.ink}">${escapeHtml(topCardBig)}</span>
      </td></tr></table>
    </td>
    <td valign="middle" align="right" style="font-family:${C.body};font-weight:800;font-size:16px;line-height:23px;color:#ffffff;letter-spacing:.3px;text-transform:uppercase">
      Free 6-pillar ad audit + playable GSAP ad<br>+ cloud MP4 motion plans from <span style="color:${C.lime}">$99/MO</span>
    </td>
  </tr></table>
</td></tr>

<!-- 2. Hero -->
<tr><td class="px" align="center" bgcolor="${C.bg}" style="background-color:${C.bg};background:${C.bg};padding:34px 30px 10px">
  <div style="font-family:${C.display};font-weight:800;font-size:32px;line-height:38px;letter-spacing:2px;color:${C.prim}">NOVA <span style="display:inline-block;background:${C.lime};color:${C.ink};font-family:${C.mono};font-size:12px;line-height:18px;padding:2px 8px;border-radius:6px;border:2px solid ${C.ink};vertical-align:middle;letter-spacing:1px">MOTION</span></div>
  <div class="hero" style="font-family:${C.display};font-weight:800;font-size:${fontSize}px;line-height:${lineHeight}px;color:${C.prim};letter-spacing:-1.5px;padding-top:14px">${escapeHtml(cleanTitle)}</div>
  <div style="font-family:${C.body};font-size:18px;line-height:27px;color:${C.ink};padding:18px 10px 6px">${bodyHtml}</div>
</td></tr>

<!-- 3. Offer card -->
<tr><td class="px" align="center" bgcolor="${C.bg}" style="background-color:${C.bg};background:${C.bg};padding:22px 40px 8px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.prim}" style="background-color:${C.prim};background:${C.prim};border-radius:16px;border:4px solid #ffffff"><tr>
    <td class="stack" width="46%" valign="middle" style="padding:26px 10px 26px 26px;font-family:${C.body};color:#ffffff">
      <div style="font-weight:800;font-size:18px;line-height:24px">${escapeHtml(offerLeftTop)}</div>
      <div style="font-family:${C.display};font-weight:800;font-size:${offerMidSize}px;line-height:${offerMidSize}px;color:${C.lime}">${escapeHtml(offerLeftMid)}</div>
      <div style="font-family:${C.display};font-weight:800;font-size:28px;line-height:32px;color:${C.lime}">${escapeHtml(offerLeftBot)}</div>
    </td>
    <td class="stack" width="8%" align="center" valign="middle" style="border-left:2px solid ${C.divider}">
      <div style="width:36px;height:36px;border-radius:50%;background:${C.lime};color:${C.ink};font:800 26px/36px Arial,sans-serif;text-align:center;margin-left:-19px">+</div>
    </td>
    <td class="stack" width="46%" valign="middle" style="padding:26px 22px 26px 6px;font-family:${C.body};color:#ffffff">
      <div style="font-weight:800;font-size:18px;line-height:24px">+ 5 LIVE AI</div>
      <div style="font-family:${C.display};font-weight:800;font-size:44px;line-height:44px;color:${C.lime}">HOOKS</div>
      <div style="font-weight:800;font-size:14px;line-height:20px;color:${C.softOnPrim}">+ HYPERFRAMES HTML<br>9:16 &middot; 4:5 &middot; 1:1</div>
    </td>
  </tr></table>
</td></tr>

<!-- 4. Dashed note -->
<tr><td class="px" align="center" bgcolor="${C.bg}" style="background-color:${C.bg};background:${C.bg};padding:16px 52px 6px">
  <div style="border:3px dashed ${C.prim};border-radius:12px;padding:16px 14px;font-family:${C.body};font-weight:800;font-size:18px;line-height:25px;color:${C.prim}">${escapeHtml(input.dashedNote)}</div>
</td></tr>

<!-- 5. Big CTA -->
<tr><td class="px" align="center" bgcolor="${C.bg}" style="background-color:${C.bg};background:${C.bg};padding:26px 40px 36px">
  <a href="${escapeHtml(input.ctaUrl)}" style="display:block;background-color:${C.lime};background:${C.lime};border:3px solid ${C.ink};border-radius:8px;box-shadow:6px 6px 0 ${C.ink};padding:18px 10px;font-family:${C.display};font-weight:800;font-size:26px;line-height:30px;color:${C.ink};text-align:center;text-transform:uppercase">${escapeHtml(input.ctaLabel)}</a>
</td></tr>

<!-- wave: paper -> obsidian -->
<tr><td bgcolor="${C.bg}" style="background-color:${C.bg};background:${C.bg};line-height:0;font-size:0"><div style="height:44px;background-color:${C.prim};background:${C.prim};border-radius:55% 45% 0 0 / 100% 100% 0 0"></div></td></tr>

<!-- 6. Facts bar -->
<tr><td class="px" align="center" bgcolor="${C.prim}" style="background-color:${C.prim};background:${C.prim};padding:18px 30px 6px;font-family:${C.body};color:#ffffff">
  <div style="font-family:${C.mono};font-weight:600;font-size:12px;letter-spacing:1.6px;color:${C.softOnPrim}">PROGRAMMATIC MOTION &middot; ZERO AI AVATARS</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px"><tr>
    <td width="50%" align="center" style="border-right:1px solid ${C.divider};padding:6px 0 14px">
      <div style="font-family:${C.display};font-weight:800;font-size:34px;line-height:36px;color:${C.lime}">8</div>
      <div style="font-weight:800;font-size:20px;line-height:26px">GSAP TEMPLATES</div>
    </td>
    <td width="50%" align="center" style="padding:6px 0 14px">
      <div style="font-family:${C.display};font-weight:800;font-size:32px;line-height:36px;color:${C.mint}">PAUSED</div>
      <div style="font-weight:800;font-size:20px;line-height:26px">META DRAFT LOCK</div>
    </td>
  </tr></table>
</td></tr>

<!-- 7. All-in-one + icons -->
<tr><td class="px" align="center" bgcolor="${C.prim}" style="background-color:${C.prim};background:${C.prim};padding:6px 30px 10px;font-family:${C.body};color:#ffffff">
  <div style="border-top:1px solid ${C.divider};padding-top:26px;font-family:${C.display};font-weight:800;font-size:38px;line-height:44px">All-in-One</div>
  <div style="font-size:17px;line-height:24px;color:${C.softOnPrim};padding-top:6px">Turn your real product photos &amp; prices into agency-grade Meta motion ads in the cloud.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px"><tr>
    <td class="stack" width="33%" align="center" valign="top" style="padding:0 8px">
      <div style="width:56px;height:56px;border-radius:14px;background-color:${C.iconBg};background:${C.iconBg};color:${C.ink};font:800 26px/56px Arial,sans-serif;text-align:center">&#9654;</div>
      <div style="font-weight:800;font-size:17px;line-height:22px;padding-top:12px">HyperFrames 30fps</div>
      <div style="font-size:14px;line-height:19px;color:${C.softOnPrim};padding-top:6px">Vector-crisp text &amp; real studio media rendered at 1080p MP4.</div>
    </td>
    <td class="stack" width="33%" align="center" valign="top" style="padding:0 8px">
      <div style="width:56px;height:56px;border-radius:14px;background-color:${C.iconBg};background:${C.iconBg};color:${C.ink};font:800 28px/56px Arial,sans-serif;text-align:center">&#9889;</div>
      <div style="font-weight:800;font-size:17px;line-height:22px;padding-top:12px">Fatigue Radar</div>
      <div style="font-size:14px;line-height:19px;color:${C.softOnPrim};padding-top:6px">0&ndash;100 burnout score across frequency, CTR &amp; ROAS decay.</div>
    </td>
    <td class="stack" width="33%" align="center" valign="top" style="padding:0 8px">
      <div style="width:56px;height:56px;border-radius:14px;background-color:${C.iconBg};background:${C.iconBg};color:${C.ink};font:800 26px/56px Arial,sans-serif;text-align:center">&#10004;</div>
      <div style="font-weight:800;font-size:17px;line-height:22px;padding-top:12px">PAUSED Push</div>
      <div style="font-size:14px;line-height:19px;color:${C.softOnPrim};padding-top:6px">Meta uploads hard-locked to PAUSED. Zero surprise spend.</div>
    </td>
  </tr></table>
</td></tr>

<!-- 8. Pills -->
<tr><td class="px" align="center" bgcolor="${C.prim}" style="background-color:${C.prim};background:${C.prim};padding:24px 30px 8px;font-family:${C.body}">
  <div style="border-top:1px solid ${C.divider};padding-top:24px;font-family:${C.mono};font-weight:600;font-size:12px;letter-spacing:1.6px;color:${C.softOnPrim}">EXPORT EVERY PLACEMENT</div>
  <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:16px"><tr>
    <td class="pill" style="padding:6px"><a href="${escapeHtml(lk("/ad-audit"))}" style="display:block;width:196px;background-color:${C.pillDark};background:${C.pillDark};border:1px solid ${C.lime};border-radius:999px;padding:12px 0;text-align:center;font-weight:800;font-size:14px;color:${C.lime}">9:16 REELS</a></td>
    <td class="pill" style="padding:6px"><a href="${escapeHtml(lk("/solutions/shopify-brands"))}" style="display:block;width:196px;background-color:${C.pillDark};background:${C.pillDark};border:1px solid ${C.divider};border-radius:999px;padding:12px 0;text-align:center;font-weight:800;font-size:14px;color:#ffffff">4:5 META FEED</a></td>
  </tr><tr>
    <td class="pill" style="padding:6px"><a href="${escapeHtml(lk("/solutions/meta-ads-fatigue"))}" style="display:block;width:196px;background-color:${C.pillDark};background:${C.pillDark};border:1px solid ${C.divider};border-radius:999px;padding:12px 0;text-align:center;font-weight:800;font-size:14px;color:#ffffff">1:1 SQUARE</a></td>
    <td class="pill" style="padding:6px"><a href="${escapeHtml(lk("/vs/arcads"))}" style="display:block;width:196px;background-color:${C.pillDark};background:${C.pillDark};border:1px solid ${C.divider};border-radius:999px;padding:12px 0;text-align:center;font-weight:800;font-size:14px;color:#ffffff">ZERO AI WARP</a></td>
  </tr></table>
</td></tr>

<!-- 9. Promise card -->
<tr><td class="px" align="center" bgcolor="${C.prim}" style="background-color:${C.prim};background:${C.prim};padding:30px 40px 10px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#FFFFFF" style="background-color:#FFFFFF;background:#FFFFFF;border:5px solid ${C.lime};border-radius:22px"><tr>
    <td class="stack" width="42%" valign="middle" style="padding:22px 6px 22px 20px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.prim}" style="background-color:${C.prim};border:2px solid ${C.ink};border-radius:12px;transform:rotate(-4deg);box-shadow:0 10px 24px #111111"><tr><td style="padding:12px;font-family:${C.body};color:#ffffff">
        <div style="font-family:${C.display};font-weight:800;font-size:14px;color:#ffffff">${escapeHtml(previewTitle)}</div>
        <div style="height:56px;line-height:56px;text-align:center;border-radius:8px;background-color:${C.lime};background-image:linear-gradient(135deg,${C.lime},${C.mint});margin:8px 0;font-family:${C.mono};font-weight:800;font-size:12px;color:${C.ink}">${escapeHtml(previewBannerText)}</div>
        <div style="height:7px;border-radius:4px;background:#2A2E28;margin:6px 0"></div>
        <div style="height:7px;width:72%;border-radius:4px;background:#2A2E28;margin:6px 0"></div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px"><tr>
          <td><span style="display:inline-block;background:${C.lime};color:${C.ink};border-radius:6px;padding:3px 7px;font-size:9px;font-weight:800">GSAP 30FPS</span></td>
          <td align="right" style="font-size:9px;font-weight:800;color:${C.mint}">${escapeHtml(platformTag)}</td>
        </tr></table>
      </td></tr></table>
    </td>
    <td class="stack" width="58%" valign="middle" style="padding:22px 20px 22px 14px;font-family:${C.body};color:${C.ink}">
      <div style="font-family:${C.display};font-weight:800;font-size:28px;line-height:32px;color:${C.ink}">Our Promise. Every Single Time.</div>
      <div style="font-size:15px;line-height:27px;padding-top:10px;color:${C.ink}">
        ${promiseListHtml}
      </div>
    </td>
  </tr></table>
</td></tr>

<tr><td class="px" align="center" bgcolor="${C.prim}" style="background-color:${C.prim};background:${C.prim};padding:28px 40px 34px">
  <a href="${escapeHtml(lk("/pricing"))}" style="display:block;background-color:${C.lime};background:${C.lime};border:3px solid #ffffff;border-radius:8px;box-shadow:6px 6px 0 ${C.mint};padding:16px 10px;font-family:${C.display};font-weight:800;font-size:26px;line-height:30px;color:${C.ink};text-align:center;text-transform:uppercase">See plans from $99</a>
</td></tr>

<!-- wave: obsidian -> paper -->
<tr><td bgcolor="${C.prim}" style="background-color:${C.prim};background:${C.prim};line-height:0;font-size:0"><div style="height:44px;background-color:${C.bg};background:${C.bg};border-radius:45% 55% 0 0 / 100% 100% 0 0"></div></td></tr>

<!-- 10. Taped note -->
<tr><td class="px" align="center" bgcolor="${C.bg}" style="background-color:${C.bg};background:${C.bg};padding:10px 50px 8px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="transform:rotate(-1.5deg)"><tr><td bgcolor="${C.prim}" style="position:relative;background-color:${C.prim};background:${C.prim};border-radius:10px;padding:26px 24px;font-family:${C.body};font-size:19px;line-height:28px;color:#ffffff;text-align:center">
    <div style="position:absolute;left:-14px;top:-12px;width:70px;height:22px;background-color:${C.limeTape};background:${C.limeTape};border:2px solid ${C.ink};transform:rotate(-35deg)"></div>
    ${input.tapedNoteHtml}
  </td></tr></table>
</td></tr>

<!-- 11. Gift card -->
<tr><td class="px" align="center" bgcolor="${C.bg}" style="background-color:${C.bg};background:${C.bg};padding:26px 40px 0">
  <div style="font-family:${C.display};font-weight:800;font-size:38px;line-height:42px;color:${C.prim}">Your Free Motion Ad Preview</div>
  <table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px auto 0;transform:rotate(-5deg)"><tr><td bgcolor="${C.lime}" style="position:relative;width:300px;height:170px;border-radius:18px;background-color:${C.lime};background-image:linear-gradient(160deg,${C.mint},${C.lime});border:3px solid ${C.ink};text-align:center;vertical-align:middle;box-shadow:0 14px 30px #C8C2B6">
    <div style="position:absolute;left:70px;top:0;bottom:0;width:22px;background:${C.prim}"></div>
    <div style="position:absolute;left:0;right:0;top:44px;height:22px;background:${C.prim}"></div>
    <div style="position:relative;font-family:${C.display};font-weight:800;font-size:82px;line-height:82px;color:${C.ink};padding-left:60px">$0</div>
    <div style="position:relative;font-family:${C.display};font-weight:800;font-size:26px;line-height:30px;color:${C.ink};padding-left:60px">AD AUDIT</div>
  </td></tr></table>
</td></tr>

<tr><td class="px" align="center" bgcolor="${C.bg}" style="background-color:${C.bg};background:${C.bg};padding:34px 40px 10px">
  <a href="${escapeHtml(input.ctaUrl)}" style="display:block;background-color:${C.prim};background:${C.prim};border:3px solid ${C.ink};border-radius:8px;box-shadow:6px 6px 0 ${C.mint};padding:16px 10px;font-family:${C.display};font-weight:800;font-size:26px;line-height:30px;color:${C.lime};text-align:center;text-transform:uppercase">${escapeHtml(input.bottomCtaLabel)}</a>
</td></tr>
<tr><td class="px" align="center" bgcolor="${C.bg}" style="background-color:${C.bg};background:${C.bg};padding:18px 40px 36px;font-family:${C.display};font-weight:800;font-size:28px;line-height:34px;color:${C.prim}">Your next winning Meta hook can ship tonight.</td></tr>

<!-- 12. Footer -->
<tr><td class="px" align="center" bgcolor="${C.prim}" style="background-color:${C.prim};background:${C.prim};padding:34px 30px;font-family:${C.body};color:#ffffff">
  <div style="font-family:${C.display};font-weight:800;font-size:36px;line-height:40px;letter-spacing:2px;color:${C.lime}">NOVA</div>
  <div style="font-size:17px;line-height:24px;color:${C.softOnPrim};padding-top:6px">Scan. Animate. Beat ad fatigue.</div>
  <table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px auto 0"><tr>
    <td style="padding:0 7px"><a href="${escapeHtml(lk("/"))}" style="display:block;width:44px;height:44px;border-radius:50%;background:${C.lime};color:${C.ink};font:800 20px/44px Arial,sans-serif;text-align:center">&#9654;</a></td>
    <td style="padding:0 7px"><a href="${escapeHtml(lk("/guides/detect-meta-ads-fatigue"))}" style="display:block;width:44px;height:44px;border-radius:50%;background:#ffffff;color:${C.ink};font:800 20px/44px Arial,sans-serif;text-align:center">?</a></td>
    <td style="padding:0 7px"><a href="${escapeHtml(lk("/solutions/shopify-brands"))}" style="display:block;width:44px;height:44px;border-radius:50%;background:#ffffff;color:${C.ink};font:800 18px/44px Arial,sans-serif;text-align:center">&#9672;</a></td>
  </tr></table>
  <div style="font-size:14px;line-height:21px;padding-top:22px"><b>${escapeHtml(sigName)}</b><br>novvideos.online &middot; just reply to this email</div>
  <div style="font-size:12px;line-height:20px;padding-top:12px;color:${C.softOnPrim}">${footerLegalHtml}</div>
</td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}

export function buildNovaProspectEmail(input: {
  prospect: NovaEmailProspectContext;
  step: number;
  senderName: string;
  postalAddress: string;
  unsubscribeUrl: string;
  rootUrl?: string;
}): RenderedNovaEmail {
  const { prospect, step } = input;
  const rootUrl = (input.rootUrl || "https://www.novvideos.online").replace(/\/+$/, "");
  const utmQuery = `utm_source=novamail&utm_medium=email&utm_campaign=nova_prospector_step${step}`;
  const ctaUrl = `${rootUrl}/ad-audit?url=${encodeURIComponent(prospect.domain)}&${utmQuery}`;
  const brand = prospect.company || prospect.domain;
  const hasScore = prospect.score !== null;
  const gap1 = prospect.gaps[0] || "Add sharp price/offer anchor in beat 2";
  const gap2 = prospect.gaps[1] || "Rotate fresh 9:16 kinetic hook every 14 days";
  const C = NOVA_EMAIL_THEME;

  let subject = "";
  let preheader = "";
  let headline = "Beat Ad Fatigue";
  let paragraphs: string[] = [];
  let dashedNote = `Fastest wins: ${gap1} · ${gap2}`;
  let ctaLabel = "See my free ad audit →";
  let bottomCtaLabel = "Open my free audit";
  let promiseItems = [
    "100% real product photos — zero AI warp",
    "8 HyperFrames + GSAP motion templates",
    "9:16 Reels, 4:5 Feed & 1:1 Square",
    "Meta drafts hard-locked to PAUSED",
    "Unlimited standalone HTML exports",
  ];
  let tapedNoteHtml =
    `Every plan includes <span style="color:${C.lime};font-weight:800">EVERYTHING</span>: ` +
    `8 HyperFrames templates, cloud 1080p MP4 renders, Llama 3.3 hooks and PAUSED draft safety`;
  let psPlain = `Your 6-pillar report & playable HTML ad for ${prospect.domain} require zero login.`;

  if (step <= 0) {
    subject = hasScore
      ? `${prospect.domain}: ${prospect.score}/100 motion ad readiness (+ playable preview)`
      : `Quick motion-ad preview built for ${brand}`;
    preheader = hasScore
      ? `${prospect.domain} scored ${prospect.score}/100 (${prospect.grade}). Open your free 6-pillar audit & 5 Meta hooks.`
      : `Turn real product photos on ${prospect.domain} into 30fps HyperFrames motion ads — zero AI avatars.`;
    headline = "Beat Ad Fatigue";
    paragraphs = [
      hasScore
        ? `We ran **${prospect.domain}** through NOVA's 6-pillar Motion Ad Readiness Scanner — it scored **${prospect.score}/100 (Grade ${prospect.grade})** on **${prospect.platform || "web"}**.`
        : `Hi **${brand}** team — we took a quick look at **${prospect.domain}** and mapped out 5 kinetic Meta ad hooks using your real site assets.`,
      `Most brands waste ad spend on stale static banners or warped AI videos. **NOVA** uses your **real product photos & live prices** inside deterministic **HyperFrames + GSAP** templates (9:16, 4:5, 1:1), uploading every Meta draft strictly as **PAUSED**.`,
    ];
  } else if (step === 1) {
    subject = `Quick win for ${prospect.domain}'s Meta ads`;
    preheader = `Top gap on ${prospect.domain}: ${gap1}. Swap the first 2.5s hook without waiting on editors.`;
    headline = "Swap Your Hook";
    paragraphs = [
      `Following up quickly on **${prospect.domain}** — winning Meta campaigns rarely fail because of the product. Audiences simply memorize frame zero once frequency climbs past **3.2x**.`,
      `Your biggest immediate lift is **${gap1}**. You can load **${prospect.domain}** right now, preview all 8 GSAP templates in 30fps, and export the standalone HTML file for free.`,
    ];
    dashedNote = `Priority lift on ${prospect.domain}: ${gap1}`;
    ctaLabel = "Preview 8 templates →";
    bottomCtaLabel = "Open my ad preview";
    psPlain = `Happy to send a quick angle breakdown for ${prospect.domain} — just reply here.`;
    tapedNoteHtml = `<span style="color:${C.lime};font-weight:800">P.S.</span> ${escapeHtml(psPlain)}`;
  } else if (step === 2) {
    subject = `Why teams dropped AI avatars for ${prospect.platform || "e-commerce"} ads`;
    preheader = `No distorted packaging, no GPU reroll fees — 1080p HyperFrames MP4 rendered in the cloud.`;
    headline = "Real Product Ads";
    paragraphs = [
      `Quick note for **${brand}**: performance buyers spot blurry AI text and mutated packaging inside 0.5 seconds.`,
      `With **NOVA**, you keep 100% real studio imagery and vector-sharp offer typography — starting at **$99/mo for 40 cloud MP4 renders** (with live Shopify sync & daily fatigue radar on Growth $249/mo).`,
    ];
    dashedNote = "Starter $99/mo (40 MP4s) · Growth $249/mo (200 MP4s) · Scale $499/mo";
    ctaLabel = "Test live scanner →";
    bottomCtaLabel = "Build a free preview";
    promiseItems = [
      "Zero warped labels or logos",
      "5-second 9:16 / 4:5 / 1:1 resize",
      "Meta Ads CSV fatigue detector included",
      "Shopify OAuth GraphQL catalog sync",
      "Cancel anytime — zero lock-in",
    ];
    psPlain = `Reply "hooks" and we'll generate 5 custom TOF/MOF/BOF angles for your hero product.`;
    tapedNoteHtml = `<span style="color:${C.lime};font-weight:800">P.S.</span> ${escapeHtml(psPlain)}`;
  } else {
    subject = `Closing the loop — saved audit for ${prospect.domain}`;
    preheader = `No more follow-ups planned. Your free 6-pillar ad audit stays open whenever you need it.`;
    headline = "Your Saved Audit";
    paragraphs = [
      `Last note from us — I'll leave the free **6-pillar Motion Ad Audit** for **${prospect.domain}** open whenever creative testing moves up your priority list.`,
      `You can re-scan any new product launch or download a standalone **HyperFrames + GSAP** HTML ad anytime without creating an account.`,
    ];
    dashedNote = hasScore
      ? `${prospect.domain} · ${prospect.score}/100 (Grade ${prospect.grade}) · Free re-scan anytime`
      : `${prospect.domain} · Free re-scan anytime`;
    ctaLabel = "Bookmark my audit →";
    bottomCtaLabel = "Open saved audit";
    promiseItems = [
      "No further follow-ups scheduled",
      "Audit link stays open free",
      "Standalone GSAP HTML export free",
      "Zero automatic Meta ad spend ever",
      "Just reply anytime with questions",
    ];
    psPlain = `Whenever Meta creative fatigue hits, just hit reply here.`;
    tapedNoteHtml = `<span style="color:${C.lime};font-weight:800">P.S.</span> ${escapeHtml(psPlain)}`;
  }

  const html = renderNovaApprovedEmailHtml({
    subject,
    preheader,
    headline,
    company: brand,
    domain: prospect.domain,
    recipientEmail: prospect.email,
    platform: prospect.platform,
    score: prospect.score,
    grade: prospect.grade,
    paragraphs,
    dashedNote,
    promiseItems,
    ctaLabel,
    ctaUrl,
    bottomCtaLabel,
    tapedNoteHtml,
    senderName: input.senderName,
    rootUrl,
    utmQuery,
    postalAddress: input.postalAddress,
    unsubscribeUrl: input.unsubscribeUrl,
  });

  const textLines = [
    `NOVA — Autonomous Motion-Graphics Ad Engine (${rootUrl})`,
    "",
    ...paragraphs.map((p) => stripMarkers(p)),
    "",
    dashedNote,
    `Open your free audit & playable ad: ${ctaUrl}`,
    `Pricing ($99 / $249 / $499/mo): ${rootUrl}/pricing?${utmQuery}`,
    "",
    `P.S. ${psPlain}`,
    "",
    `--`,
    `${input.senderName || "The NOVA team"} · novvideos.online · hello@novvideos.online`,
    ...(input.postalAddress.trim() ? [`Address: ${input.postalAddress.trim()}`] : []),
    `Unsubscribe immediately: ${input.unsubscribeUrl}`,
  ];

  return { subject, preheader, html, text: textLines.join("\n") };
}
