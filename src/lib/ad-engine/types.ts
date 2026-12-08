export type AspectRatio = "9:16" | "4:5" | "1:1";

export type TemplateId =
  | "kinetic-hook"
  | "price-drop-flash"
  | "verified-proof"
  | "before-after-split"
  | "product-orbit-3d"
  | "metric-ticker"
  | "editorial-manychat"
  | "urgency-launch";

export type FatigueLevel = "healthy" | "watch" | "fatigued" | "critical";

export interface MotionTemplateSpec {
  id: TemplateId;
  name: string;
  tag: string;
  funnelStage: "TOF Cold" | "MOF Proof" | "BOF Retargeting";
  durationSec: number;
  summary: string;
  beats: Array<{ label: string; start: number; end: number; role: string }>;
  accent: string;
  surface: string;
  secondarySurface: string;
  ink: string;
  ratios: AspectRatio[];
}

export interface MotionAdPayload {
  brandName: string;
  domain: string;
  productTitle: string;
  hookHeadline: string;
  subheadline: string;
  offerBadge: string;
  priceLabel: string;
  proofQuote: string;
  proofMetricLabel: string;
  proofMetricValue: string;
  bullets: string[];
  ctaText: string;
  imageUrl: string;
  accentColor: string;
  templateId: TemplateId;
  ratio: AspectRatio;
}

export interface GeneratedHook {
  angle: string;
  funnel: "TOF" | "MOF" | "BOF";
  headline: string;
  subheadline: string;
  cta: string;
  recommendedTemplate: TemplateId;
  rationale: string;
}

export interface ScanPillar {
  id: string;
  label: string;
  score: number;
  maxScore: number;
  status: "pass" | "warn" | "gap";
  detail: string;
}

export interface StoreAdScanResult {
  url: string;
  domain: string;
  brandName: string;
  title: string;
  description: string;
  priceLabel: string;
  currency: string;
  imageUrl: string;
  images: string[];
  platform: string;
  readinessScore: number;
  grade: string;
  pillars: ScanPillar[];
  hooks: GeneratedHook[];
  hookProvider: "workers-ai" | "deterministic";
  samplePayload: MotionAdPayload;
  scannedAt: string;
  isPreset?: boolean;
}

export interface AdProductRow {
  id: string;
  user_id: string;
  store_id: string | null;
  domain: string;
  source_url: string;
  title: string;
  brand_name: string;
  description: string;
  price_label: string;
  image_url: string;
  platform: string;
  readiness_score: number;
  created_at: string;
}

export interface MetaMetricRow {
  id: string;
  user_id: string;
  ad_external_id: string;
  ad_name: string;
  campaign_name: string;
  spend_usd: number;
  impressions: number;
  clicks: number;
  ctr_pct: number;
  prev_ctr_pct: number;
  frequency: number;
  roas: number;
  prev_roas: number;
  cpa_usd: number;
  fatigue_score: number;
  fatigue_level: FatigueLevel;
  recommendation: string;
  recorded_at: string;
}

export interface AdCreativeRow {
  id: string;
  user_id: string;
  product_id: string | null;
  title: string;
  template_id: TemplateId;
  ratio: AspectRatio;
  status: "draft" | "queued" | "rendering" | "rendered" | "uploaded_paused" | "failed";
  payload_json: string;
  r2_mp4_url: string;
  r2_thumb_url: string;
  meta_ad_id: string;
  meta_status: string;
  created_at: string;
  updated_at: string;
}
