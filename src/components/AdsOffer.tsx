import { offers, renewal } from "@/lib/ads/offer";

export const metadata = {
  title: { absolute: "NOVA Ads | Facebook & Instagram" },
  description: "Run Facebook and Instagram campaigns, control budgets and track purchases attributed by Meta.",
  alternates: { canonical: "https://www.novvideos.online" },
};

export function OfferPage({pricing = false, pt = false}: {pricing?: boolean; pt?: boolean} = {}) {
  const t = (a:string,b:string) => pt ? a : b;
  const usd = (c:number) => "US$ " + (c/100).toFixed(2).replace(".",pt?",":".");
  const live = process.env.NOVA_ADS_CHECKOUT === "enabled";
  const green = "text-[#d6fa56]";
  return <main lang={pt?"pt-BR":"en"} className="min-h-screen bg-[#0d100e] px-5 text-[#fafbf5]">
    <div className="mx-auto max-w-6xl">
      <nav className="flex items-center justify-between border-b border-white/15 py-6">
        <a href={pt?"/?lang=pt":"/"} className="font-display text-2xl font-bold">NOVA <span className={green}>Ads</span></a>
        <a className="ml-auto mr-5" href={pt?"?lang=en":"?lang=pt"}>{pt?"English":"Português"}</a>
        <a href="/sign-in?redirect_url=%2Fdashboard%2Fads">{t("Entrar","Sign in")} ↗</a>
      </nav>
      {!pricing && <section className="grid items-center gap-12 py-16 lg:grid-cols-[1.2fr_1fr] lg:py-24">
        <div>
          <p className={green}>FACEBOOK &amp; INSTAGRAM</p>
          <h1 className="font-display my-6 text-5xl font-semibold leading-[1.02] tracking-tight md:text-7xl">{t("Sua loja vende. A NOVA cuida dos anúncios.","You run the store. NOVA runs the ads.")}</h1>
          <p className="max-w-xl text-xl leading-relaxed text-zinc-300">{t("Cole o link do produto. A NOVA cria variações do anúncio e prepara a campanha. Você aprova a verba e decide quando ativar na Meta.","Paste a product link. NOVA creates ad variations and prepares your campaign. You approve the budget and decide when to launch on Meta.")}</p>
          <a className="mt-8 inline-block rounded-full bg-[#d6fa56] px-7 py-4 font-semibold text-black" href="#plans">{t("Ver assinaturas","View subscriptions")} ↘</a>
          {!live && <p className="mt-4 text-zinc-400">{t("Integração com a Meta em validação. Novas assinaturas em breve.","Meta integration under review. New subscriptions coming soon.")}</p>}
        </div>
        <article className="rounded-3xl border border-white/15 bg-[#181e19] p-7 shadow-2xl">
          <p className="text-sm text-zinc-400">{t("Exemplo ilustrativo · Meta · 7 dias","Illustrative example · Meta · 7 days")}</p>
          <p className="mt-10">{t("Receita atribuída","Attributed revenue")}</p>
          <strong className="font-display text-5xl">US$ 960</strong>
          <div className="my-7 grid grid-cols-3 gap-2 border-y border-white/15 py-6">
            {[[t("Gasto","Spend"),"US$ 240"],[t("Compras","Purchases"),"12"],["ROAS","4×"]].map(([k,v])=><div key={k}>{k}<p className="mt-1 text-lg font-semibold">{v}</p></div>)}
          </div>
          <p className={green}>{t("Modo assistido · aguardando aprovação","Assisted mode · pending approval")}</p>
          <p className="mt-3">{t("O retorno passou da meta de 3×. A NOVA sugere aumentar a verba diária de US$ 40 para US$ 44.","Return exceeded the 3× target. NOVA suggests raising daily spend from US$ 40 to US$ 44.")}</p>
        </article>
      </section>}
      <section id="plans" className="border-t border-white/15 py-14">
        <h2 className="font-display text-4xl font-semibold">{t("Escolha o período inicial","Choose your initial term")}</h2>
        <p className="my-5 max-w-3xl text-lg text-zinc-300">{t("Todos incluem criação de anúncios, acompanhamento de compras e gestão assistida ou automática. Nas campanhas elegíveis, a NOVA pode pausar ou ajustar a verba conforme suas regras.","All terms include ad creation, purchase reporting and assisted or automatic management. NOVA can pause eligible campaigns or adjust budgets according to your rules.")}</p>
        <div className="grid gap-4 md:grid-cols-3">{offers.map(o=><article key={o.weeks} className="rounded-2xl border border-white/20 p-6">
          <p>{o.weeks} {t("semanas","weeks")}</p>
          <p className="font-display my-4 text-4xl font-bold">{usd(o.cents)}</p>
          <p>{t("Depois, ","Then ")}{usd(renewal)}{t("/mês até cancelar.","/month until canceled.")}</p>
          {live && <a className={"mt-6 block "+green} href={"/checkout/plan?plan=nova_ads&billing="+o.weeks+"w"}>{t("Assinar","Subscribe")} →</a>}
        </article>)}</div>
        {!live && <p className={"mt-6 "+green}>{t("Preços previstos. Vendas fechadas durante a validação da Meta.","Proposed pricing. Sales closed during Meta validation.")}</p>}
        <p className="mt-5 max-w-3xl leading-relaxed text-zinc-300">{t("Pagamento inicial imediato, sem acesso gratuito. A verba de mídia é separada. Adicione saldo ou configure o pagamento na sua conta de anúncios da Meta. Cancelar a NOVA interrompe a gestão ao fim do acesso. Para interromper gastos, pause os anúncios na Meta. Vendas não são garantidas.","Payment is due upfront. No free access. Fund your Meta ad account or configure billing there separately. Canceling NOVA ends management when access expires. Pause ads on Meta to stop spending. Sales are not guaranteed.")}</p>
      </section>
      <footer className="flex gap-6 border-t border-white/15 py-8"><a href="/terms">{t("Termos","Terms")}</a><a href="/privacy">{t("Privacidade","Privacy")}</a><a href="/contact">{t("Contato","Contact")}</a></footer>
    </div>
  </main>
}
