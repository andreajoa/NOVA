"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { offers, renewal } from "@/lib/ads/offer";
import {
  BLUEPRINT_STORAGE_KEY,
  cleanPublicUrl,
  extractDomain,
  guardrailNumbers,
  perDayCents,
  type BlueprintGoal,
  type BlueprintMode,
} from "@/lib/ads/blueprint";

interface StartFunnelProps {
  pt?: boolean;
  live?: boolean;
  initialUrl?: string;
  accountSlot?: React.ReactNode;
}

const GOAL_OPTIONS: Array<{
  id: BlueprintGoal;
  en: string;
  pt: string;
  hintEn: string;
  hintPt: string;
  feedbackEn: string;
  feedbackPt: string;
  metaObj: string;
}> = [
  {
    id: "sale",
    en: "Website purchases",
    pt: "Compras no site",
    hintEn: "E-commerce stores & product pages",
    hintPt: "Lojas virtuais e páginas de produto",
    feedbackEn:
      "NOVA builds an OUTCOME_SALES campaign linked to your Meta Pixel, tracks attributed purchases, and unlocks assisted or automated ROAS rules.",
    feedbackPt:
      "A NOVA monta uma campanha OUTCOME_SALES ligada ao seu Pixel da Meta, acompanha compras atribuídas e libera regras assistidas ou automáticas de ROAS.",
    metaObj: "OUTCOME_SALES · Pixel PURCHASE",
  },
  {
    id: "lead",
    en: "Website leads",
    pt: "Cadastros e leads no site",
    hintEn: "Quote requests, sign-ups & demos",
    hintPt: "Orçamentos, cadastros e demonstrações",
    feedbackEn:
      "NOVA structures an OUTCOME_LEADS campaign with broad country targeting and A/B headline tests so you compare cost per lead cleanly.",
    feedbackPt:
      "A NOVA estrutura uma campanha OUTCOME_LEADS com público amplo no país e teste A/B de títulos para comparar custo por lead com clareza.",
    metaObj: "OUTCOME_LEADS · Pixel LEAD",
  },
  {
    id: "whatsapp",
    en: "WhatsApp conversations",
    pt: "Conversas no WhatsApp",
    hintEn: "Sell directly in chat — even without a store",
    hintPt: "Venda direto na conversa — mesmo sem loja",
    feedbackEn:
      "NOVA creates a link-click campaign pointing to your wa.me link and gives you a campaign ID to log paid chat orders in FlowNexa.",
    feedbackPt:
      "A NOVA cria uma campanha de cliques para seu link wa.me e gera um identificador para registrar pedidos pagos na conversa.",
    metaObj: "OUTCOME_TRAFFIC · wa.me clicks",
  },
  {
    id: "booking",
    en: "Bookings & appointments",
    pt: "Agendamentos e consultas",
    hintEn: "Clinics, services & calendar links",
    hintPt: "Clínicas, serviços e páginas de agenda",
    feedbackEn:
      "NOVA prepares paused ad variations driving qualified clicks to your booking page with strict daily and monthly budget references.",
    feedbackPt:
      "A NOVA prepara variações pausadas levando cliques qualificados para sua página de agenda com referências rígidas de verba diária e mensal.",
    metaObj: "OUTCOME_TRAFFIC · Booking clicks",
  },
  {
    id: "traffic",
    en: "Website visits",
    pt: "Visitas ao site",
    hintEn: "New offer launches & audience discovery",
    hintPt: "Lançamentos e descoberta de público",
    feedbackEn:
      "NOVA writes scroll-stopping hooks from your product URL and prepares paused A/B headline tests under one shared budget.",
    feedbackPt:
      "A NOVA escreve ganchos a partir do link do produto e prepara testes A/B pausados dividindo o mesmo orçamento.",
    metaObj: "OUTCOME_TRAFFIC · Link clicks",
  },
];

const BOTTLENECK_OPTIONS = [
  {
    id: "creatives",
    en: "Writing ad copy & creative variations",
    pt: "Criar textos e variações de criativos",
    replyEn:
      "NOVA scans your product page and produces 5 English ad hooks plus ready-to-review motion video drafts in the studio.",
    replyPt:
      "A NOVA lê a página do produto e gera 5 ganchos de anúncio em inglês, além de rascunhos de vídeo no estúdio.",
  },
  {
    id: "setup",
    en: "Setting up campaigns inside Ads Manager",
    pt: "Configurar campanhas no Gerenciador da Meta",
    replyEn:
      "NOVA creates the campaign, ad set, creative, and A/B variant in paused mode inside your own Meta ad account.",
    replyPt:
      "A NOVA cria campanha, conjunto, criativo e variação B em modo pausado dentro da sua própria conta de anúncios da Meta.",
  },
  {
    id: "budget",
    en: "Knowing when to pause losers or scale budgets",
    pt: "Saber quando pausar anúncios fracos ou aumentar a verba",
    replyEn:
      "After minimum spend, NOVA flags ROAS below half your target to pause, trims underperformers by up to 10%, and scales proven winners with a 24-hour cooldown.",
    replyPt:
      "Após o gasto mínimo, a NOVA sinaliza pausa abaixo de metade da meta, reduz até 10% quando abaixo do alvo e escala vencedores com intervalo mínimo de 24 h.",
  },
  {
    id: "tracking",
    en: "Tracking which ads actually drive sales",
    pt: "Acompanhar quais anúncios realmente geram vendas",
    replyEn:
      "NOVA tags every destination link with a unique nova_id and separates Meta attribution from Shopify, FlowNexa, and NovaMail sales.",
    replyPt:
      "A NOVA marca cada destino com um nova_id exclusivo e mantém a atribuição da Meta separada das vendas de Shopify, FlowNexa e NovaMail.",
  },
];

const DAILY_PRESETS = [15, 30, 50, 100];

export default function StartFunnel({
  pt = false,
  live = false,
  initialUrl = "",
  accountSlot,
}: StartFunnelProps) {
  const t = (p: string, e: string) => (pt ? p : e);
  const usd = (cents: number) =>
    "US$ " + (cents / 100).toFixed(2).replace(".", pt ? "," : ".");

  const [step, setStep] = useState(1);
  const [goal, setGoal] = useState<BlueprintGoal>("sale");
  const [bottleneck, setBottleneck] = useState<string>("creatives");
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [noSite, setNoSite] = useState(false);
  const [urlError, setUrlError] = useState("");
  const [daily, setDaily] = useState(30);
  const [mode, setMode] = useState<BlueprintMode>("assist");
  const [buildTick, setBuildTick] = useState(0);

  const selectedGoal = useMemo(
    () => GOAL_OPTIONS.find((item) => item.id === goal) || GOAL_OPTIONS[0],
    [goal],
  );
  const selectedBottleneck = useMemo(
    () =>
      BOTTLENECK_OPTIONS.find((item) => item.id === bottleneck) ||
      BOTTLENECK_OPTIONS[0],
    [bottleneck],
  );
  const guards = useMemo(() => guardrailNumbers(daily), [daily]);
  const domain = useMemo(
    () => (noSite ? "" : extractDomain(urlInput)),
    [noSite, urlInput],
  );

  // Persist visitor blueprint so /dashboard/ads pre-fills automatically after sign-in.
  useEffect(() => {
    if (step !== 6) return;
    try {
      const cleaned = noSite ? "" : cleanPublicUrl(urlInput);
      window.sessionStorage.setItem(
        BLUEPRINT_STORAGE_KEY,
        JSON.stringify({
          goal,
          bottleneck,
          url: cleaned,
          daily: guards.daily,
          mode: goal === "sale" ? mode : "manual",
        }),
      );
    } catch {
      // Ignore private-browsing storage limits.
    }
  }, [step, goal, bottleneck, urlInput, noSite, guards.daily, mode]);

  // Smooth blueprint assembly transition (instant when prefers-reduced-motion is set).
  useEffect(() => {
    if (step !== 5) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      const id = window.setTimeout(() => {
        setBuildTick(3);
        setStep(6);
      }, 60);
      return () => window.clearTimeout(id);
    }
    const t1 = window.setTimeout(() => setBuildTick(2), 450);
    const t2 = window.setTimeout(() => setBuildTick(3), 900);
    const t3 = window.setTimeout(() => setStep(6), 1350);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [step]);

  const effectiveMode: BlueprintMode = goal === "sale" ? mode : "manual";
  const progress = Math.min(100, Math.round((step / 6) * 100));

  function submitUrlStep() {
    if (noSite) {
      setUrlError("");
      setStep(4);
      return;
    }
    const cleaned = cleanPublicUrl(urlInput);
    if (!cleaned) {
      setUrlError(
        t(
          "Informe um endereço válido (ex.: https://sualoja.com) ou selecione a opção sem site.",
          "Enter a valid website address (e.g. https://yourstore.com) or choose the no-website option.",
        ),
      );
      return;
    }
    setUrlInput(cleaned);
    setUrlError("");
    setStep(4);
  }

  return (
    <main
      lang={pt ? "pt-BR" : "en"}
      className="min-h-screen bg-[#0b0e0c] px-5 pb-20 text-[#f5f6ef]"
    >
      <div className="mx-auto max-w-4xl">
        <header className="flex items-center justify-between border-b border-white/10 py-5">
          <a
            href={pt ? "/?lang=pt" : "/"}
            className="font-display text-2xl font-bold tracking-tight"
          >
            NOVA <span className="text-[#d6fa56]">Ads</span>
          </a>
          <div className="flex items-center gap-5 text-sm text-zinc-300">
            <a
              href={pt ? "/start?lang=en" : "/start?lang=pt"}
              className="hover:text-white"
            >
              {pt ? "English" : "Português"}
            </a>
            {accountSlot || (
              <Link
                href="/sign-in?redirect_url=%2Fdashboard%2Fads"
                className="hover:text-white"
              >
                {t("Entrar", "Sign in")} ↗
              </Link>
            )}
          </div>
        </header>

        <div className="mt-6">
          <div className="flex items-center justify-between text-xs uppercase tracking-[0.16em] text-zinc-400">
            <span>
              {step < 6
                ? t(`Etapa ${step} de 5`, `Step ${step} of 5`)
                : t("Seu plano NOVA Ads", "Your NOVA Ads plan")}
            </span>
            <span>{progress}%</span>
          </div>
          <div
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-[#d6fa56] transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {step === 1 && (
          <section className="mx-auto mt-10 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d6fa56]">
              {t("PLANEJAMENTO EM 2 MINUTOS", "2-MINUTE CAMPAIGN BLUEPRINT")}
            </p>
            <h1 className="font-display mt-3 text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
              {t(
                "O que você quer que os anúncios na Meta tragam?",
                "What do you want Meta ads to bring you?",
              )}
            </h1>
            <p className="mt-3 text-base text-zinc-300">
              {t(
                "Responda 4 perguntas rápidas. A NOVA monta sua estrutura inicial com limites claros de verba.",
                "Answer 4 quick questions. NOVA prepares your initial Meta structure with clear spending guardrails.",
              )}
            </p>
            <div className="mt-7 grid gap-3">
              {GOAL_OPTIONS.map((item) => {
                const active = goal === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setGoal(item.id)}
                    className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                      active
                        ? "border-[#d6fa56] bg-[#172014]"
                        : "border-white/15 bg-[#121613] hover:border-white/35"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <strong className="text-base font-semibold text-white">
                        {pt ? item.pt : item.en}
                      </strong>
                      <span className="font-mono text-xs text-zinc-400">
                        {item.metaObj.split(" · ")[0]}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-zinc-400">
                      {pt ? item.hintPt : item.hintEn}
                    </p>
                  </button>
                );
              })}
            </div>
            <div className="mt-5 rounded-2xl border border-[#d6fa56]/30 bg-[#141c12] p-4 text-sm leading-relaxed text-zinc-200">
              <span className="font-semibold text-[#d6fa56]">
                {t("Como a NOVA configura: ", "How NOVA sets this up: ")}
              </span>
              {pt ? selectedGoal.feedbackPt : selectedGoal.feedbackEn}
            </div>
            <div className="mt-7 flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="cursor-pointer rounded-full bg-[#d6fa56] px-8 py-3.5 text-sm font-semibold text-black transition hover:bg-[#e3ff7a]"
              >
                {t("Continuar →", "Continue →")}
              </button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="mx-auto mt-10 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d6fa56]">
              {t("DIAGNÓSTICO", "DIAGNOSTIC")}
            </p>
            <h1 className="font-display mt-3 text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
              {t(
                "O que mais trava seus anúncios hoje?",
                "What slows your Meta ads down right now?",
              )}
            </h1>
            <div className="mt-7 grid gap-3">
              {BOTTLENECK_OPTIONS.map((item) => {
                const active = bottleneck === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBottleneck(item.id)}
                    className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                      active
                        ? "border-[#d6fa56] bg-[#172014]"
                        : "border-white/15 bg-[#121613] hover:border-white/35"
                    }`}
                  >
                    <strong className="text-base font-semibold text-white">
                      {pt ? item.pt : item.en}
                    </strong>
                  </button>
                );
              })}
            </div>
            <div className="mt-5 rounded-2xl border border-[#d6fa56]/30 bg-[#141c12] p-4 text-sm leading-relaxed text-zinc-200">
              <span className="font-semibold text-[#d6fa56]">
                {t("O que a NOVA assume: ", "What NOVA handles: ")}
              </span>
              {pt ? selectedBottleneck.replyPt : selectedBottleneck.replyEn}
            </div>
            <div className="mt-7 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="cursor-pointer rounded-full border border-white/20 px-5 py-3 text-sm text-zinc-300 hover:border-white/40 hover:text-white"
              >
                {t("← Voltar", "← Back")}
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="cursor-pointer rounded-full bg-[#d6fa56] px-8 py-3.5 text-sm font-semibold text-black transition hover:bg-[#e3ff7a]"
              >
                {t("Continuar →", "Continue →")}
              </button>
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="mx-auto mt-10 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d6fa56]">
              {t("SEU PRODUTO", "YOUR OFFER")}
            </p>
            <h1 className="font-display mt-3 text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
              {t(
                "Cole o link da sua loja ou produto",
                "Paste your store or product link",
              )}
            </h1>
            <p className="mt-3 text-base text-zinc-300">
              {t(
                "Usamos esse endereço apenas para montar seu plano inicial e preencher seu rascunho depois que você entrar. Nada é publicado sem sua aprovação.",
                "We only use this address to prepare your blueprint and pre-fill your draft after you sign in. Nothing is published without your approval.",
              )}
            </p>
            <div className="mt-7">
              <label className="block text-sm font-medium text-zinc-200">
                {t("Endereço público do site", "Public website URL")}
                <input
                  type="url"
                  disabled={noSite}
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    setUrlError("");
                  }}
                  placeholder="https://yourstore.com/product"
                  className="mt-2 block h-14 w-full rounded-2xl border border-white/20 bg-[#121613] px-4 text-base text-white outline-none focus:border-[#d6fa56] disabled:opacity-40"
                />
              </label>
              <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm text-zinc-300">
                <input
                  type="checkbox"
                  checked={noSite}
                  onChange={(e) => {
                    setNoSite(e.target.checked);
                    setUrlError("");
                  }}
                  className="h-4 w-4 accent-[#d6fa56]"
                />
                {t(
                  "Ainda não tenho site — vendo pelo WhatsApp ou Página do Facebook",
                  "I don't have a website yet — I sell via WhatsApp or a Facebook Page",
                )}
              </label>
              {urlError && (
                <p role="alert" className="mt-3 text-sm text-amber-300">
                  {urlError}
                </p>
              )}
            </div>
            <div className="mt-8 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="cursor-pointer rounded-full border border-white/20 px-5 py-3 text-sm text-zinc-300 hover:border-white/40 hover:text-white"
              >
                {t("← Voltar", "← Back")}
              </button>
              <button
                type="button"
                onClick={submitUrlStep}
                className="cursor-pointer rounded-full bg-[#d6fa56] px-8 py-3.5 text-sm font-semibold text-black transition hover:bg-[#e3ff7a]"
              >
                {t("Continuar →", "Continue →")}
              </button>
            </div>
          </section>
        )}

        {step === 4 && (
          <section className="mx-auto mt-10 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d6fa56]">
              {t("VERBA E CONTROLE", "BUDGET & GUARDRAILS")}
            </p>
            <h1 className="font-display mt-3 text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
              {t(
                "Qual verba diária você pretende testar na Meta?",
                "What daily budget do you plan to test on Meta?",
              )}
            </h1>
            <p className="mt-3 text-base text-zinc-300">
              {t(
                "A verba de mídia é paga diretamente à Meta, separada da assinatura da NOVA.",
                "Ad spend is billed directly by Meta, separate from your NOVA subscription.",
              )}
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {DAILY_PRESETS.map((amount) => {
                const active = daily === amount;
                return (
                  <button
                    key={amount}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDaily(amount)}
                    className={`cursor-pointer rounded-2xl border px-4 py-4 text-center transition ${
                      active
                        ? "border-[#d6fa56] bg-[#172014] text-white"
                        : "border-white/15 bg-[#121613] text-zinc-300 hover:border-white/35"
                    }`}
                  >
                    <span className="font-display text-2xl font-bold">
                      ${amount}
                    </span>
                    <span className="block text-xs text-zinc-400">
                      {t("por dia", "per day")}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-[#121613] p-4 text-sm">
              <div>
                <span className="text-xs text-zinc-400">
                  {t("Teto diário sugerido", "Suggested daily max")}
                </span>
                <p className="mt-1 font-semibold text-white">
                  US$ {guards.dailyMax}
                </p>
              </div>
              <div>
                <span className="text-xs text-zinc-400">
                  {t("Referência mensal", "Monthly reference")}
                </span>
                <p className="mt-1 font-semibold text-white">
                  US$ {guards.monthlyRef}
                </p>
              </div>
              <div>
                <span className="text-xs text-zinc-400">
                  {t("Gasto mín. p/ regras", "Min spend for rules")}
                </span>
                <p className="mt-1 font-semibold text-white">
                  US$ {guards.minSpend}
                </p>
              </div>
            </div>

            <div className="mt-7">
              <p className="text-sm font-medium text-zinc-200">
                {t(
                  "Como você prefere controlar otimizações?",
                  "How would you like to control optimizations?",
                )}
              </p>
              <div className="mt-3 grid gap-3">
                {(
                  [
                    {
                      id: "assist",
                      en: "Assisted approval (Recommended)",
                      pt: "Modo assistido com aprovação (Recomendado)",
                      descEn:
                        "NOVA reviews 7-day performance and asks your approval before any budget change or pause.",
                      descPt:
                        "A NOVA analisa 7 dias de resultados e pede sua aprovação antes de qualquer ajuste ou pausa.",
                      disabled: goal !== "sale",
                    },
                    {
                      id: "auto",
                      en: "Autopilot with guardrails",
                      pt: "Piloto automático com limites",
                      descEn:
                        "After minimum spend, NOVA pauses weak campaigns and adjusts budgets by up to 10% every 24h.",
                      descPt:
                        "Após o gasto mínimo, a NOVA pausa campanhas fracas e ajusta a verba em até 10% a cada 24 h.",
                      disabled: goal !== "sale",
                    },
                    {
                      id: "manual",
                      en: "Manual launch only",
                      pt: "Apenas criação pausada (manual)",
                      descEn:
                        "NOVA creates copy, creatives, and paused Meta campaigns; you make all edits directly on Meta.",
                      descPt:
                        "A NOVA cria textos, criativos e campanhas pausadas; você faz todas as alterações direto na Meta.",
                      disabled: false,
                    },
                  ] as const
                ).map((item) => {
                  const active = effectiveMode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={item.disabled}
                      aria-pressed={active}
                      onClick={() => setMode(item.id)}
                      className={`cursor-pointer rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? "border-[#d6fa56] bg-[#172014]"
                          : "border-white/15 bg-[#121613] hover:border-white/35"
                      }`}
                    >
                      <strong className="text-sm font-semibold text-white">
                        {pt ? item.pt : item.en}
                      </strong>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                        {pt ? item.descPt : item.descEn}
                      </p>
                    </button>
                  );
                })}
              </div>
              {goal !== "sale" && (
                <p className="mt-2 text-xs text-zinc-400">
                  {t(
                    "Modo assistido e piloto automático por ROAS estão disponíveis para campanhas de Compras no site.",
                    "Assisted and ROAS autopilot rules apply to Website purchases campaigns; other objectives launch in manual mode.",
                  )}
                </p>
              )}
            </div>

            <div className="mt-8 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="cursor-pointer rounded-full border border-white/20 px-5 py-3 text-sm text-zinc-300 hover:border-white/40 hover:text-white"
              >
                {t("← Voltar", "← Back")}
              </button>
              <button
                type="button"
                onClick={() => { setBuildTick(1); setStep(5); }}
                className="cursor-pointer rounded-full bg-[#d6fa56] px-8 py-3.5 text-sm font-semibold text-black transition hover:bg-[#e3ff7a]"
              >
                {t("Montar meu plano →", "Build my NOVA plan →")}
              </button>
            </div>
          </section>
        )}

        {step === 5 && (
          <section className="mx-auto mt-16 max-w-xl rounded-3xl border border-white/15 bg-[#121613] p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d6fa56]">
              {t("PREPARANDO SEU PLANO", "PREPARING YOUR BLUEPRINT")}
            </p>
            <h1 className="font-display mt-3 text-3xl font-semibold">
              {t(
                "Estruturando sua operação NOVA Ads…",
                "Mapping your NOVA Ads setup…",
              )}
            </h1>
            <ul className="mt-6 space-y-4 text-sm text-zinc-200">
              {[
                t(
                  `Definindo estrutura ${selectedGoal.metaObj}`,
                  `Configuring ${selectedGoal.metaObj} structure`,
                ),
                t(
                  `Calculando limites para US$ ${guards.daily}/dia (teto US$ ${guards.dailyMax}/dia · ref. mensal US$ ${guards.monthlyRef})`,
                  `Setting guardrails for US$ ${guards.daily}/day (max US$ ${guards.dailyMax}/day · monthly ref US$ ${guards.monthlyRef})`,
                ),
                t(
                  domain
                    ? `Preparando plano de 4 semanas para ${domain}`
                    : "Preparando plano de 4 semanas para sua página na Meta",
                  domain
                    ? `Preparing 4-week launch roadmap for ${domain}`
                    : "Preparing 4-week launch roadmap for your Meta Page",
                ),
              ].map((line, i) => (
                <li
                  key={line}
                  className={`flex items-center gap-3 transition-opacity duration-300 ${
                    buildTick > i ? "opacity-100" : "opacity-30"
                  }`}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#d6fa56] text-xs font-bold text-black">
                    {buildTick > i ? "✓" : i + 1}
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {step === 6 && (
          <section className="mt-10">
            <div className="rounded-3xl border border-[#d6fa56]/35 bg-[#121812] p-6 md:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d6fa56]">
                  {t("SEU PLANO PERSONALIZADO", "YOUR TAILORED BLUEPRINT")}
                </p>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="cursor-pointer text-xs text-zinc-400 underline hover:text-white"
                >
                  {t("Editar respostas", "Edit answers")}
                </button>
              </div>
              <h1 className="font-display mt-3 text-3xl font-semibold leading-tight md:text-4xl">
                {domain
                  ? t(
                      `Plano inicial da NOVA Ads para ${domain}`,
                      `Your NOVA Ads launch plan for ${domain}`,
                    )
                  : t(
                      "Seu plano inicial da NOVA Ads está pronto",
                      "Your NOVA Ads launch plan is ready",
                    )}
              </h1>

              <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  [
                    t("Objetivo Meta", "Meta objective"),
                    selectedGoal.metaObj,
                  ],
                  [
                    t("Verba de teste", "Test budget"),
                    `US$ ${guards.daily}/day · max US$ ${guards.dailyMax}`,
                  ],
                  [
                    t("Referência mensal", "Monthly reference"),
                    `US$ ${guards.monthlyRef} (${t("pago à Meta", "paid to Meta")})`,
                  ],
                  [
                    t("Controle", "Control mode"),
                    effectiveMode === "assist"
                      ? t("Assistido (aprovação)", "Assisted approval")
                      : effectiveMode === "auto"
                        ? t("Automático (limite 10%/24h)", "Autopilot (10%/24h cap)")
                        : t("Manual (criação pausada)", "Manual paused launch"),
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-2xl border border-white/10 bg-black/30 p-4"
                  >
                    <p className="text-xs text-zinc-400">{label}</p>
                    <p className="mt-1.5 text-sm font-semibold text-white">
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-6 grid gap-3 border-t border-white/10 pt-5 md:grid-cols-4">
                {[
                  [
                    t("Semana 1", "Week 1"),
                    t(
                      "Importar produto, gerar 5 ganchos em inglês e subir campanha pausada com teste A/B.",
                      "Import product, generate 5 English hooks and submit a paused A/B campaign.",
                    ),
                  ],
                  [
                    t("Semana 2", "Week 2"),
                    t(
                      "Revisar cliques, compras atribuídas e pausar variações sem retorno após gasto mínimo.",
                      "Review clicks and attributed purchases; pause weak variants after minimum spend.",
                    ),
                  ],
                  [
                    t("Semana 3", "Week 3"),
                    t(
                      "Aplicar regras de orçamento (até 10% a cada 24 h) nas campanhas elegíveis.",
                      "Apply budget rules (up to 10% every 24h) on eligible winning campaigns.",
                    ),
                  ],
                  [
                    t("Semana 4", "Week 4"),
                    t(
                      "Gerar rascunho de renovação se houver fadiga e revisar diagnóstico da página.",
                      "Draft refreshed creatives on fatigue signals and review store page diagnostics.",
                    ),
                  ],
                ].map(([wk, desc]) => (
                  <div key={wk} className="text-xs leading-relaxed text-zinc-300">
                    <span className="font-mono font-semibold text-[#d6fa56]">
                      {wk}
                    </span>
                    <p className="mt-1">{desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <section id="plans" className="mt-10">
              <h2 className="font-display text-3xl font-semibold">
                {t("Escolha seu período inicial", "Choose your initial term")}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-300">
                {t(
                  "Os três planos liberam o sistema completo desde o primeiro dia. A diferença é quanto tempo você garante no valor promocional inicial antes da renovação mensal de US$ 79,95/mês.",
                  "All three plans unlock the full NOVA Ads platform on day one. The difference is how long you lock in the introductory rate before standard US$ 79.95/month billing begins.",
                )}
              </p>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {offers.map((o) => {
                  const days = o.weeks * 7;
                  const dailyRate = perDayCents(o.cents, o.weeks);
                  const best = o.weeks === 8;
                  return (
                    <article
                      key={o.weeks}
                      className={`relative flex flex-col rounded-2xl border p-6 ${
                        best
                          ? "border-[#d6fa56] bg-[#141d11]"
                          : "border-white/20 bg-[#111512]"
                      }`}
                    >
                      {best && (
                        <span className="mb-3 inline-block w-fit rounded-full bg-[#d6fa56] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-black">
                          {t("Menor custo por dia", "Most popular · Lowest per day")}
                        </span>
                      )}
                      <p className="text-sm font-medium text-zinc-300">
                        {o.weeks} {t("semanas", "weeks")} · {days}{" "}
                        {t("dias de acesso completo", "days full access")}
                      </p>
                      <div className="my-4 flex items-baseline gap-2">
                        <span className="font-display text-4xl font-bold text-white">
                          {usd(o.cents)}
                        </span>
                        <span className="text-xs text-zinc-400">
                          ≈ {usd(dailyRate)}/{t("dia", "day")}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-zinc-300">
                        {t(
                          `Após ${days} dias, renova por ${usd(renewal)}/mês até cancelar.`,
                          `After ${days} days, renews at ${usd(renewal)}/month until canceled.`,
                        )}
                      </p>
                      {live && (
                        <a
                          href={`/checkout/plan?plan=nova_ads&billing=${o.weeks}w`}
                          className={`mt-6 block rounded-full px-5 py-3 text-center text-sm font-semibold transition ${
                            best
                              ? "bg-[#d6fa56] text-black hover:bg-[#e3ff7a]"
                              : "border border-white/25 text-white hover:border-[#d6fa56] hover:text-[#d6fa56]"
                          }`}
                        >
                          {t(`Começar plano de ${o.weeks} semanas →`, `Start ${o.weeks}-week plan →`)}
                        </a>
                      )}
                    </article>
                  );
                })}
              </div>

              {!live && (
                <div className="mt-6 rounded-2xl border border-[#d6fa56]/30 bg-[#141b12] p-5 text-sm">
                  <p className="font-semibold text-[#d6fa56]">
                    {t(
                      "Preços previstos. Vendas fechadas durante a validação da Meta.",
                      "Proposed pricing. Sales closed during Meta validation.",
                    )}
                  </p>
                  <p className="mt-2 text-zinc-300">
                    {t(
                      "Seu plano ficou salvo neste navegador. Se você já tem acesso aprovado, entre para abrir seu rascunho pré-preenchido no painel.",
                      "Your blueprint is saved in this browser. If you already have approved access, sign in to open your pre-filled draft in the dashboard.",
                    )}
                  </p>
                  <Link
                    href="/sign-in?redirect_url=%2Fdashboard%2Fads"
                    className="mt-4 inline-block rounded-full border border-[#d6fa56] px-5 py-2.5 text-sm font-semibold text-[#d6fa56] hover:bg-[#d6fa56] hover:text-black"
                  >
                    {t("Entrar na minha conta →", "Sign in to my account →")}
                  </Link>
                </div>
              )}

              <p className="mt-5 max-w-3xl text-xs leading-relaxed text-zinc-400">
                {t(
                  "Pagamento inicial imediato, sem acesso gratuito. A verba de mídia é separada e paga diretamente à Meta. Cancelar a NOVA interrompe a gestão ao fim do período pago; pause os anúncios na Meta para interromper gastos. Vendas não são garantidas.",
                  "Intro payment is due upfront; no free tier. Media spend is paid directly to Meta separately. Canceling NOVA ends management when your paid period expires; pause ads on Meta to stop spending. Sales are not guaranteed.",
                )}
              </p>
            </section>
          </section>
        )}
      </div>
    </main>
  );
}
