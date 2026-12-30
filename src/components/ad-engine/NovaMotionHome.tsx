"use client";
import { productScanBody } from "@/lib/ads/product-scan";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Link2,
  ArrowUpRight,
  LoaderCircle,
  Plus,
} from "lucide-react";
import type {
  MotionAdPayload,
  GeneratedHook,
  AspectRatio,
} from "@/lib/ad-engine/types";
import {actions,kindFor,creditsPerSecond} from "@/lib/ad-engine/product-scene";
import s from "./home.module.css";
export default function NovaMotionHome({
  portuguese,
}: {
  portuguese: boolean;
}) {
  const [pt, language] = useState(portuguese),
    t = (a: string, b: string) => (pt ? a : b);
  const [url, input] = useState(""),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const [result, show] = useState<{ domain: string; images?: string[]; hooks: GeneratedHook[] }>(),
    [preview, edit] = useState<MotionAdPayload>();
  const [ratio, size] = useState<AspectRatio>("4:5");
  const track = (name: string) => {
    if (name !== "nova_format") window.dispatchEvent(new CustomEvent("nova:preview", { detail: name }));
    window.gtag?.("event", name, { language: pt ? "pt" : "en" });
  };
  function demo() {
    const headline = t("Sabor de verão.", "A sip of summer.");
    const message = t(
      "Limão, gelo e uma pausa ao sol.",
      "Lime, ice and a little sunshine.",
    );
    const cta = t("Experimentar", "Try it now");
    const hooks: GeneratedHook[] = [
      headline,
      t("Abra o verão.", "Open up summer."),
      t("Que tal uma Luma?", "Ready for a Luma?"),
    ].map((text, i) => ({
      headline: text,
      subheadline: message,
      cta,
      angle: "Luma",
      rationale: "",
      funnel: "TOF",
      recommendedTemplate:
        i === 0
          ? "kinetic-hook"
          : i === 1
            ? "product-orbit-3d"
            : "urgency-launch",
    }));
    show({ domain: t("Exemplo • Luma", "Example • Luma"), hooks });
    edit({
      brandName: "LUMA",
      domain: window.location.hostname,
      productTitle: "Luma Lime",
      hookHeadline: headline,
      subheadline: message,
      offerBadge: "LIME",
      priceLabel: "",
      proofQuote: message,
      proofMetricLabel: "LUMA",
      proofMetricValue: "LIME",
      bullets: [t("Limão", "Lime"), t("Sirva com gelo", "Serve chilled")],
      ctaText: cta,
      imageUrl: window.location.origin + "/nova/luma.png",
      accentColor: "#D6FA56",
      templateId: "kinetic-hook",
      ratio,
    });
    track("nova_demo");
    requestAnimationFrame(() =>
      document.getElementById("preview")?.scrollIntoView({ block: "start" }),
    );
  }
  async function scan() {
    if (busy) return;
    wait(true);
    warn("");
    track("nova_preview_start");
    try {
      const response = await fetch("/api/ad-engine/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: productScanBody(url.trim()),
        signal: AbortSignal.timeout(35000),
      });
      const data = await response.json();
      if (!response.ok || !data.samplePayload) throw Error();
      show(data);
      edit({ ...data.samplePayload, ratio });
      track("nova_preview_ready");
      requestAnimationFrame(() =>
        document.getElementById("preview")?.scrollIntoView({ block: "start" }),
      );
    } catch {
      track("nova_preview_error");
      warn(
        t(
          "Não conseguimos ler essa página. Tente o link público de outro produto.",
          "We could not read that page. Try a public product link.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  const steps = [
    [
      t("Cole o link", "Paste your link"),
      t(
        "Use a página de um produto. A NOVA busca a foto, o nome e o preço disponíveis na loja.",
        "NOVA reads the photo, title and price available on your product page.",
      ),
    ],
    [
      t("Escolha a mensagem", "Pick a message"),
      t(
        "Compare sugestões de texto, confira as fotos e escolha como mostrar o produto em uso.",
        "Compare copy ideas, check the photos and choose how to show your product in use.",
      ),
    ],
    [
      t("Revise e publique", "Review and publish"),
      t(
        "Exporte o vídeo ou prepare uma campanha na Meta com uma conta conectada. Você decide quando ativar.",
        "Export the video or prepare a campaign with a connected Meta account. You decide when to launch.",
      ),
    ],
  ];
  return (
    <main className={s.home} lang={pt ? "pt-BR" : "en"}>
      <header>
        <Link className={s.brand} href="/">
          NOVA<span>✳</span>
        </Link>
        <nav>
          <a href="#steps">{t("Como funciona", "How it works")}</a>
          <Link href="/explore">{t("Galeria", "Gallery")}</Link>
          <Link href="/pricing">{t("Planos", "Pricing")}</Link>
        </nav>
        <div>
          <button onClick={() => language(!pt)} aria-label="Language">
            {pt ? "EN" : "PT"}
          </button>
          <Link href="/sign-in">
            {t("Entrar", "Sign in")} <ArrowUpRight size={16} />
          </Link>
        </div>
      </header>
      <section className={s.hero} id="start">
        <div>
          <small>
            <i />{" "}
            {t(
              "Vídeos para Instagram e Facebook",
              "Video ads for Instagram and Facebook",
            )}
          </small>
          <h1>
            {t("Do link da loja", "From a link")}
            <br />
            {t("ao anúncio", "to video ad")}
            <br />
            {pt ? <em>em vídeo.</em> : <em>with AI.</em>}
          </h1>
          <p>
            {t(
              "Cole o link do seu produto. A NOVA usa as fotos da loja e sugere textos com IA para montar seu anúncio.",
              "Paste a product link. NOVA turns your store photos and AI-written copy into a video ad you can edit.",
            )}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void scan();
            }}
          >
            <label>
              <Link2 />
              <input
                required
                maxLength={2048}
                inputMode="url"
                aria-label={t("Link do produto", "Product link")}
                value={url}
                onChange={(e) => input(e.target.value)}
                placeholder={t(
                  "Cole o link do produto",
                  "Paste your product link",
                )}
              />
            </label>
            <button disabled={busy} className={s.cta}>
              {busy ? (
                <>
                  <LoaderCircle className="animate-spin" />
                  {t("Criando…", "Creating…")}
                </>
              ) : (
                <>
                  {t("Criar prévia grátis", "Free preview")}
                  <ArrowRight />
                </>
              )}
            </button>
          </form>
          <div aria-live="polite" className={s.note}>
            {error ||
              t(
                "Sem cadastro ou cartão para ver a prévia.",
                "No signup or card needed to preview.",
              )}
            {error && (
              <Link href="/dashboard/ad-engine?tab=studio">
                {" "}
                {t("Criar à mão", "Open editor")} →
              </Link>
            )}
          </div>
        </div>
        <div className={s.stage}>
          <div className={s.meta}>
            <strong>LUMA</strong> {t("Anúncio ilustrativo", "Illustrative ad")}
          </div>
          <div
            className={s.photo}
            style={{ aspectRatio: ratio.replace(":", "/") }}
          >
            <Image
              src="/nova/luma.png"
              loading="eager"
              alt={t("Anúncio de bebida de limão Luma", "Luma lime drink ad")}
              fill
              sizes="(max-width:700px) 85vw, 420px"
              fetchPriority="high"
            />
            <div>
              <b>{t("Sabor de verão.", "A sip of summer.")}</b>
              <button type="button" disabled={busy} onClick={demo}>
                {t("Testar com este exemplo", "Try this example")}{" "}
                <ArrowUpRight size={15} />
              </button>
            </div>
          </div>
          <div className={s.tabs}>
            {(["9:16", "4:5", "1:1"] as const).map((r, i) => (
              <button
                key={r}
                aria-pressed={ratio === r}
                onClick={() => {
                  size(r);
                  if (preview) edit({ ...preview, ratio: r });
                  track("nova_format");
                }}
              >
                {["Reels", "Feed", t("Quadrado", "Square")][i]} <span>{r}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
      {preview && result && (
        <section id="preview" className={s.preview}>
          <div>
            <small>{result.domain}</small>
            <h2>{t("Plano de cena", "Scene plan")}</h2>
            {result.hooks.map((h, i) => (
              <button
                key={i}
                aria-pressed={preview.hookHeadline === h.headline}
                onClick={() =>
                  edit({
                    ...preview,
                    hookHeadline: h.headline,
                    ctaText: h.cta,
                    subheadline: h.subheadline,
                    templateId: h.recommendedTemplate,
                  })
                }
              >
                {h.headline}
              </button>
            ))}
            <label>
              {t("Título", "Headline")}
              <input
                value={preview.hookHeadline}
                maxLength={90}
                onChange={(e) =>
                  edit({ ...preview, hookHeadline: e.target.value })
                }
              />
            </label>
            <Link
              className={s.cta}
              onClick={() => {
                track("nova_continue_editor");
                try {
                  sessionStorage.setItem(
                    "nova-preview",
                    JSON.stringify({...preview, images:result.images}),
                  );
                } catch {}
              }}
              href="/dashboard/ad-engine?tab=studio&preview=1"
            >
              {t("Criar cena no estúdio", "Create scene in studio")} <ArrowRight />
            </Link>
          </div>
          <div className="space-y-4">
            <small>{t("REFERÊNCIA DO PRODUTO","PRODUCT REFERENCE")}</small>
            {preview.imageUrl && <img src={preview.imageUrl} alt={preview.productTitle} referrerPolicy="no-referrer" className="max-h-80 w-full rounded-2xl object-contain"/>}
            <h3>{preview.productTitle}</h3>
            <p>{pt?actions[kindFor(preview.productTitle)]:({can:"Pick up the can → open the tab → pour over ice → show the label.",fashion:"Seam detail → full outfit in motion → fabric detail → wide shot.",product:"Show the product → demonstrate how it works → reveal the result."})[kindFor(preview.productTitle)]}</p>
            <p>{t("O plano é grátis. O vídeo com IA é gerado no estúdio após sua confirmação. Vertical 9:16, 10 s a partir de ","The plan is free. Generate AI footage in the studio after confirmation. Vertical 9:16, 10 s from ")}{10*creditsPerSecond}{t(" créditos."," credits.")}</p>
          </div>
        </section>
      )}
      <section id="steps" className={s.steps}>
        {steps.map(([a, b], i) => (
          <article key={a}>
            <small>0{i + 1}</small>
            <h2>{a}</h2>
            <p>{b}</p>
          </article>
        ))}
      </section>
      <section className={s.faq}>
        <h2>{t("Antes de começar", "Before you start")}</h2>
        <div>
          {[
            [
              t("Quanto custa?", "What does it cost?"),
              t(
                "A prévia é gratuita. Os planos incluem diferentes limites de exportação. O investimento em anúncios é pago à Meta separadamente.",
                "Preview for free. Export limits vary by plan. Ad spend is billed separately by Meta.",
              ),
            ],
            [
              t("Preciso ter Shopify?", "Do I need Shopify?"),
              t(
                "Você pode usar outras lojas com páginas públicas. Se a loja bloquear a leitura, insira os dados no editor.",
                "Other public storefronts work too. If your store blocks access, enter the details in the editor.",
              ),
            ],
            [
              t(
                "O anúncio entra no ar sozinho?",
                "Does my ad go live automatically?",
              ),
              t(
                "Toda campanha começa pausada. Revise a oferta, o público e o orçamento antes de ativá-la.",
                "Campaigns start paused. Review the offer, audience and budget before activation.",
              ),
            ],
          ].map(([a, b]) => (
            <details key={a}>
              <summary>
                {a}
                <Plus size={20} />
              </summary>
              <p>{b}</p>
            </details>
          ))}
        </div>
      </section>
      <footer>
        <a href="#start">{t("Criar anúncio", "Create ad")} ↑</a>
        <Link href="/pricing">{t("Planos", "Pricing")}</Link>
        <Link href="/ad-audit">{t("Analisar loja", "Store audit")}</Link>
        <Link href="/terms">{t("Termos", "Terms")}</Link>
        <Link href="/privacy">{t("Privacidade", "Privacy")}</Link>
        <Link href="/contact">{t("Contato", "Contact")}</Link>
      </footer>
    </main>
  );
}
