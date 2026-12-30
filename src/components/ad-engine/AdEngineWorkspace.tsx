"use client";

import FashionStudio from "./FashionStudio";
import Link from "next/link";
import ShopifyToken from "@/components/ad-engine/ShopifyToken";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Download,
  ExternalLink,
  Film,
  Layers,
  Loader2,
  Package,
  Plug,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from "lucide-react";
import { CLIENT_SPECIMENS } from "@/lib/ad-engine/specimens";
import { MOTION_TEMPLATES } from "@/lib/ad-engine/templates";
import type {
  AdCreativeRow,
  AdProductRow,
  AspectRatio,
  GeneratedHook,
  MetaMetricRow,
  MotionAdPayload,
  TemplateId,
} from "@/lib/ad-engine/types";
import HyperFramesAdStage from "./HyperFramesAdStage";

type TabId = "overview" | "products" | "fatigue" | "studio" | "drafts" | "integrations";

interface StoreRow {
  id: string;
  provider: string;
  shop_domain: string;
  status: string;
  last_sync_at: string | null;
  created_at: string;
}

interface MetaAccountRow {
  id: string;
  ad_account_id: string;
  account_name: string;
  currency: string;
  status: string;
  last_sync_at: string | null;
}

interface RenderJobRow {
  id: string;
  creative_id: string;
  runner_ref: string;
  status: string;
  error_message: string;
  output_url: string;
  created_at: string;
}

interface OverviewData {
  stores: StoreRow[];
  products: AdProductRow[];
  metaAccounts: MetaAccountRow[];
  metrics: MetaMetricRow[];
  creatives: AdCreativeRow[];
  renderJobs: RenderJobRow[];
  fatigueSummary: {
    total: number;
    healthy: number;
    watch: number;
    fatigued: number;
    critical: number;
    totalSpendUsd: number;
    avgFatigueScore: number;
  };
  integrations: {
    d1: boolean;
    r2: boolean;
    workersAi: boolean;
    shopify: boolean;
    meta: boolean;
    renderRunner: boolean;
    novamail: boolean;
    stripeAdPlans: boolean;
  };
}

const ACCENT_SWATCHES = [
  { hex: "#D7FF00", label: "Acid Lime" },
  { hex: "#10B981", label: "Emerald" },
  { hex: "#F59E0B", label: "Amber" },
  { hex: "#38BDF8", label: "Sky" },
  { hex: "#FB923C", label: "Tangerine" },
  { hex: "#F5F5F0", label: "Paper White" },
];

const SAMPLE_CSV_FORMAT = `Ad ID,Ad Name,Campaign Name,Amount Spent (USD),Impressions,Link Clicks,CTR (link click-through rate),prev_ctr,Frequency,Purchase ROAS,prev_roas,Cost per Purchase
ad_demo_01,Static_Banner_Q4_v1,TOF_Broad_Prospecting,1450.00,98200,726,0.74,1.52,4.45,1.28,2.65,54.20
ad_demo_02,Carousel_Features_v2,MOF_Retargeting_30d,640.00,42100,484,1.15,1.48,3.40,2.05,2.70,31.10
ad_demo_03,Motion_Kinetic_Hook_v1,TOF_Broad_Prospecting,920.00,67400,1246,1.85,1.72,1.90,3.18,2.95,19.80`;

function levelStyle(level: string): { color: string; bg: string } {
  if (level === "critical") return { color: "#EF4444", bg: "rgba(239,68,68,0.14)" };
  if (level === "fatigued") return { color: "#FB923C", bg: "rgba(251,146,60,0.14)" };
  if (level === "watch") return { color: "#F59E0B", bg: "rgba(245,158,11,0.14)" };
  return { color: "#10B981", bg: "rgba(16,185,129,0.14)" };
}

function resolveInitialTab(raw: string | null): TabId {
  if (
    raw === "overview" ||
    raw === "products" ||
    raw === "fatigue" ||
    raw === "studio" ||
    raw === "drafts" ||
    raw === "integrations"
  ) {
    return raw;
  }
  return "overview";
}

function resolveInitialPayload(tplParam: string | null): MotionAdPayload {
  const base = CLIENT_SPECIMENS["novaemail.online"];
  const found = MOTION_TEMPLATES.find((t) => t.id === tplParam);
  if (found) {
    return { ...base, templateId: found.id, accentColor: found.accent };
  }
  return base;
}

export default function AdEngineWorkspace() {
  const sp = useSearchParams();
  const tplParam = sp.get("template");
  const tabParam = sp.get("tab");
  const urlParam = sp.get("url") || "";
  const subscribedParam = sp.get("subscribed") === "true";
  const shopifyMsg = sp.get("shopify");
  const metaMsg = sp.get("meta");

  const [tab, setTab] = useState<TabId>(() =>
    urlParam ? "products" : tplParam ? "studio" : resolveInitialTab(tabParam),
  );
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ kind: "ok" | "err" | "info"; text: string } | null>(null);

  // Products state
  const [scanUrl, setScanUrl] = useState(() => urlParam);
  const [busyShopSync, setBusyShopSync] = useState(false);
  const [busyScan, setBusyScan] = useState(false);
  const [shopDomain, setShopDomain] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    brandName: "",
    title: "",
    sourceUrl: "",
    priceLabel: "",
    imageUrl: "",
    description: "",
  });

  // Meta CSV fatigue state
  const [csvText, setCsvText] = useState("");
  const [busyCsv, setBusyCsv] = useState(false);

  const [format,chooseFormat]=useState<"motion"|"look"|"ugc"|"commercial">("motion");
  const [gallery,setGallery]=useState<Record<string,string[]>>({});
  // Motion Studio state
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [creativeTitle, setCreativeTitle] = useState("NovaMail · Kinetic Hook (9:16)");
  const [payload, setPayload] = useState<MotionAdPayload>(() => resolveInitialPayload(tplParam));
  useEffect(() => {
    if (sp.get("preview") !== "1") return;
    const raw = sessionStorage.getItem("nova-preview");
    if (!raw) return;
    void import("@/lib/ad-engine/validation").then(({ motionPayloadSchema }) => {
      try {
        const parsed = motionPayloadSchema.safeParse(JSON.parse(raw));
        if (!parsed.success) return;
        const item = parsed.data as MotionAdPayload;
        const refs=JSON.parse(raw).images;
        if(Array.isArray(refs))setGallery({[item.imageUrl]:refs.filter(x=>typeof x==="string")});
        setPayload(item);
        chooseFormat("commercial");
        setCreativeTitle(item.productTitle.slice(0, 110));
        window.dispatchEvent(new CustomEvent("nova:preview", { detail: "nova_editor_open" }));
        window.gtag?.("event", "nova_editor_open");
      } catch { /* A stale preview must not block the editor. */ }
    });
  }, [sp]);
  const [hooks, setHooks] = useState<GeneratedHook[]>([]);
  const [hookProvider, setHookProvider] = useState<string>("");
  const [busyHooks, setBusyHooks] = useState(false);
  const [busySave, setBusySave] = useState(false);
  const [busyRenderId, setBusyRenderId] = useState<string | null>(null);

  // Meta PAUSED push state
  const [pushAdSetId, setPushAdSetId] = useState("");
  const [pushPageId, setPushPageId] = useState("");
  const [pushCta, setPushCta] = useState<"SHOP_NOW" | "LEARN_MORE" | "GET_OFFER" | "SIGN_UP">(
    "LEARN_MORE",
  );
  const [busyPushId, setBusyPushId] = useState<string | null>(null);

  const notify = (kind: "ok" | "err" | "info", text: string) => setToast({ kind, text });

  const refreshOverview = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await fetch("/api/ad-engine/overview", { cache: "no-store" });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        notify("err", err.error || `Failed to load workspace (HTTP ${res.status}).`);
        return;
      }
      const json = (await res.json()) as OverviewData;
      setData(json);
    } catch {
      notify("err", "Network error loading Ad Engine workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/ad-engine/overview", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as OverviewData;
        if (!cancelled) setData(json);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleScanProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanUrl.trim()) return;
    setBusyScan(true);
    try {
      const res = await fetch("/api/ad-engine/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "scan", url: scanUrl.trim() }),
      });
      const rawText = await res.text();
      let json: {
        error?: string;
        product?: AdProductRow;
        scan?: { images?:string[]; hooks: GeneratedHook[]; hookProvider: string; samplePayload: MotionAdPayload };
      } = {};
      try {
        json = JSON.parse(rawText);
      } catch {
        json = { error: `Could not read that URL (HTTP ${res.status}). Try Manual Product Entry below.` };
      }
      if (!res.ok) {
        notify("err", json.error || `Could not scan product URL (HTTP ${res.status}).`);
        return;
      }
      setScanUrl("");
      if (json.product && json.scan) {
        setSelectedProductId(json.product.id);
        const pictures=json.scan.images??[];
        const key=json.scan.samplePayload.imageUrl;
        setGallery(prev=>({...prev,[key]:pictures}));
        setTab("studio");
        setPayload(json.scan.samplePayload);
        chooseFormat("commercial");
        setCreativeTitle(`${json.product.brand_name} · ${json.product.title.slice(0, 32)}`);
        setHooks(json.scan.hooks);
        setHookProvider(json.scan.hookProvider);
      }
      notify("ok", `Scanned & saved ${json.product?.title || "product"} to catalog.`);
      await refreshOverview();
    } catch {
      notify("err", "Network error scanning product URL.");
    } finally {
      setBusyScan(false);
    }
  };

  const handleShopifyPublicSync = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = shopDomain.trim();
    if (!clean) return;
    setBusyShopSync(true);
    try {
      const normalized = clean.includes(".") ? clean : `${clean}.myshopify.com`;
      const res = await fetch("/api/ad-engine/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "shopify_catalog", url: normalized, limit: 6 }),
      });
      const rawText = await res.text();
      let json: { error?: string; imported?: number; domain?: string } = {};
      try {
        json = JSON.parse(rawText);
      } catch {
        json = { error: `Shopify catalog sync failed (HTTP ${res.status}).` };
      }
      if (!res.ok) {
        notify("err", json.error || "Could not import Shopify catalog.");
        return;
      }
      setShopDomain("");
      notify("ok", `Imported ${json.imported ?? 0} real products from ${json.domain || normalized}!`);
      await refreshOverview();
    } catch {
      notify("err", "Network error syncing Shopify catalog.");
    } finally {
      setBusyShopSync(false);
    }
  };

  const handleManualProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyScan(true);
    try {
      const res = await fetch("/api/ad-engine/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "manual", ...manualForm }),
      });
      const json = (await res.json()) as { error?: string; product?: AdProductRow };
      if (!res.ok) {
        notify("err", json.error || "Failed to save manual product.");
        return;
      }
      setManualForm({
        brandName: "",
        title: "",
        sourceUrl: "",
        priceLabel: "",
        imageUrl: "",
        description: "",
      });
      setManualOpen(false);
      notify("ok", `Saved "${json.product?.title || "product"}".`);
      await refreshOverview();
    } catch {
      notify("err", "Network error saving manual product.");
    } finally {
      setBusyScan(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      const res = await fetch(`/api/ad-engine/products?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        notify("err", "Failed to delete product.");
        return;
      }
      notify("info", "Product removed.");
      await refreshOverview();
    } catch {
      notify("err", "Network error deleting product.");
    }
  };

  const loadProductInStudio = (p: AdProductRow) => {
    setSelectedProductId(p.id);
    setPayload((prev) => ({
      ...prev,
      brandName: p.brand_name || p.domain,
      domain: p.domain,
      productTitle: p.title.slice(0, 56),
      hookHeadline: `Upgrade With ${p.brand_name || p.domain}.`,
      subheadline: (p.description || `Explore ${p.title} on ${p.domain}.`).slice(0, 120),
      offerBadge: p.price_label ? `OFFER · ${p.price_label}` : p.platform.toUpperCase(),
      priceLabel: p.price_label || p.domain,
      proofQuote: (p.description || `Verified asset from ${p.domain}.`).slice(0, 110),
      proofMetricLabel: "READINESS",
      proofMetricValue: `${p.readiness_score}/100`,
      imageUrl: p.image_url || "",
    }));
    chooseFormat(p.image_url?"commercial":"motion");
    setCreativeTitle(`${p.brand_name || p.domain} · ${p.title.slice(0, 32)}`);
    setTab("studio");
    notify("info", `Loaded "${p.title}" into Motion Studio.`);
  };

  const handleImportCsv = async () => {
    if (!csvText.trim()) return;
    setBusyCsv(true);
    try {
      const res = await fetch("/api/ad-engine/meta/import-csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText }),
      });
      const json = (await res.json()) as {
        error?: string;
        imported?: number;
        critical?: number;
        fatigued?: number;
      };
      if (!res.ok) {
        notify("err", json.error || "Could not parse Meta Ads CSV.");
        return;
      }
      notify(
        "ok",
        `Imported ${json.imported} ad(s): ${json.critical} critical, ${json.fatigued} fatigued.`,
      );
      setCsvText("");
      await refreshOverview();
    } catch {
      notify("err", "Network error importing CSV.");
    } finally {
      setBusyCsv(false);
    }
  };

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
  };

  const handleGenerateHooks = async (fatigueContext?: string) => {
    setBusyHooks(true);
    try {
      const res = await fetch("/api/ad-engine/hooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName: payload.brandName,
          productTitle: payload.productTitle,
          description: payload.subheadline,
          priceLabel: payload.priceLabel,
          domain: payload.domain,
          fatigueContext,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        hooks?: GeneratedHook[];
        provider?: string;
      };
      if (!res.ok || !json.hooks) {
        notify("err", json.error || "Failed to generate hooks.");
        return;
      }
      setHooks(json.hooks);
      setHookProvider(json.provider || "deterministic");
      if (json.hooks[0]) {
        const first = json.hooks[0];
        const tpl = MOTION_TEMPLATES.find((t) => t.id === first.recommendedTemplate);
        setPayload((prev) => ({
          ...prev,
          hookHeadline: first.headline,
          subheadline: first.subheadline,
          ctaText: first.cta,
          templateId: first.recommendedTemplate,
          accentColor: tpl?.accent || prev.accentColor,
        }));
      }
      notify(
        "ok",
        `Generated ${json.hooks.length} fresh angles (${json.provider === "workers-ai" ? "Meta Llama 3.3 70B" : "deterministic"}).`,
      );
    } catch {
      notify("err", "Network error generating hooks.");
    } finally {
      setBusyHooks(false);
    }
  };

  const handleSaveCreative = async () => {
    setBusySave(true);
    try {
      const res = await fetch("/api/ad-engine/creatives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: creativeTitle.trim() || `${payload.brandName} · ${payload.templateId}`,
          productId: selectedProductId,
          payload,
        }),
      });
      const json = (await res.json()) as { error?: string; creative?: AdCreativeRow };
      if (!res.ok) {
        notify("err", json.error || "Could not save creative draft.");
        return;
      }
      notify("ok", `Saved draft "${json.creative?.title}" (locked PAUSED).`);
      await refreshOverview();
    } catch {
      notify("err", "Network error saving creative.");
    } finally {
      setBusySave(false);
    }
  };

  const handleQueueRender = async (creativeId?: string) => {
    const key = creativeId || "inline";
    setBusyRenderId(key);
    try {
      const res = await fetch("/api/ad-engine/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          creativeId
            ? { creativeId }
            : {
                title: creativeTitle.trim() || `${payload.brandName} · ${payload.templateId}`,
                productId: selectedProductId,
                payload,
              },
        ),
      });
      const rawText = await res.text();
      let json: {
        error?: string;
        mode?: string;
        message?: string;
        downloadUrl?: string;
      } = {};
      try {
        json = JSON.parse(rawText);
      } catch {
        json = { error: `Failed to queue cloud render (HTTP ${res.status}).` };
      }
      if (!res.ok) {
        notify("err", json.error || "Failed to queue cloud render.");
        return;
      }
      notify(
        json.mode === "dispatched_cloud_mp4" || json.mode === "queued_cloud_mp4" ? "ok" : "info",
        json.message || "Render queued.",
      );
      await refreshOverview();
      setTab("drafts");
    } catch {
      notify("err", "Network error queueing render.");
    } finally {
      setBusyRenderId(null);
    }
  };

  const handlePushPausedMeta = async (creativeId: string) => {
    setBusyPushId(creativeId);
    try {
      const res = await fetch("/api/ad-engine/meta/upload-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creativeId,
          adSetId: pushAdSetId.trim() || undefined,
          pageId: pushPageId.trim() || undefined,
          callToAction: pushCta,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        notify("err", json.error || "Meta upload failed.");
        return;
      }
      notify(json.ok ? "ok" : "info", json.message || "Processed draft.");
      await refreshOverview();
    } catch {
      notify("err", "Network error pushing PAUSED draft.");
    } finally {
      setBusyPushId(null);
    }
  };

  const handleDeleteCreative = async (id: string) => {
    try {
      const res = await fetch(`/api/ad-engine/creatives?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        notify("err", "Could not delete creative.");
        return;
      }
      notify("info", "Creative deleted.");
      await refreshOverview();
    } catch {
      notify("err", "Network error deleting creative.");
    }
  };

  const TABS: Array<{ id: TabId; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: "overview", label: "Overview", icon: <Layers className="h-3.5 w-3.5" /> },
    {
      id: "products",
      label: "Products & Shopify",
      icon: <Package className="h-3.5 w-3.5" />,
      badge: data?.products.length,
    },
    {
      id: "fatigue",
      label: "Meta Fatigue Radar",
      icon: <Activity className="h-3.5 w-3.5" />,
      badge: (data?.fatigueSummary.critical ?? 0) + (data?.fatigueSummary.fatigued ?? 0),
    },
    { id: "studio", label: "Motion Studio", icon: <Film className="h-3.5 w-3.5" /> },
    {
      id: "drafts",
      label: "Drafts (PAUSED)",
      icon: <ShieldCheck className="h-3.5 w-3.5" />,
      badge: data?.creatives.length,
    },
    { id: "integrations", label: "Integrations", icon: <Plug className="h-3.5 w-3.5" /> },
  ];

  const updateBullet = (index: number, value: string) => {
    setPayload((prev) => {
      const next = [...(prev.bullets.length ? prev.bullets : ["", "", ""])];
      while (next.length < 3) next.push("");
      next[index] = value;
      return { ...prev, bullets: next };
    });
  };

  return (
    <div className="min-h-screen w-full bg-[#050505] px-4 pb-24 pt-6 text-[#F5F5F0] md:px-8">
      <div className="mx-auto max-w-[1440px]">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#D7FF00] px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider text-[#050505]">
                NOVA 2.0
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#10B981]">
                <ShieldCheck className="h-3 w-3" /> META PAUSED LOCK ON
              </span>
            </div>
            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              Motion Ad Engine Workspace
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshOverview(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.03] px-3.5 py-2 font-mono text-[11px] font-bold text-[#F5F5F0]/75 transition hover:border-white/30 hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <Link
              href="/ad-audit"
              className="rounded-xl border border-white/12 px-3.5 py-2 font-mono text-[11px] font-bold text-[#F5F5F0]/75 no-underline hover:border-[#D7FF00]/50 hover:text-[#D7FF00]"
            >
              Public Scanner ↗
            </Link>
            <button
              type="button"
              onClick={() => setTab("studio")}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#D7FF00] px-4 py-2 font-mono text-[11px] font-black uppercase tracking-wider text-[#050505] hover:bg-[#c7ef00]"
            >
              <Zap className="h-3.5 w-3.5" /> New Motion Ad
            </button>
          </div>
        </header>

        {/* Subscription & OAuth status banners */}
        {subscribedParam && (
          <div className="mt-4 rounded-xl border border-[#10B981]/50 bg-[#10B981]/12 px-4 py-2.5 font-mono text-xs text-[#10B981]">
            Subscription confirmed! Your Motion Ad Engine monthly MP4 quota is now active.
          </div>
        )}
        {(shopifyMsg || metaMsg) && (
          <div className="mt-4 rounded-xl border border-[#D7FF00]/40 bg-[#D7FF00]/10 px-4 py-2.5 font-mono text-xs text-[#D7FF00]">
            {shopifyMsg === "not_configured"
              ? "Private Shopify OAuth app is optional — use 1-Click Public Store Catalog Sync in the Products tab right now. "
              : shopifyMsg === "orders_unavailable"
                ? "Catálogo importado. A Shopify não confirmou o envio de pedidos pagos. Confira a permissão de leitura de pedidos."
              : shopifyMsg === "sync_error"
                ? "A importação do catálogo falhou. Verifique as permissões da loja e reconecte."
              : shopifyMsg
                ? `Shopify status: ${shopifyMsg.replace(/_/g, " ")}. `
                : ""}
            {metaMsg === "not_configured"
              ? "Conexão Meta indisponível. Importe o CSV do Gerenciador de Anúncios na aba Fatigue Radar."
              : metaMsg
                ? `Meta Ads status: ${metaMsg.replace(/_/g, " ")}.`
                : ""}
          </div>
        )}

        {/* Toast */}
        {toast && (
          <div
            className={[
              "mt-4 flex items-center justify-between gap-4 rounded-xl border px-4 py-2.5 text-xs font-semibold",
              toast.kind === "ok"
                ? "border-[#10B981]/45 bg-[#10B981]/12 text-[#6EE7B7]"
                : toast.kind === "err"
                  ? "border-[#EF4444]/45 bg-[#EF4444]/12 text-[#FCA5A5]"
                  : "border-[#D7FF00]/40 bg-[#D7FF00]/10 text-[#D7FF00]",
            ].join(" ")}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="cursor-pointer font-mono text-[10px] uppercase opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Tab Bar */}
        <nav className="mt-5 flex gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-[#0A0B0A] p-1.5">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={[
                  "inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider transition",
                  active
                    ? "bg-[#D7FF00] text-[#050505]"
                    : "text-[#F5F5F0]/60 hover:bg-white/[0.04] hover:text-white",
                ].join(" ")}
              >
                {t.icon}
                <span>{t.label}</span>
                {typeof t.badge === "number" && t.badge > 0 && (
                  <span
                    className={[
                      "rounded-full px-1.5 py-0.5 text-[9px] font-black",
                      active ? "bg-[#050505] text-[#D7FF00]" : "bg-white/12 text-[#F5F5F0]",
                    ].join(" ")}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* ======================== TAB 1: OVERVIEW ======================== */}
        {tab === "overview" && (
          <div className="mt-6 space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-[#0A0B0A] p-5">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#F5F5F0]/45">
                  SAVED PRODUCTS
                </div>
                <div className="mt-2 font-mono text-3xl font-black text-[#F5F5F0]">
                  {data?.products.length ?? 0}
                </div>
                <div className="mt-1 text-xs text-[#F5F5F0]/50">
                  {data?.stores.length ?? 0} connected store(s)
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#0A0B0A] p-5">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#F5F5F0]/45">
                  FATIGUED / CRITICAL ADS
                </div>
                <div className="mt-2 font-mono text-3xl font-black text-[#FB923C]">
                  {(data?.fatigueSummary.critical ?? 0) + (data?.fatigueSummary.fatigued ?? 0)}
                </div>
                <div className="mt-1 text-xs text-[#F5F5F0]/50">
                  of {data?.fatigueSummary.total ?? 0} tracked Meta ads
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#0A0B0A] p-5">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#F5F5F0]/45">
                  MOTION CREATIVES
                </div>
                <div className="mt-2 font-mono text-3xl font-black text-[#D7FF00]">
                  {data?.creatives.length ?? 0}
                </div>
                <div className="mt-1 text-xs text-[#F5F5F0]/50">
                  All Meta pushes locked PAUSED
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#0A0B0A] p-5">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#F5F5F0]/45">
                  TRACKED SPEND
                </div>
                <div className="mt-2 font-mono text-3xl font-black text-[#10B981]">
                  ${(data?.fatigueSummary.totalSpendUsd ?? 0).toLocaleString("en-US")}
                </div>
                <div className="mt-1 text-xs text-[#F5F5F0]/50">
                  Avg fatigue: {data?.fatigueSummary.avgFatigueScore ?? 0}/100
                </div>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Quick Start Steps */}
              <div className="rounded-3xl border border-white/10 bg-[#0A0B0A] p-6">
                <h2 className="font-display text-lg font-extrabold">Cloud Ad Workflow</h2>
                <div className="mt-4 space-y-3">
                  {[
                    {
                      n: "01",
                      title: "Import a product URL or connect Shopify",
                      desc: "Scrapes real high-res OG/JSON-LD photos, title & live price safely.",
                      action: () => setTab("products"),
                      btn: "Add Product",
                    },
                    {
                      n: "02",
                      title: "Upload Meta Ads Manager CSV",
                      desc: "Computes deterministic 0–100 fatigue scores across frequency, CTR & ROAS.",
                      action: () => setTab("fatigue"),
                      btn: "Open Radar",
                    },
                    {
                      n: "03",
                      title: "Choreograph in HyperFrames Motion Studio",
                      desc: "Pick 1 of 8 GSAP templates, switch 9:16 / 4:5 / 1:1 & generate Llama 3.3 hooks.",
                      action: () => setTab("studio"),
                      btn: "Open Studio",
                    },
                    {
                      n: "04",
                      title: "Export HTML / Render MP4 → Push PAUSED Draft",
                      desc: "Cloud Chromium + FFmpeg writes 1080p MP4 to R2; Meta status is hard-locked PAUSED.",
                      action: () => setTab("drafts"),
                      btn: "View Drafts",
                    },
                  ].map((s) => (
                    <div
                      key={s.n}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/8 bg-[#050505] p-4"
                    >
                      <div className="flex items-start gap-3">
                        <span className="rounded-md bg-[#D7FF00]/15 px-2 py-0.5 font-mono text-[10px] font-black text-[#D7FF00]">
                          {s.n}
                        </span>
                        <div>
                          <div className="text-sm font-bold text-[#F5F5F0]">{s.title}</div>
                          <div className="text-xs text-[#F5F5F0]/50">{s.desc}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={s.action}
                        className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#F5F5F0] hover:border-[#D7FF00] hover:text-[#D7FF00]"
                      >
                        {s.btn} →
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Priority Fatigue Alerts */}
              <div className="rounded-3xl border border-white/10 bg-[#0A0B0A] p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-extrabold">Top Fatigue Alerts</h2>
                  <button
                    type="button"
                    onClick={() => setTab("fatigue")}
                    className="cursor-pointer font-mono text-[10px] font-bold uppercase text-[#D7FF00]"
                  >
                    See all →
                  </button>
                </div>
                {!data || data.metrics.length === 0 ? (
                  <div className="mt-6 rounded-2xl border border-dashed border-white/15 bg-[#050505] p-8 text-center">
                    <p className="text-sm font-semibold text-[#F5F5F0]/75">
                      No Meta ad metrics imported yet.
                    </p>
                    <p className="mt-1 text-xs text-[#F5F5F0]/45">
                      Upload a CSV export from Meta Ads Manager (or load the sample CSV schema) to
                      detect burnout right away.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab("fatigue")}
                      className="mt-4 cursor-pointer rounded-xl bg-[#D7FF00] px-4 py-2 font-mono text-[11px] font-black uppercase text-[#050505]"
                    >
                      Import CSV →
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {data.metrics.slice(0, 5).map((m) => {
                      const st = levelStyle(m.fatigue_level);
                      return (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-white/8 bg-[#050505] p-3.5"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-[#F5F5F0]">
                              {m.ad_name}
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] text-[#F5F5F0]/50">
                              ${m.spend_usd} · {m.frequency}× freq · {m.ctr_pct}% CTR · {m.roas}×
                              ROAS
                            </div>
                          </div>
                          <span
                            className="shrink-0 rounded-full px-2.5 py-1 font-mono text-[10px] font-black uppercase"
                            style={{ color: st.color, backgroundColor: st.bg }}
                          >
                            {m.fatigue_score} · {m.fatigue_level}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ======================== TAB 2: PRODUCTS & SHOPIFY ======================== */}
        {tab === "products" && (
          <div className="mt-6 space-y-6">
            <ShopifyToken onRefresh={refreshOverview} />
            <div className="grid gap-6 lg:grid-cols-2">
              <form
                onSubmit={handleScanProduct}
                className="rounded-3xl border border-white/10 bg-[#0A0B0A] p-6"
              >
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D7FF00]">
                  SCAN ANY PUBLIC URL
                </div>
                <p className="mt-1 text-xs text-[#F5F5F0]/55">
                  Extracts real OG images, JSON-LD price, brand metadata &amp; saves directly to D1.
                </p>
                <div className="mt-4 flex gap-2">
                  <input
                    type="text"
                    value={scanUrl}
                    onChange={(e) => setScanUrl(e.target.value)}
                    placeholder="https://novaemail.online"
                    className="h-11 flex-1 rounded-xl border border-white/12 bg-[#050505] px-3.5 font-mono text-xs text-[#F5F5F0] focus:border-[#D7FF00] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busyScan}
                    className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-[#D7FF00] px-5 font-mono text-[11px] font-black uppercase text-[#050505] disabled:opacity-60"
                  >
                    {busyScan ? <Loader2 className="h-4 w-4 animate-spin" /> : "Scan & Save"}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setManualOpen((v) => !v)}
                  className="mt-3 cursor-pointer font-mono text-[10px] uppercase tracking-wider text-[#F5F5F0]/50 hover:text-[#D7FF00]"
                >
                  {manualOpen ? "− Hide manual entry" : "+ Add product manually"}
                </button>
              </form>

              <div className="rounded-3xl border border-white/10 bg-[#0A0B0A] p-6">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#10B981]">
                  SHOPIFY STORE CATALOG SYNC (1-CLICK)
                </div>
                <p className="mt-1 text-xs text-[#F5F5F0]/55">
                  Import up to 6 live Shopify products (titles, prices &amp; real HD photos) instantly —
                  no app install required. Example: allbirds.com or store.myshopify.com.
                </p>
                <form onSubmit={handleShopifyPublicSync} className="mt-4 flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={shopDomain}
                    onChange={(e) => setShopDomain(e.target.value)}
                    placeholder="allbirds.com or your-store.myshopify.com"
                    className="h-11 min-w-[200px] flex-1 rounded-xl border border-white/12 bg-[#050505] px-3.5 font-mono text-xs text-[#F5F5F0] focus:border-[#10B981] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busyShopSync}
                    className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-[#10B981]/50 bg-[#10B981]/15 px-5 font-mono text-[11px] font-black uppercase text-[#10B981] hover:bg-[#10B981] hover:text-[#050505] disabled:opacity-50"
                  >
                    {busyShopSync ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    {busyShopSync ? "Importing..." : "Import SKUs"}
                  </button>
                  {data?.integrations.shopify && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!shopDomain.trim()) return;
                        window.location.href = `/api/ad-engine/shopify/install?shop=${encodeURIComponent(shopDomain.trim())}`;
                      }}
                      className="h-11 cursor-pointer rounded-xl border border-white/15 bg-white/5 px-3.5 font-mono text-[10px] font-bold uppercase text-[#F5F5F0]/80 hover:border-white/30"
                    >
                      OAuth
                    </button>
                  )}
                </form>
              </div>
            </div>

            {manualOpen && (
              <form
                onSubmit={handleManualProduct}
                className="grid gap-3 rounded-3xl border border-white/12 bg-[#0A0B0A] p-6 sm:grid-cols-2"
              >
                <input
                  required
                  placeholder="Brand name"
                  value={manualForm.brandName}
                  onChange={(e) => setManualForm((f) => ({ ...f, brandName: e.target.value }))}
                  className="h-10 rounded-xl border border-white/12 bg-[#050505] px-3 text-xs text-white"
                />
                <input
                  required
                  placeholder="Product title"
                  value={manualForm.title}
                  onChange={(e) => setManualForm((f) => ({ ...f, title: e.target.value }))}
                  className="h-10 rounded-xl border border-white/12 bg-[#050505] px-3 text-xs text-white"
                />
                <input
                  required
                  placeholder="Product URL (https://...)"
                  value={manualForm.sourceUrl}
                  onChange={(e) => setManualForm((f) => ({ ...f, sourceUrl: e.target.value }))}
                  className="h-10 rounded-xl border border-white/12 bg-[#050505] px-3 text-xs text-white"
                />
                <input
                  placeholder="Price label (e.g. $49)"
                  value={manualForm.priceLabel}
                  onChange={(e) => setManualForm((f) => ({ ...f, priceLabel: e.target.value }))}
                  className="h-10 rounded-xl border border-white/12 bg-[#050505] px-3 text-xs text-white"
                />
                <input
                  placeholder="Product photo URL (https://...)"
                  value={manualForm.imageUrl}
                  onChange={(e) => setManualForm((f) => ({ ...f, imageUrl: e.target.value }))}
                  className="h-10 rounded-xl border border-white/12 bg-[#050505] px-3 text-xs text-white sm:col-span-2"
                />
                <textarea
                  rows={2}
                  placeholder="Short description / verified offer details"
                  value={manualForm.description}
                  onChange={(e) => setManualForm((f) => ({ ...f, description: e.target.value }))}
                  className="rounded-xl border border-white/12 bg-[#050505] p-3 text-xs text-white sm:col-span-2"
                />
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={busyScan}
                    className="cursor-pointer rounded-xl bg-[#D7FF00] px-5 py-2.5 font-mono text-[11px] font-black uppercase text-[#050505]"
                  >
                    Save Product
                  </button>
                </div>
              </form>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(data?.products ?? []).map((p) => (
                <article
                  key={p.id}
                  className="flex flex-col justify-between rounded-3xl border border-white/10 bg-[#0A0B0A] p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="rounded bg-white/8 px-2 py-0.5 text-[#F5F5F0]/65">
                        {p.platform}
                      </span>
                      <span className="font-black text-[#D7FF00]">{p.readiness_score}/100</span>
                    </div>
                    <h3 className="mt-3 font-display text-lg font-extrabold text-[#F5F5F0]">
                      {p.title}
                    </h3>
                    <p className="mt-0.5 font-mono text-[11px] text-[#F5F5F0]/50">
                      {p.brand_name} · {p.price_label || p.domain}
                    </p>
                    {p.description && (
                      <p className="mt-2 line-clamp-2 text-xs text-[#F5F5F0]/60">{p.description}</p>
                    )}
                  </div>
                  <div className="mt-4 flex items-center gap-2 border-t border-white/8 pt-3.5">
                    <button
                      type="button"
                      onClick={() => loadProductInStudio(p)}
                      className="flex-1 cursor-pointer rounded-xl bg-[#D7FF00] py-2 font-mono text-[10px] font-black uppercase text-[#050505]"
                    >
                      Open In Studio
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteProduct(p.id)}
                      aria-label="Delete product"
                      className="grid h-8 w-8 cursor-pointer place-items-center rounded-xl border border-white/12 text-[#F5F5F0]/50 hover:border-[#EF4444]/60 hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              ))}
              {(!data || data.products.length === 0) && (
                <div className="rounded-3xl border border-dashed border-white/15 bg-[#0A0B0A] p-10 text-center text-sm text-[#F5F5F0]/55 sm:col-span-2 lg:col-span-3">
                  No products saved yet. Paste any public store URL above (e.g.{" "}
                  <code className="text-[#D7FF00]">novaemail.online</code>) to pull assets in
                  seconds.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================== TAB 3: META FATIGUE RADAR ======================== */}
        {tab === "fatigue" && (
          <div className="mt-6 space-y-6">
            <div className="rounded-3xl border border-white/10 bg-[#0A0B0A] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#F59E0B]">
                    META ADS MANAGER CSV IMPORT
                  </div>
                  <p className="mt-1 text-xs text-[#F5F5F0]/55">
                    Export any campaign table from Meta Ads Manager as CSV — NOVA parses flexible
                    headers and scores fatigue 0–100 immediately.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-2 font-mono text-[10px] font-bold uppercase text-[#F5F5F0]/80 hover:border-[#D7FF00] hover:text-[#D7FF00]">
                    <Upload className="h-3.5 w-3.5" /> Choose .CSV
                    <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} className="hidden" />
                  </label>
                  <button
                    type="button"
                    onClick={() => setCsvText(SAMPLE_CSV_FORMAT)}
                    className="cursor-pointer rounded-xl border border-white/12 px-3.5 py-2 font-mono text-[10px] font-bold uppercase text-[#F5F5F0]/60 hover:text-white"
                  >
                    Load Test Schema
                  </button>
                </div>
              </div>

              <textarea
                rows={4}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="Paste Meta Ads Manager CSV content here (Ad Name, Campaign Name, Amount Spent, Impressions, CTR, Frequency, Purchase ROAS...)"
                className="mt-4 w-full rounded-2xl border border-white/12 bg-[#050505] p-3.5 font-mono text-[11px] text-[#F5F5F0] focus:border-[#D7FF00] focus:outline-none"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-[10px] text-[#F5F5F0]/40">
                  Tip: &ldquo;Load Test Schema&rdquo; inserts synthetic column format rows purely to
                  test scoring behavior.
                </span>
                <button
                  type="button"
                  onClick={() => void handleImportCsv()}
                  disabled={busyCsv || !csvText.trim()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#D7FF00] px-5 py-2.5 font-mono text-[11px] font-black uppercase text-[#050505] disabled:opacity-50"
                >
                  {busyCsv ? <Loader2 className="h-4 w-4 animate-spin" /> : "Score & Save Metrics"}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#0A0B0A]">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02] font-mono text-[10px] uppercase tracking-wider text-[#F5F5F0]/50">
                    <th className="px-4 py-3.5">Ad / Campaign</th>
                    <th className="px-4 py-3.5">Spend</th>
                    <th className="px-4 py-3.5">Freq</th>
                    <th className="px-4 py-3.5">CTR</th>
                    <th className="px-4 py-3.5">ROAS</th>
                    <th className="px-4 py-3.5">Fatigue</th>
                    <th className="px-4 py-3.5">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.metrics ?? []).map((m) => {
                    const st = levelStyle(m.fatigue_level);
                    return (
                      <tr key={m.id} className="border-b border-white/8 last:border-b-0">
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-[#F5F5F0]">{m.ad_name}</div>
                          <div className="text-[11px] text-[#F5F5F0]/45">{m.campaign_name}</div>
                          <div className="mt-1 text-[10px] text-[#F5F5F0]/55">
                            {m.recommendation}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono">${m.spend_usd.toFixed(0)}</td>
                        <td className="px-4 py-3.5 font-mono">{m.frequency.toFixed(1)}×</td>
                        <td className="px-4 py-3.5 font-mono">{m.ctr_pct.toFixed(2)}%</td>
                        <td className="px-4 py-3.5 font-mono">{m.roas.toFixed(2)}×</td>
                        <td className="px-4 py-3.5">
                          <span
                            className="inline-block rounded-full px-2.5 py-1 font-mono text-[10px] font-black uppercase"
                            style={{ color: st.color, backgroundColor: st.bg }}
                          >
                            {m.fatigue_score}/100 · {m.fatigue_level}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => {
                              setTab("studio");
                              void handleGenerateHooks(
                                `Replacing fatigued ad "${m.ad_name}" (${m.fatigue_score}/100, freq ${m.frequency}x, CTR ${m.ctr_pct}%, ROAS ${m.roas}x).`,
                              );
                            }}
                            className="cursor-pointer rounded-lg border border-[#D7FF00]/40 bg-[#D7FF00]/10 px-3 py-1.5 font-mono text-[10px] font-bold text-[#D7FF00] hover:bg-[#D7FF00] hover:text-[#050505]"
                          >
                            Refresh Hook →
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {(!data || data.metrics.length === 0) && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-[#F5F5F0]/45">
                        No ad metrics saved yet. Paste a Meta Ads CSV above to run the fatigue
                        rubric.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ======================== TAB 4: MOTION STUDIO ======================== */}
        {tab==="studio"&&<div className="mt-6 space-y-5">
          <nav aria-label="Formato do vídeo" className="flex flex-wrap gap-2">
            {([["commercial","Comercial"],["ugc","UGC"],["look","Modelo vestindo"],["motion","Motion graphics"]] as const).map(([id,label])=><button key={id} type="button" aria-pressed={format===id} onClick={()=>chooseFormat(id)} className="rounded-full border border-white/20 px-4 py-2 text-sm aria-pressed:bg-[#D7FF00] aria-pressed:text-black">{label}</button>)}
            <button type="button" className="px-3 text-sm underline" onClick={()=>setTab("products")}>Importar link de produto</button>
          </nav>
          {format!=="motion"&&<FashionStudio key={payload.imageUrl+payload.productTitle} product={payload} images={gallery[payload.imageUrl]??[]} mode={format} refresh={refreshOverview}/>}
        </div>}
        {tab === "studio" && format==="motion" && (
          <div className="mt-6 grid items-start gap-7 lg:grid-cols-[1.08fr_0.92fr]">
            <div className="space-y-5 rounded-3xl border border-white/10 bg-[#0A0B0A] p-6">
              {/* Source preset strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[10px] uppercase text-[#F5F5F0]/45">Load:</span>
                  {(["novaemail.online", "citeshelf.online"] as const).map((dom) => (
                    <button
                      key={dom}
                      type="button"
                      onClick={() => {
                        setPayload((prev) => ({ ...CLIENT_SPECIMENS[dom], ratio: prev.ratio }));
                        setCreativeTitle(`${CLIENT_SPECIMENS[dom].brandName} · Motion Ad`);
                      }}
                      className="cursor-pointer rounded-full border border-white/12 px-2.5 py-1 font-mono text-[10px] text-[#F5F5F0]/75 hover:border-[#D7FF00] hover:text-[#D7FF00]"
                    >
                      {dom}
                    </button>
                  ))}
                  {(data?.products ?? []).slice(0, 3).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => loadProductInStudio(p)}
                      className="cursor-pointer rounded-full border border-[#D7FF00]/30 bg-[#D7FF00]/8 px-2.5 py-1 font-mono text-[10px] text-[#D7FF00]"
                    >
                      {p.brand_name || p.domain}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void handleGenerateHooks()}
                  disabled={busyHooks}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D7FF00]/45 bg-[#D7FF00]/12 px-3 py-1.5 font-mono text-[10px] font-black uppercase text-[#D7FF00] hover:bg-[#D7FF00] hover:text-[#050505] disabled:opacity-50"
                >
                  {busyHooks ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  5 Llama 3.3 Hooks
                </button>
              </div>

              {hooks.length > 0 && (
                <div className="rounded-2xl border border-[#D7FF00]/25 bg-[#050505] p-3">
                  <div className="mb-2 flex items-center justify-between font-mono text-[9px] uppercase text-[#10B981]">
                    <span>Click any hook to apply</span>
                    <span>{hookProvider === "workers-ai" ? "Llama 3.3 70B" : "Deterministic"}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {hooks.map((h, i) => (
                      <button
                        key={`${h.funnel}-${i}`}
                        type="button"
                        onClick={() => {
                          const tpl = MOTION_TEMPLATES.find((t) => t.id === h.recommendedTemplate);
                          setPayload((prev) => ({
                            ...prev,
                            hookHeadline: h.headline,
                            subheadline: h.subheadline,
                            ctaText: h.cta,
                            templateId: h.recommendedTemplate,
                            accentColor: tpl?.accent || prev.accentColor,
                          }));
                        }}
                        className="cursor-pointer rounded-lg border border-white/12 bg-white/[0.03] px-2.5 py-1 text-[11px] text-[#F5F5F0]/80 hover:border-[#D7FF00] hover:text-white"
                      >
                        <span className="mr-1 font-mono text-[9px] font-black text-[#D7FF00]">
                          {h.funnel}
                        </span>
                        {h.headline}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Template Picker */}
              <div>
                <label className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#F5F5F0]/55">
                  HyperFrames + GSAP Template (8)
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {MOTION_TEMPLATES.map((t) => {
                    const active = payload.templateId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          setPayload((p) => ({
                            ...p,
                            templateId: t.id as TemplateId,
                            accentColor: t.accent,
                          }))
                        }
                        className={[
                          "cursor-pointer rounded-xl border p-2.5 text-left transition",
                          active
                            ? "border-[#D7FF00] bg-[#D7FF00]/12"
                            : "border-white/10 bg-[#050505] hover:border-white/25",
                        ].join(" ")}
                      >
                        <span
                          className="inline-block h-2 w-6 rounded-full"
                          style={{ backgroundColor: t.accent }}
                        />
                        <div className="mt-1 text-[11px] font-bold leading-tight text-[#F5F5F0]">
                          {t.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Accent Swatches */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] uppercase text-[#F5F5F0]/45">Accent:</span>
                {ACCENT_SWATCHES.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    title={sw.label}
                    onClick={() => setPayload((p) => ({ ...p, accentColor: sw.hex }))}
                    className="h-6 w-6 cursor-pointer rounded-full border-2 transition"
                    style={{
                      backgroundColor: sw.hex,
                      borderColor:
                        payload.accentColor.toLowerCase() === sw.hex.toLowerCase()
                          ? "#FFFFFF"
                          : "rgba(255,255,255,0.2)",
                    }}
                  />
                ))}
              </div>

              {/* Form Fields */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#F5F5F0]/45">
                    Draft Title
                  </label>
                  <input
                    value={creativeTitle}
                    onChange={(e) => setCreativeTitle(e.target.value)}
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#050505] px-3 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#F5F5F0]/45">
                    Brand Name
                  </label>
                  <input
                    value={payload.brandName}
                    onChange={(e) => setPayload((p) => ({ ...p, brandName: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#050505] px-3 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#F5F5F0]/45">
                    Domain
                  </label>
                  <input
                    value={payload.domain}
                    onChange={(e) => setPayload((p) => ({ ...p, domain: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#050505] px-3 font-mono text-xs text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#F5F5F0]/45">
                    Scene 1 · Hook Headline (max 62 chars recommended)
                  </label>
                  <input
                    value={payload.hookHeadline}
                    onChange={(e) => setPayload((p) => ({ ...p, hookHeadline: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#050505] px-3 text-xs font-bold text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#F5F5F0]/45">
                    Scene 1 · Subheadline
                  </label>
                  <textarea
                    rows={2}
                    value={payload.subheadline}
                    onChange={(e) => setPayload((p) => ({ ...p, subheadline: e.target.value }))}
                    className="w-full rounded-xl border border-white/12 bg-[#050505] p-3 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#F5F5F0]/45">
                    Offer Badge
                  </label>
                  <input
                    value={payload.offerBadge}
                    onChange={(e) => setPayload((p) => ({ ...p, offerBadge: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#050505] px-3 font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#F5F5F0]/45">
                    Price Anchor
                  </label>
                  <input
                    value={payload.priceLabel}
                    onChange={(e) => setPayload((p) => ({ ...p, priceLabel: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#050505] px-3 font-mono text-xs text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#F5F5F0]/45">
                    Real Product Image URL (optional)
                  </label>
                  <input
                    value={payload.imageUrl}
                    onChange={(e) => setPayload((p) => ({ ...p, imageUrl: e.target.value }))}
                    placeholder="https://..."
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#050505] px-3 font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#F5F5F0]/45">
                    Proof KPI Label
                  </label>
                  <input
                    value={payload.proofMetricLabel}
                    onChange={(e) =>
                      setPayload((p) => ({ ...p, proofMetricLabel: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#050505] px-3 font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#F5F5F0]/45">
                    Proof KPI Value
                  </label>
                  <input
                    value={payload.proofMetricValue}
                    onChange={(e) =>
                      setPayload((p) => ({ ...p, proofMetricValue: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#050505] px-3 font-mono text-xs text-white"
                  />
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <label className="block font-mono text-[10px] uppercase text-[#F5F5F0]/45">
                    Scene 3 · 3 Benefit Checkmarks
                  </label>
                  {[0, 1, 2].map((idx) => (
                    <input
                      key={idx}
                      value={payload.bullets[idx] ?? ""}
                      onChange={(e) => updateBullet(idx, e.target.value)}
                      placeholder={`Bullet ${idx + 1}`}
                      className="h-9 w-full rounded-xl border border-white/12 bg-[#050505] px-3 text-xs text-white"
                    />
                  ))}
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#F5F5F0]/45">
                    Product Title (End Card)
                  </label>
                  <input
                    value={payload.productTitle}
                    onChange={(e) => setPayload((p) => ({ ...p, productTitle: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#050505] px-3 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#F5F5F0]/45">
                    CTA Button Text
                  </label>
                  <input
                    value={payload.ctaText}
                    onChange={(e) => setPayload((p) => ({ ...p, ctaText: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#050505] px-3 text-xs text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => void handleSaveCreative()}
                  disabled={busySave}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-5 py-3 font-mono text-[11px] font-black uppercase text-[#F5F5F0] hover:border-[#D7FF00] hover:text-[#D7FF00] disabled:opacity-50"
                >
                  {busySave ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Draft
                </button>
                <button
                  type="button"
                  onClick={() => void handleQueueRender()}
                  disabled={busyRenderId === "inline"}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D7FF00] px-5 py-3 font-mono text-[11px] font-black uppercase text-[#050505] hover:bg-[#c7ef00] disabled:opacity-50"
                >
                  {busyRenderId === "inline" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Film className="h-4 w-4" />
                  )}
                  Exportar animação de foto · 1080p
                </button>
              </div>
            </div>

            <div className="lg:sticky lg:top-24">
              <div className="rounded-3xl border border-white/10 bg-[#0A0B0A] p-5">
                <HyperFramesAdStage
                  payload={payload}
                  onRatioChange={(r: AspectRatio) => setPayload((p) => ({ ...p, ratio: r }))}
                  enableTilt
                  autoPlay
                  showExport
                  showRatioControls
                />
              </div>
            </div>
          </div>
        )}

        {/* ======================== TAB 5: DRAFTS (PAUSED PUSH) ======================== */}
        {tab === "drafts" && (
          <div className="mt-6 space-y-6">
            <div className="rounded-3xl border border-[#10B981]/35 bg-[#06120D] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-[#10B981]" />
                  <div>
                    <div className="font-mono text-xs font-black uppercase tracking-wider text-[#10B981]">
                      HARD-LOCKED PAUSED META DRAFT PUSH
                    </div>
                    <p className="text-xs text-[#F5F5F0]/65">
                      Optional target IDs below — every Graph API upload strictly sends{" "}
                      <code className="text-[#D7FF00]">status: &quot;PAUSED&quot;</code> server-side.
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                <input
                  value={pushAdSetId}
                  onChange={(e) => setPushAdSetId(e.target.value)}
                  placeholder="Optional Meta Ad Set ID"
                  className="h-10 rounded-xl border border-white/12 bg-[#050505] px-3 font-mono text-xs text-white"
                />
                <input
                  value={pushPageId}
                  onChange={(e) => setPushPageId(e.target.value)}
                  placeholder="Optional Facebook Page ID"
                  className="h-10 rounded-xl border border-white/12 bg-[#050505] px-3 font-mono text-xs text-white"
                />
                <select
                  value={pushCta}
                  onChange={(e) =>
                    setPushCta(
                      e.target.value as "SHOP_NOW" | "LEARN_MORE" | "GET_OFFER" | "SIGN_UP",
                    )
                  }
                  className="h-10 rounded-xl border border-white/12 bg-[#050505] px-3 font-mono text-xs text-white"
                >
                  <option value="LEARN_MORE">CTA: LEARN_MORE</option>
                  <option value="SHOP_NOW">CTA: SHOP_NOW</option>
                  <option value="GET_OFFER">CTA: GET_OFFER</option>
                  <option value="SIGN_UP">CTA: SIGN_UP</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {(data?.creatives ?? []).map((c) => (
                <article
                  key={c.id}
                  className="flex flex-col justify-between rounded-3xl border border-white/10 bg-[#0A0B0A] p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="rounded bg-white/8 px-2 py-0.5 uppercase text-[#F5F5F0]/75">
                        {c.r2_mp4_url?.includes("/fashion/")?"Vídeo IA":c.template_id} · {c.ratio}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-[#10B981]/15 px-2 py-0.5 font-bold text-[#10B981]">
                          {c.meta_status || "PAUSED"}
                        </span>
                        <span className="rounded-full bg-[#D7FF00]/15 px-2 py-0.5 font-bold uppercase text-[#D7FF00]">
                          {c.status}
                        </span>
                      </div>
                    </div>
                    <h3 className="mt-3 font-display text-lg font-extrabold text-[#F5F5F0]">
                      {c.title}
                    </h3>
                    {c.meta_ad_id && (
                      <p className="mt-1 font-mono text-[10px] text-[#10B981]">
                        Meta Draft ID: {c.meta_ad_id}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/8 pt-3.5">
                    {!c.r2_mp4_url?.includes("/fashion/")&&<a
                      href={`/api/ad-engine/creatives?id=${encodeURIComponent(c.id)}&format=html`}
                      className="inline-flex items-center gap-1 rounded-xl border border-white/15 px-3 py-2 font-mono text-[10px] font-bold uppercase text-[#F5F5F0] no-underline hover:border-[#D7FF00] hover:text-[#D7FF00]"
                    >
                      <Download className="h-3 w-3" /> HTML
                    </a>}
                    {c.r2_mp4_url ? (
                      <a
                        href={c.r2_mp4_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-2 font-mono text-[10px] font-bold uppercase text-[#10B981] no-underline"
                      >
                        MP4 <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleQueueRender(c.id)}
                        disabled={busyRenderId === c.id}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#D7FF00]/40 bg-[#D7FF00]/10 px-3 py-2 font-mono text-[10px] font-bold uppercase text-[#D7FF00]"
                      >
                        {busyRenderId === c.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Film className="h-3 w-3" />
                        )}
                        Render MP4
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handlePushPausedMeta(c.id)}
                      disabled={busyPushId === c.id}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#D7FF00] px-3 py-2 font-mono text-[10px] font-black uppercase text-[#050505] hover:bg-[#c7ef00]"
                    >
                      {busyPushId === c.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Send className="h-3 w-3" />
                      )}
                      Push PAUSED
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          const parsed = JSON.parse(c.payload_json) as MotionAdPayload;
                          chooseFormat(c.r2_mp4_url?.includes("/fashion/")?"commercial":"motion");
                          setPayload(parsed);
                          setCreativeTitle(c.title);
                          setTab("studio");
                        } catch {
                          notify("err", "Could not load creative payload.");
                        }
                      }}
                      className="cursor-pointer rounded-xl border border-white/10 px-2.5 py-2 font-mono text-[10px] text-[#F5F5F0]/65 hover:text-white"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCreative(c.id)}
                      aria-label="Delete draft"
                      className="ml-auto grid h-8 w-8 cursor-pointer place-items-center rounded-xl border border-white/10 text-[#F5F5F0]/45 hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              ))}
              {(!data || data.creatives.length === 0) && (
                <div className="rounded-3xl border border-dashed border-white/15 bg-[#0A0B0A] p-10 text-center text-sm text-[#F5F5F0]/55 md:col-span-2">
                  No drafts saved yet. Open <strong className="text-[#D7FF00]">Motion Studio</strong>{" "}
                  to customize a HyperFrames template and save or queue your first MP4.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================== TAB 6: INTEGRATIONS ======================== */}
        {tab === "integrations" && (
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <div className="md:col-span-2 min-w-0"><ShopifyToken onRefresh={refreshOverview} /></div>
            {[
              {
                name: "Cloudflare D1 Database",
                ready: Boolean(data?.integrations.d1),
                detail: "Stores ad stores, products, fatigue metrics, drafts & render jobs.",
              },
              {
                name: "Cloudflare R2 Object Storage",
                ready: Boolean(data?.integrations.r2),
                detail: "Hosts zero-egress HTML bundles & rendered 1080p MP4 ad files.",
              },
              {
                name: "Cloudflare Workers AI (Llama 3.3 70B)",
                ready: Boolean(data?.integrations.workersAi),
                detail: "Generates 5 TOF/MOF/BOF direct-response hooks per product URL.",
              },
              {
                name: "Cloud MP4 Runner (GitHub Actions)",
                ready: Boolean(data?.integrations.renderRunner),
                detail: "Headless Playwright Chromium + FFmpeg encoding via window.__hfSeek(t).",
                hint: "Automatic cloud 1080p H.264 queue worker active (uploads directly to Cloudflare R2).",
              },
              {
                name: "Shopify OAuth (opcional)",
                ready: Boolean(data?.integrations.shopify),
                detail: "A conexão com token acima funciona independentemente do OAuth da NOVA.",
                hint: "Webhook URL: /api/ad-engine/shopify/webhooks",
              },
              {
                name: "Meta Marketing API v21.0",
                ready: Boolean(data?.integrations.meta),
                detail: "ads_read + ads_management scoped strictly to PAUSED draft pushes.",
                ctaHref: "/api/ad-engine/meta/connect",
                ctaLabel: "Connect Meta Ads",
              },
              {
                name: "NovaMail Fatigue Alert Dispatch",
                ready: Boolean(data?.integrations.novamail),
                detail: "Sends weekday summary emails when ads hit 48+ fatigue score.",
                hint: "Automated weekday fatigue summaries delivered via NovaMail.",
              },
              {
                name: "Stripe Motion Ad Engine Prices",
                ready: Boolean(data?.integrations.stripeAdPlans),
                detail: "$99 Starter / $249 Growth / $499 Scale plans (legacy plans always active).",
                hint: "Active live USD subscriptions with instant webhook provisioning.",
              },
            ].map((item) => (
              <div
                key={item.name}
                className="flex flex-col justify-between rounded-3xl border border-white/10 bg-[#0A0B0A] p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-extrabold text-[#F5F5F0]">
                      {item.name}
                    </h3>
                    <span
                      className={[
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-black uppercase",
                        item.ready
                          ? "bg-[#10B981]/15 text-[#10B981]"
                          : "bg-[#F59E0B]/15 text-[#F59E0B]",
                      ].join(" ")}
                    >
                      {item.ready ? <CheckCircle2 className="h-3 w-3" /> : "●"}
                      {item.ready ? "Ready" : "Env Pending"}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#F5F5F0]/60">{item.detail}</p>
                  {item.hint && (
                    <p className="mt-2 font-mono text-[10px] text-[#F5F5F0]/40">{item.hint}</p>
                  )}
                </div>
                {item.ctaHref && (
                  <div className="mt-4">
                    <a
                      href={item.ctaHref}
                      className="inline-flex rounded-xl border border-[#D7FF00]/45 bg-[#D7FF00]/10 px-4 py-2 font-mono text-[10px] font-black uppercase text-[#D7FF00] no-underline hover:bg-[#D7FF00] hover:text-[#050505]"
                    >
                      {item.ctaLabel} →
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
