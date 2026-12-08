export interface SeoArticle {
  section: "solutions" | "vs" | "guides";
  slug: string;
  eyebrow: string;
  title: string;
  description: string;
  directAnswer: string;
  highlights: string[];
  comparisonRows: Array<{ criterion: string; nova: string; alternative: string }>;
  alternativeLabel: string;
  sections: Array<{ heading: string; body: string }>;
  faqs: Array<{ q: string; a: string }>;
}

export const SEO_ARTICLES: SeoArticle[] = [
  // SOLUTIONS
  {
    section: "solutions",
    slug: "shopify-brands",
    eyebrow: "SOLUTION · SHOPIFY",
    title: "Motion-Graphics Meta Ads for Shopify Brands",
    description: "Turn real Shopify product photos, live prices and offers into 9:16, 4:5 and 1:1 HyperFrames + GSAP motion ads uploaded strictly as PAUSED drafts.",
    directAnswer: "NOVA connects directly to your Shopify catalog and renders 1080p 30fps motion-graphics ads using HyperFrames and GSAP from your real product photography — eliminating distorted AI renders and uploading every variation as a PAUSED draft in Meta Ads Manager.",
    highlights: [
      "Preserves exact product packaging, logos and typography",
      "Renders 9:16 Reels, 4:5 Feed and 1:1 Square automatically",
      "Near-zero marginal render cost via headless cloud capture",
      "Mandatory PAUSED draft upload keeps spend 100% under your control",
    ],
    alternativeLabel: "Diffusion AI Video",
    comparisonRows: [
      { criterion: "Product label accuracy", nova: "100% real photo assets", alternative: "Frequent text & shape warping" },
      { criterion: "On-screen offer typography", nova: "Vector crisp HTML/GSAP", alternative: "Blurry rasterized letters" },
      { criterion: "Cost per 10s HD variation", nova: "Near $0 (cloud CPU render)", alternative: "$0.20–$3.00 GPU credits" },
      { criterion: "Aspect ratios per hook", nova: "9:16, 4:5 & 1:1 from 1 brief", alternative: "Re-generate per format" },
    ],
    sections: [
      {
        heading: "Why Shopify brands outgrow raw AI video",
        body: "Performance buyers judge credibility inside the first second. Warped jars, mutated fingers, or misprinted prices kill CTR and damage brand equity. Programmatic motion graphics pair your real studio photography with razor-sharp kinetic headlines so every ad looks agency-edited.",
      },
      {
        heading: "From SKU URL to 5 fresh angles in under 60 seconds",
        body: "Paste any product URL or connect Shopify OAuth. NOVA extracts real images, pricing, JSON-LD metadata and generates five direct-response hooks with Meta Llama 3.3 mapped to TOF, MOF and BOF templates.",
      },
    ],
    faqs: [
      { q: "Does NOVA ever turn on Meta Ads spend automatically?", a: "No. Every creative upload explicitly sets status to PAUSED server-side so your media buyer reviews and activates campaigns manually." },
      { q: "Can I export the editable HyperFrames HTML?", a: "Yes. Every plan includes standalone GSAP + HyperFrames HTML exports alongside 1080p cloud MP4 renders saved to Cloudflare R2." },
    ],
  },
  {
    section: "solutions",
    slug: "meta-ads-fatigue",
    eyebrow: "SOLUTION · FATIGUE RADAR",
    title: "Automated Meta Ads Creative Fatigue Detection",
    description: "Catch decaying CTR, climbing frequency and ROAS drops early — then generate replacement HyperFrames motion hooks before CPA spikes.",
    directAnswer: "NOVA scores every active Meta ad from 0 to 100 based on repeat frequency, CTR decay vs baseline, ROAS drop, and spend weight — alerting your team before CPA escalates and pre-building fresh replacement hooks.",
    highlights: [
      "Deterministic 0–100 fatigue score (no black-box guesses)",
      "Works via Meta Marketing API OAuth or instant CSV export",
      "Maps tired ads directly to 3 replacement kinetic hooks",
      "Daily automated weekday sweep with NovaMail email alerts",
    ],
    alternativeLabel: "Manual Spreadsheet Audits",
    comparisonRows: [
      { criterion: "Detection speed", nova: "Daily automated 0–100 scan", alternative: "Weekly manual checks after CPA rises" },
      { criterion: "Frequency + CTR weighting", nova: "Unified deterministic rubric", alternative: "Ad-hoc eyeballing per buyer" },
      { criterion: "Time to replacement draft", nova: "< 2 minutes in Motion Studio", alternative: "3–7 days waiting on editors" },
      { criterion: "Live spend risk", nova: "Uploads PAUSED only", alternative: "Manual upload mistakes" },
    ],
    sections: [
      {
        heading: "How the 0–100 Fatigue Score works",
        body: "Frequency above 2.5x starts accumulating saturation weight (up to 36 points). CTR drops of 18–30%+ add up to 30 points. ROAS decay adds up to 26 points, weighted by meaningful spend (up to 8 points). Ads at 48+ flag as Fatigued; 70+ flag as Critical.",
      },
      {
        heading: "Swap the first 2.5 seconds first",
        body: "Most winning ads do not die because the product stopped working — the audience simply memorized frame zero. Rotating the opening kinetic hook keeps proven offers running weeks longer.",
      },
    ],
    faqs: [
      { q: "Can I use Fatigue Radar before Meta App Review?", a: "Yes. Export a standard CSV from Meta Ads Manager and upload it directly in /dashboard/ad-engine for instant fatigue scoring." },
      { q: "What Meta API permissions does NOVA request?", a: "Standard ads_read for metrics ingestion and ads_management solely to push new creatives as PAUSED drafts." },
    ],
  },
  {
    section: "solutions",
    slug: "dtc-agencies",
    eyebrow: "SOLUTION · AGENCIES",
    title: "High-Velocity Motion Ads for Performance Agencies",
    description: "Ship crisp weekly creative refreshes across unlimited client stores with zero GPU overhead and shareable Cloudflare R2 links.",
    directAnswer: "NOVA Scale lets performance agencies manage unlimited client stores, render up to 750 cloud 1080p motion ads per month on zero-egress Cloudflare R2, and push white-label PAUSED drafts directly into each client's Meta Ads account.",
    highlights: [
      "Unlimited client stores & ad accounts on Scale ($499/mo)",
      "8 agency-grade Swiss & kinetic templates ready out of the box",
      "Zero-watermark MP4 + editable HyperFrames HTML exports",
      "Zero-egress R2 CDN links for fast Slack/client approvals",
    ],
    alternativeLabel: "Freelance After Effects",
    comparisonRows: [
      { criterion: "Turnaround per 10 variants", nova: "Under 10 minutes", alternative: "3–5 business days" },
      { criterion: "Monthly cost for 200 renders", nova: "$249/mo (Growth)", alternative: "$4,000–$12,000/mo" },
      { criterion: "Brand consistency", nova: "Locked Brand Kit + tokens", alternative: "Varies per freelancer" },
      { criterion: "Multi-ratio resizing", nova: "Instant 9:16, 4:5, 1:1", alternative: "Extra billed hours" },
    ],
    sections: [
      {
        heading: "Keep senior motion designers on hero films",
        body: "Use human directors for flagship brand launches — and automate weekly hook refreshes, price-drop tests, and proof cards with NOVA's deterministic HyperFrames engine.",
      },
    ],
    faqs: [
      { q: "Are client exports watermarked?", a: "Never on paid plans. Every MP4 and HyperFrames HTML bundle is clean and white-label." },
    ],
  },
  {
    section: "solutions",
    slug: "saas-launch-motion",
    eyebrow: "SOLUTION · SAAS",
    title: "Product Motion Ads for B2B & PLG SaaS Teams",
    description: "Turn crisp landing pages, live metrics and pricing advantages into kinetic launch reels and LinkedIn/Meta retargeting ads.",
    directAnswer: "Paste your SaaS URL into NOVA to turn live positioning, verified screenshots and pricing highlights into crisp 30fps editorial motion graphics — without recording awkward talking-head scripts.",
    highlights: [
      "Tested live on first-party SaaS (novaemail.online & citeshelf.online)",
      "Editorial Type Morph & Receipt Ledger templates built for B2B",
      "Real monospace metric callouts with zero fabricated stats",
      "Instant export for Meta, LinkedIn, X and Product Hunt",
    ],
    alternativeLabel: "Generic Stock Slides",
    comparisonRows: [
      { criterion: "Typography sharpness", nova: "Crisp native browser vector fonts", alternative: "Compressed low-res templates" },
      { criterion: "Setup time", nova: "60 seconds from live URL", alternative: "Hours assembling timelines" },
      { criterion: "Pricing transparency", nova: "Real numbers straight from DOM", alternative: "Manual copy-paste" },
      { criterion: "Code portability", nova: "Downloadable GSAP HTML", alternative: "Locked proprietary editor" },
    ],
    sections: [
      {
        heading: "Built for zero-fluff product marketing",
        body: "Modern B2B buyers skip synthetic spokespeople instantly. Show the headline, the real product visual, the pricing truth, and a clear CTA inside 10 sharp seconds.",
      },
    ],
    faqs: [
      { q: "Does it work for non-Shopify websites?", a: "Yes. Any public HTTPS website works directly through NOVA's SSRF-safe URL scanner." },
    ],
  },
  // COMPARE (VS)
  {
    section: "vs",
    slug: "arcads",
    eyebrow: "COMPARE · VS ARCADS",
    title: "NOVA vs Arcads: Motion Graphics vs AI Avatars",
    description: "Compare NOVA's HyperFrames + GSAP real-product motion ad engine against synthetic lip-synced AI avatar ads.",
    directAnswer: "Arcads specializes in lip-synced synthetic AI avatars, whereas NOVA produces crisp HyperFrames + GSAP motion-graphics ads using your real product photos, live offers, and Meta Ads fatigue automation — with zero uncanny avatars.",
    highlights: [
      "Zero synthetic lip-sync or uncanny-valley ad fatigue",
      "100% real product visuals with sharp vector typography",
      "Includes built-in Meta Ads fatigue radar + PAUSED draft push",
      "Editable standalone HyperFrames + GSAP code exports",
    ],
    alternativeLabel: "Arcads (AI Avatars)",
    comparisonRows: [
      { criterion: "Creative format", nova: "HyperFrames + GSAP motion graphics", alternative: "Synthetic AI talking avatars" },
      { criterion: "Product accuracy", nova: "Exact real product media", alternative: "Avatar-led, product secondary" },
      { criterion: "Meta Ads fatigue radar", nova: "Built in (0–100 score)", alternative: "Not core focus" },
      { criterion: "PAUSED draft upload", nova: "Native Meta API push", alternative: "Manual download/upload" },
      { criterion: "Editable source export", nova: "Standalone GSAP HTML + MP4", alternative: "Rendered video only" },
    ],
    sections: [
      {
        heading: "Why audiences scroll past synthetic avatars",
        body: "Shoppers now recognize AI lip-sync inside one second, eroding trust for premium DTC and SaaS brands. Crisp editorial motion design delivers higher brand authority while keeping per-ad render costs near zero.",
      },
    ],
    faqs: [
      { q: "Does NOVA forbid using AI avatars in its Motion Engine?", a: "Yes — the Motion Ad Engine focuses strictly on real product media, typography and verified copy so your brand never feels cheap." },
    ],
  },
  {
    section: "vs",
    slug: "creatify",
    eyebrow: "COMPARE · VS CREATIFY",
    title: "NOVA vs Creatify: Deterministic GSAP vs Template Avatars",
    description: "Why performance teams choose NOVA's HyperFrames + GSAP engine and Meta Ads fatigue loop over avatar-first URL-to-video tools.",
    directAnswer: "Unlike avatar-heavy URL-to-video apps, NOVA pairs deterministic 30fps GSAP motion-graphics rendering on Cloudflare R2 with automated Meta Ads fatigue scoring and Shopify SKU sync.",
    highlights: [
      "Frame-accurate GSAP easing curves (zero glitchy transitions)",
      "Same URL-to-ad speed without stock avatar fatigue",
      "Direct Meta Ads Manager CSV + API fatigue scoring",
      "Built-in Llama 3.3 direct-response hook generation",
    ],
    alternativeLabel: "Creatify",
    comparisonRows: [
      { criterion: "Core visual style", nova: "Agency Swiss & kinetic motion", alternative: "UGC avatar templates" },
      { criterion: "Deterministic 30fps export", nova: "Headless Chromium + FFmpeg", alternative: "Cloud avatar pipeline" },
      { criterion: "Fatigue detection", nova: "Automated daily 0–100 radar", alternative: "Separate tool needed" },
      { criterion: "Zero-egress CDN storage", nova: "Cloudflare R2 included", alternative: "Platform hosted" },
    ],
    sections: [
      {
        heading: "Built like code, feels like a design studio",
        body: "Because every NOVA ad is an actual HyperFrames + GSAP HTML scene, typography scales cleanly across 9:16, 4:5 and 1:1 with zero cropped text or muddy re-encoding.",
      },
    ],
    faqs: [
      { q: "Can developers tweak exported NOVA ads?", a: "Yes — every export is clean HTML + GSAP 3.12 with a deterministic window.__hfSeek(t) hook." },
    ],
  },
  {
    section: "vs",
    slug: "pencil-ai",
    eyebrow: "COMPARE · VS PENCIL",
    title: "NOVA vs Pencil: Self-Serve Speed Without Enterprise Lock-In",
    description: "Compare transparent self-serve pricing ($99–$499/mo) and deterministic HyperFrames motion ads against enterprise creative suites.",
    directAnswer: "NOVA delivers self-serve Meta Ads fatigue detection, Shopify sync, and deterministic HyperFrames + GSAP motion rendering starting at $99/mo with instant free scanning — no sales calls or annual enterprise contracts.",
    highlights: [
      "Instant free live URL scan without creating an account",
      "Transparent USD pricing: $99 / $249 / $499 per month",
      "Exportable open GSAP HTML code — zero vendor lock-in",
      "PAUSED draft push enforces human spend sign-off",
    ],
    alternativeLabel: "Enterprise Ad Suites",
    comparisonRows: [
      { criterion: "Onboarding", nova: "Instant self-serve + free scan", alternative: "Demo calls & sales gating" },
      { criterion: "Starter pricing", nova: "$99/mo transparent", alternative: "Higher enterprise retainers" },
      { criterion: "Render engine", nova: "Open HyperFrames + GSAP HTML", alternative: "Closed template engine" },
      { criterion: "Spend safety", nova: "Hard-coded PAUSED uploads", alternative: "Config-dependent" },
    ],
    sections: [
      {
        heading: "Start testing today, scale when ROAS moves",
        body: "Test your first store URL right on the homepage, generate five Llama 3.3 hooks, watch the motion preview play live, and export before paying a dollar.",
      },
    ],
    faqs: [
      { q: "Do I need an annual contract?", a: "No. Cancel anytime on monthly billing, or choose annual billing to get 2 months free." },
    ],
  },
  {
    section: "vs",
    slug: "manual-editors",
    eyebrow: "COMPARE · VS MANUAL EDITING",
    title: "NOVA vs Manual After Effects Editing for Weekly Ad Tests",
    description: "Keep human editors on hero brand films while automating weekly hook variations, offers and ratio resizes in the cloud.",
    directAnswer: "Manual motion editing excels at flagship quarterly campaigns, while NOVA automates the high-volume weekly hook tests, price-anchor updates and 9:16/4:5/1:1 resizes in under two minutes per batch.",
    highlights: [
      "Eliminates repetitive resizing across 9:16, 4:5 and 1:1",
      "Test 5 fresh hooks before spending designer hours",
      "Instant copy updates when prices or stock shift",
      "Frees creative teams for shoots and concepting",
    ],
    alternativeLabel: "Manual After Effects",
    comparisonRows: [
      { criterion: "5 hook variations", nova: "~90 seconds in browser", alternative: "2–4 days revision cycle" },
      { criterion: "Multi-ratio export", nova: "1-click 9:16 + 4:5 + 1:1", alternative: "Manual keyframe re-layout" },
      { criterion: "Live offer sync", nova: "Direct Shopify / URL pull", alternative: "Manual Slack briefs" },
      { criterion: "Best role", nova: "Weekly creative testing loop", alternative: "Quarterly hero brand film" },
    ],
    sections: [
      {
        heading: "Validate winning angles first, polish winners later",
        body: "Data beats guessing. Use NOVA to test five different opening headlines and visual rhythms this week, identify the top CTR winner inside Meta Ads, then double down.",
      },
    ],
    faqs: [
      { q: "Does NOVA require local software or a fast Mac?", a: "No. Every preview runs in the browser and every 1080p MP4 renders 100% in the cloud." },
    ],
  },
  // GUIDES
  {
    section: "guides",
    slug: "detect-meta-ads-fatigue",
    eyebrow: "PLAYBOOK · META ADS",
    title: "How to Detect Meta Ads Creative Fatigue Before ROAS Crashes",
    description: "The exact frequency, CTR decay and ROAS thresholds performance marketers use to trigger timely creative refreshes.",
    directAnswer: "Meta Ads creative fatigue typically starts when 7-day frequency crosses 2.5x–3.2x alongside an 18%+ drop in link CTR compared to the previous 28-day baseline. Catching fatigue at score 48/100 preserves CPA before returns collapse.",
    highlights: [
      "Watch frequency > 2.5x on prospecting & > 4.0x on retargeting",
      "Compare rolling 7d CTR vs 28d baseline (flag at -18% and -30%)",
      "Refresh the opening 2.5s hook before killing a winning body",
      "Always upload replacements as PAUSED drafts for clean testing",
    ],
    alternativeLabel: "Reactive Pause",
    comparisonRows: [
      { criterion: "0–27 (Healthy)", nova: "Keep scaling; prep 1 backup", alternative: "No action" },
      { criterion: "28–47 (Watch)", nova: "Draft fresh opening hook", alternative: "Ignored until drop" },
      { criterion: "48–69 (Fatigued)", nova: "Queue 2 new motion templates", alternative: "CPA already climbing" },
      { criterion: "70–100 (Critical)", nova: "Launch 3 fresh PAUSED drafts", alternative: "Emergency budget cut" },
    ],
    sections: [
      {
        heading: "The 3-signal rule beats single-metric panic",
        body: "A one-day ROAS dip can just be attribution lag. Combining frequency saturation, link CTR decay, and ROAS delta against spend filters out noise and isolates real creative burnout.",
      },
    ],
    faqs: [
      { q: "How often should DTC stores refresh Meta hooks?", a: "Stores spending $5k–$30k/month typically benefit from 3–6 fresh motion variations every 7–14 days." },
    ],
  },
  {
    section: "guides",
    slug: "hyperframes-motion-ads-vs-ai-avatars",
    eyebrow: "PLAYBOOK · CREATIVE",
    title: "HyperFrames Motion Graphics vs AI Avatars in 2026 Paid Social",
    description: "Why programmatic HTML/GSAP motion ads with real product photos outperform generic synthetic avatars on brand trust and unit cost.",
    directAnswer: "HyperFrames + GSAP motion ads combine real product photography with crisp browser-rendered typography and physics-based easing — giving brands 100% accurate product visuals at near-zero render cost, unlike diffusion avatars that distort labels.",
    highlights: [
      "Vector typography remains sharp under Meta video compression",
      "Exact packaging, UI screenshots and color tokens preserved",
      "Reproducible deterministic 30fps renders via headless Chromium",
      "Easy localization across markets by swapping JSON copy",
    ],
    alternativeLabel: "Synthetic Avatar Video",
    comparisonRows: [
      { criterion: "Brand safety", nova: "Exact approved assets only", alternative: "Generative hallucination risk" },
      { criterion: "Text legibility (muted)", nova: "High-contrast kinetic type", alternative: "Tiny auto-captions" },
      { criterion: "Render cost at scale", nova: "Pennies per 100 MP4s", alternative: "GPU bill scales linearly" },
      { criterion: "Multi-language update", nova: "Swap JSON string & re-render", alternative: "Re-synthesize voice & lips" },
    ],
    sections: [
      {
        heading: "Design for muted feeds first",
        body: "Most mobile social impressions start on mute. Kinetic typography timed to crisp 2.5-second scene beats communicates the hook visually even with sound completely off.",
      },
    ],
    faqs: [
      { q: "What resolution does NOVA export?", a: "Full HD 1080x1920 (9:16), 1080x1350 (4:5), and 1080x1080 (1:1) H.264 yuv420p at 30 fps." },
    ],
  },
  {
    section: "guides",
    slug: "high-converting-9x16-hook-formulas",
    eyebrow: "PLAYBOOK · HOOKS",
    title: "5 High-Converting 9:16 Motion Hook Formulas for Meta Reels",
    description: "Practical, non-clickbait 4-beat structures (Hook, Product, Proof, CTA) designed for 10-second mobile performance ads.",
    directAnswer: "A strong 10-second motion ad allocates 0–2.5s to a high-contrast pattern interrupt, 2.5–5.5s to the real product and price anchor, 5.5–8.0s to concrete proof bullets, and 8.0–10.0s to a bold single-action CTA card.",
    highlights: [
      "Beat 1 (0–2.5s): 4–7 words max in bold display type",
      "Beat 2 (2.5–5.5s): Real product frame + offer pill",
      "Beat 3 (5.5–8.0s): Verified metric or 3 checkmark truths",
      "Beat 4 (8.0–10.0s): Direct CTA button + exact domain",
    ],
    alternativeLabel: "Slow Brand Intros",
    comparisonRows: [
      { criterion: "Frame zero", nova: "Core benefit immediately visible", alternative: "3-second logo fade-in" },
      { criterion: "Word count in hook", nova: "4–7 punchy words", alternative: "Paragraph blocks" },
      { criterion: "Proof format", nova: "Real specs & transparent pricing", alternative: "Vague superlatives" },
      { criterion: "Safe zones (Reels UI)", nova: "Generous vertical margins", alternative: "Text covered by buttons" },
    ],
    sections: [
      {
        heading: "Respect Reels & Stories safe zones",
        body: "Keep headlines and CTA buttons well inside the top 14% and bottom 20% margins so Instagram's username, caption and action rail never obscure your message.",
      },
    ],
    faqs: [
      { q: "Are all 8 NOVA templates built on 4-beat pacing?", a: "Yes — every template ships with clean 0–10s beats that scrub smoothly in both the browser preview and cloud MP4 export." },
    ],
  },
  {
    section: "guides",
    slug: "paused-draft-creative-testing-workflow",
    eyebrow: "PLAYBOOK · WORKFLOW",
    title: "The Safe PAUSED-Draft Creative Testing Workflow for Meta Ads",
    description: "How to automate creative production and uploads without ever giving an AI tool unchecked permission to burn ad budget.",
    directAnswer: "Automate discovery, hook drafting, 1080p rendering and Meta Ads upload — but hard-lock every API call to status: PAUSED. Your team spends 5 minutes reviewing finished ads in Ads Manager instead of 5 hours building them.",
    highlights: [
      "Automation handles 90% of repetitive production work",
      "Humans retain 100% final approval over budget & claims",
      "Zero accidental launches on typos or out-of-stock SKUs",
      "Clean naming convention links every draft back to template & ratio",
    ],
    alternativeLabel: "Auto-Live Scripts",
    comparisonRows: [
      { criterion: "Production speed", nova: "Fully automated cloud renders", alternative: "Fully automated" },
      { criterion: "Accidental spend risk", nova: "Zero (PAUSED enforced)", alternative: "High if rule misfires" },
      { criterion: "Compliance / claim review", nova: "Mandatory human gate", alternative: "Post-rejection cleanup" },
      { criterion: "Account safety", nova: "High (clean policy trail)", alternative: "Elevated ban risk" },
    ],
    sections: [
      {
        heading: "Why server-side PAUSED matters",
        body: "In NOVA, the upload route does not even accept an ACTIVE status parameter from the client. Every draft lands cleanly inside Meta Ads Manager ready for your final QA check.",
      },
    ],
    faqs: [
      { q: "Can I review the MP4 before sending it to Meta?", a: "Yes — every variation plays live inside the browser and renders to a private Cloudflare R2 preview link before you click Push PAUSED Draft." },
    ],
  },
];

export function getSeoArticle(section: SeoArticle["section"], slug: string): SeoArticle | undefined {
  return SEO_ARTICLES.find((a) => a.section === section && a.slug === slug);
}

export function getSeoArticlesBySection(section: SeoArticle["section"]): SeoArticle[] {
  return SEO_ARTICLES.filter((a) => a.section === section);
}
