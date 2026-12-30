"use client";
import SaleLinks from "./SaleLinks";
import Advisor from "./Advisor";
import MetaAccess from "./MetaAccess";
import GoogleAds from "./GoogleAds";
import Link from "next/link";
import ShopifyToken from "@/components/ad-engine/ShopifyToken";
import { useEffect, useState } from "react";
import s from "./panel.module.css";
export default function Ads() {
  const [data, set] = useState({}),
    [account, pick] = useState(""),
    [msg, notify] = useState(""),
    [busy, wait] = useState(false),
    [margin, setMargin] = useState(""),
    [mode, choose] = useState("manual"),
    [pool, group] = useState(false),
    [goal, aim] = useState("traffic"),
    [key, reveal] = useState(""),
    [draft, prepare] = useState({}),
    [tab, open] = useState("Criar");
  const accounts = data.accounts || [],
    current = accounts.find((a) => a.ad_account_id === account) || accounts[0],
    id = current?.ad_account_id;
  const report = data.reports?.find((r) => r.account === id),
    metrics = JSON.parse(report?.data || "{}").data || [];
  const total = (field) => metrics.reduce((a, b) => a + b[field], 0),
    money = (n) =>
      new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: current?.currency || "BRL",
      }).format(n);
  function downloadPlan(form) {
    const c = Object.fromEntries(new FormData(form));
    const summary = [
      "NOVA Ads • Plano de campanha",
      c.name || "Rascunho",
      "Objetivo — " + form.querySelector("select").selectedOptions[0].text,
      "Destino — " + c.link,
      "Título — " + c.title,
      "Alternativa — " + c.variant,
      "Texto — " + c.copy,
      "Imagem — " + c.image,
      "Vídeo — " + (data.files?.find((v) => v.id === c.creative)?.title || ""),
      "País — " + c.country,
      "Moeda — " + (current?.currency || c.currency || "BRL"),
      "Orçamento diário — " + c.daily,
      "Máximo diário — " + c.maximum,
      "Referência mensal — " + c.monthly,
      "Meta de ROAS — " + c.target,
      "Gasto mínimo para avaliar — " + c.minimum,
      "Modo — " + mode,
      "Este arquivo não publica anúncios.",
    ];
    const url = URL.createObjectURL(
      new Blob([summary.join("\n")], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "NOVA-campanha.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    window.gtag?.("event", "nova_plan_download");
  }
  async function refresh() {
    const r = await fetch("/api/ads", { cache: "no-store" });
    if (!r.ok) throw Error("Não foi possível carregar o painel.");
    set(await r.json());
  }
  useEffect(() => {
    Promise.resolve()
      .then(refresh)
      .catch((e) => notify(e.message));
  }, []);
  async function act(action, body = {}) {
    if (busy) return;
    wait(true);
    notify("Processando…");
    try {
      const r = await fetch("/api/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, account: id, ...body }),
      });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      if (j.secret) reveal(j.secret);
      if(action==="connectMeta")pick(j.account)
      if(action==="disconnectMeta")pick("")
      notify(
        action === "create"
          ? "Anúncio enviado pausado. Revise na Meta."
          : "Concluído. Confira o histórico.",
      );
      return j;
    } catch (e) {
      notify(e.message);
    } finally {
      try {
        await refresh();
      } catch {
        notify("Atualize o painel antes de repetir.");
      }
      wait(false);
      if (action === "create") open("Campanhas");
    }
  }
  async function scan() {
    wait(true);
    notify("Lendo a página…");
    try {
      const r = await fetch("/api/ad-engine/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: draft.link, language: "pt" }),
      });
      const j = await r.json();
      if (!r.ok) throw Error();
      prepare({
        ...draft,
        name: j.title.slice(0, 90),
        title: j.samplePayload.hookHeadline,
        copy: j.samplePayload.subheadline,
        image: j.imageUrl,
        hooks: j.hooks,
      });
      notify("Confira a oferta e o destino.");
    } catch {
      notify("Preencha os dados manualmente ou tente outro link.");
    } finally {
      wait(false);
    }
  }
  const field = (label, name, type = "text") => (
    <label>
      {label}
      <input
        type={type}
        required={name !== "image"}
        name={name}
        value={draft[name] || ""}
        onChange={(e) => prepare({ ...draft, [name]: e.target.value })}
      />
    </label>
  );
  return (
    <div className={s.panel}>
      <div className={s.head}>
        <div>
          <h1>NOVA Ads</h1>
          <p>Instagram e Facebook</p>
        </div>
        <Link href="/dashboard/ad-engine?tab=studio">Abrir editor ↗</Link>
      </div>
      <div className={s.bar}>
        {["Criar", "Estratégia", "Campanhas", "Resultados", "Conexões"].map((x) => (
          <button key={x} onClick={() => open(x)} aria-pressed={tab === x}>
            {x}
          </button>
        ))}
      </div>
      {accounts.length > 0 ? (
        <label>
          Conta de anúncios
          <select value={id} onChange={(e) => pick(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.ad_account_id} value={a.ad_account_id}>
                {a.account_name} · {a.currency} · {a.ad_account_id}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p>
          {data.metaReady ? (
            <a href="/api/ad-engine/meta/connect">
              Conectar Meta para enviar campanhas ↗
            </a>
          ) : (
            <button onClick={()=>open("Conexões")}>Conectar Meta com token próprio →</button>
          )}
        </p>
      )}
      <output aria-live="polite">{msg}</output>
      {tab==="Estratégia"&&<Advisor key={id} account={id} currency={current?.currency} draft={draft} prepare={prepare} goal={goal} aim={aim} go={()=>{choose("manual");group(false);open("Criar")}}/>}
      {tab === "Criar" && (
        <form
          key={id}
          onSubmit={(e) => {
            e.preventDefault();
            if (!id) return downloadPlan(e.currentTarget);
            const c = Object.fromEntries(new FormData(e.currentTarget));
            for (const n of [
              "daily",
              "monthly",
              "maximum",
              "minimum",
              "target",
            ])
              c[n] = Number(c[n]);
            act("create", {
              id: crypto.randomUUID(),
              config: {
                ...c,
                account: id,
                currency: current.currency,
                pixel: c.pixel || "",
                renew: c.renew==="on",
                pool:mode==="auto"&&c.pool==="on",
                floor:c.floor?Number(c.floor):undefined,
                mode,
                goal,
              },
              authorized: !!c.authorized,
            });
          }}
        >
          <h2>1. O que você quer divulgar?</h2>
          <a
            href="https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR"
            target="_blank"
            rel="noreferrer"
          >
            Pesquisar concorrentes na Biblioteca de Anúncios ↗
          </a>
          <div className={s.grid}>
            <label>
              Objetivo
              <select
                value={goal}
                onChange={(e) => {
                  aim(e.target.value);
                  choose("manual"); group(false);
                }}
              >
                <option value="traffic">Visitas ao site</option>
                <option value="sale">Compras no site</option>
                <option value="lead">Cadastros no site</option>
                <option value="whatsapp">Cliques para wa.me</option>
                <option value="booking">Visitas à página de agendamento</option>
              </select>
            </label>
            {field("Link de destino (https://)", "link", "url")}
          </div>
          <button type="button" disabled={busy || !draft.link} onClick={scan}>
            Buscar produto e sugerir textos
          </button>
          {draft.link&&<Link href={"/dashboard/ad-engine?tab=products&url="+encodeURIComponent(draft.link)}>Criar vídeo com modelo, UGC ou comercial →</Link>}
          {draft.hooks?.map((h, i) => (
            <button
              type="button"
              key={i}
              onClick={() =>
                prepare({ ...draft, title: h.headline, copy: h.subheadline })
              }
            >
              {h.headline}
            </button>
          ))}
          <div className={s.grid}>
            {field("Nome da campanha", "name")}
            {field("Título do anúncio", "title")}
            <label>
              Segundo título opcional para comparar anúncios
              <input
                name="variant"
                maxLength={100}
                placeholder="Mesmo orçamento, distribuição pela Meta"
              />
            </label>
            {field("Texto principal", "copy")}
            {field("URL da imagem, se não usar vídeo", "image", "url")}
            <label>
              Vídeo do estúdio
              <select name="creative">
                <option value="">Usar imagem</option>
                {data.files?.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <h2>2. Público e orçamento</h2>
          <p>
            Público amplo no país escolhido. Apenas campanhas fora das
            categorias especiais da Meta. Valores por campanha em{" "}
            {current?.currency || "moeda selecionada"}.
          </p>
          <div className={s.grid}>
            {id ? (
              field("ID da página do Facebook", "page")
            ) : (
              <label>
                Moeda
                <select name="currency">
                  {["BRL", "USD", "EUR", "GBP", "AUD", "CAD"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              País (duas letras)
              <input
                name="country"
                defaultValue="BR"
                pattern="[A-Z]{2}"
                required
              />
            </label>
            {id &&
              ["sale", "lead"].includes(goal) &&
              field("ID do pixel", "pixel")}
            {[
              ["daily", "Orçamento diário", 30],
              ["maximum", "Máximo diário", 45],
              ["monthly", "Referência mensal", 900],
              ["target", "Meta de ROAS", 3],
              ["minimum", "Gasto mínimo para avaliar", 100],
            ].map(([n, l, v]) => (
              <label key={n}>
                {l}
                <input
                  name={n}
                  type="number"
                  min="0.1"
                  step=".01"
                  defaultValue={draft.daily ? ({daily:draft.daily,maximum:Math.max(v,draft.daily),monthly:Math.max(v,Math.round(draft.daily*3000)/100)}[n]??v):v}
                  required
                />
              </label>
            ))}
            <label>
              Gestão
              <select value={mode} onChange={(e) => {choose(e.target.value);group(false)}}>
                <option value="manual">Manual</option>
                {goal === "sale" && (
                  <>
                    <option value="assist">Sugestões para aprovação</option>
                    <option value="auto">Piloto automático</option>
                  </>
                )}
              </select>
            </label>
          </div>
          <p>
            A campanha começa pausada. A ativação é feita na Meta. O valor
            mensal orienta as regras e não garante um teto de cobrança. No modo
            manual não há intervenção.
          </p>
          {id&&<label><input type="checkbox" name="renew"/> Criar rascunho semanal quando houver pelo menos mil impressões, frequência de 3 ou mais e CTR abaixo de 1%. Revisão antes de publicar.</label>}
          {id&&mode!=="manual"&&<>
          <label>Fonte de vendas para o cálculo do ROAS<select name="source">
          <option value="meta">Meta</option><option value="shopify">Shopify</option><option value="flownexa">FlowNexa</option><option value="novamail">NovaMail</option></select></label>
          <p>Selecione apenas uma fonte com dados atualizados. Sem vendas externas atribuídas na moeda da campanha, os ajustes de desempenho aguardam dados. Os limites continuam valendo.</p>
          </>}
          {id&&mode==="auto"&&<div>
          <label><input type="checkbox" name="pool" checked={pool} onChange={e=>group(e.target.checked)}/> Redistribuir verba entre campanhas autorizadas desta conta</label>
          {pool&&<><p>A NOVA só aumenta o orçamento de uma campanha após confirmar redução equivalente em outra com a mesma fonte de vendas. Até 10% por ajuste e intervalo de 24 horas. Se a segunda etapa falhar, a primeira redução permanece.</p><label>Mínimo diário após redistribuição<input type="number" name="floor" required min="1" step=".01" placeholder="Abaixo do orçamento diário"/></label></>}
          </div>}
          {id && mode === "auto" && (
            <label>
              <input type="checkbox" name="authorized" required /> Autorizo
              pausas e ajustes de até 10% por dia após a ativação. A NOVA usa as
              compras e o ROAS dos últimos sete dias.
            </label>
          )}
          <button
            type="button"
            className={!id ? s.primary : ""}
            onClick={(e) => downloadPlan(e.currentTarget.form)}
          >
            Baixar plano de campanha
          </button>
          {id && (
            <button className={s.primary} disabled={busy}>
              Criar campanha pausada →
            </button>
          )}
        </form>
      )}
      {tab === "Campanhas" && (
        <>
          <h2>Campanhas criadas aqui</h2>
          {!data.plans?.some((x) => x.account === id) && (
            <p>Nenhuma campanha nesta conta.</p>
          )}
          {data.plans
            ?.filter((x) => x.account === id)
            .map((x) => {
              const p = JSON.parse(x.config),
                a = JSON.parse(x.state);
              return (
                <article key={x.id}>
                  <strong>
                    {p.name} · {p.mode} · {p.source||"meta"} {p.pool?"· Redistribuição":""}
                  </strong>
                  <p>
                    {a.ad ? "Anúncio " + a.ad : "Criação incompleta"} ·{" "}
                    {a.last || "Consulte a situação atual na Meta"}
                  </p>
                  {(!a.ad || (p.variant && !a.adB)) && (
                    <button
                      disabled={busy || !!a.pending}
                      onClick={() => act("build", { id: x.id })}
                    >
                      Retomar criação
                    </button>
                  )}
                  {p.renew&&<Link href="/dashboard/ad-engine?tab=drafts">Revisar versões no estúdio →</Link>}
                  {a.adB && <p>Variação B · {a.adB}</p>}
                  {a.campaign && (
                    <button
                      disabled={busy}
                      onClick={() => act("pause", { id: x.id })}
                    >
                      Pausar na Meta
                    </button>
                  )}
                  {p.mode !== "manual" && (
                    <>
                      <button
                        disabled={busy}
                        onClick={() => act("stop", { id: x.id })}
                      >
                        Voltar ao manual
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => act("evaluate", { id: x.id })}
                      >
                        Avaliar regras
                      </button>
                    </>
                  )}
                  {p.mode === "assist" && a.last && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        act("apply", { id: x.id, expected: a.last })
                      }
                    >
                      Aplicar sugestão
                    </button>
                  )}
                  <SaleLinks id={x.id} act={act} busy={busy} currency={p.currency} connected={data.channels?.some(c=>c.channel==="mail:"+x.id)}/>
                  {data.sales
                    .filter((y) => y.id === x.id)
                    .map((y) => (
                      <p key={y.source + y.currency}>
                        {y.source} · {y.orders} vendas · {y.currency} {y.total}
                      </p>
                    ))}
                  {data.logs
                    .filter((y) => y.id === x.id)
                    .map((l, i) => (
                      <p key={i}>
                        {l.created} UTC · {l.msg}
                      </p>
                    ))}
                </article>
              );
            })}
          <a
            href="https://adsmanager.facebook.com/"
            target="_blank"
            rel="noreferrer"
          >
            Abrir Gerenciador da Meta ↗
          </a>
        </>
      )}
      {tab === "Resultados" && (
        <>
          <h2>Últimos 7 dias · Meta</h2>
          <button disabled={busy || !id} onClick={() => act("sync")}>
            Sincronizar agora
          </button>
          {report && (
            <>
              <p>Consulta em {report.checked} UTC</p>
              <label>
                Margem de contribuição antes dos anúncios (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={margin}
                  onChange={(e) => setMargin(e.target.value)}
                />
              </label>
              {margin !== "" && +margin >= 0 && +margin <= 100 && (
                <p>
                  Resultado estimado após mídia, antes de custos fixos ·{" "}
                  {money(
                    (total("revenue") * Number(margin)) / 100 - total("spend"),
                  )}
                </p>
              )}
              <div className={s.grid}>
                {Object.entries({
                  Investimento: money(total("spend")),
                  "Receita atribuída": money(total("revenue")),
                  ROAS: total("spend")
                    ? (total("revenue") / total("spend")).toFixed(2)
                    : "—",
                  "Custo por compra": total("orders")
                    ? money(total("spend") / total("orders"))
                    : "—",
                }).map(([k, v]) => (
                  <article key={k}>
                    {k}
                    <h2>{v}</h2>
                  </article>
                ))}
              </div>
              {metrics.map((m) => (
                <article key={m.id}>
                  {m.name} · {m.campaign}
                  <p>
                    ROAS {m.spend ? (m.revenue / m.spend).toFixed(2) : "—"} ·
                    Frequência {m.frequency.toFixed(2)} · CTR{" "}
                    {m.impressions
                      ? ((100 * m.clicks) / m.impressions).toFixed(2) + "%"
                      : "—"}
                  </p>
                  <p>
                    {money(m.spend)} · {m.clicks} cliques · {m.orders} compras ·{" "}
                    {money(m.revenue)} em receita
                  </p>
                </article>
              ))}
            </>
          )}
        </>
      )}
      {tab === "Conexões" && (
        <>
          <h2>Contas</h2>
          <MetaAccess accounts={accounts} act={act} busy={busy} oauth={data.metaReady}/>
          <ShopifyToken onRefresh={refresh} />
          <GoogleAds oauth={data.googleReady} connected={!!data.googleReady&&data.channels?.some(x=>x.channel==="google")}/>
          <h2>Vendas externas</h2>
          <p>
            Envie vendas assinadas com nova_id para /api/webhooks/ads. Cada nova
            chave substitui a anterior.
          </p>
          {["flownexa", "novamail"].map((c) => (
            <button
              disabled={busy}
              key={c}
              onClick={() => {
                if (
                  !data.channels?.some((x) => x.channel === c) ||
                  confirm("Substituir a chave usada por " + c + "?")
                )
                  act("key", { channel: c });
              }}
            >
              Gerar chave · {c}
            </button>
          ))}
          {key && (
            <article>
              Copie agora <code>{key}</code>
              <button onClick={() => reveal("")}>Ocultar</button>
            </article>
          )}
        </>
      )}
    </div>
  );
}
