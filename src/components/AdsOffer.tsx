import Link from "next/link";
import { guides, hub } from "@/lib/ads/guides";
import { offers, renewal } from "@/lib/ads/offer";
import { perDayCents } from "@/lib/ads/blueprint";

export const metadata = {
  title: { absolute: "Facebook & Instagram Ad Management for Shopify | NOVA Ads" },
  verification: { other: { "msvalidate.01": "44BB1F5090F19C32CDB3EB2C3D47CBF9" } },
  openGraph: {
    title: "NOVA Ads for Facebook and Instagram",
    description: "Plan campaigns, manage budgets and compare Meta results with Shopify orders.",
    url: "https://www.novvideos.online/",
    type: "website",
  },
  description:
    "Run Facebook and Instagram campaigns, control budgets and track purchases attributed by Meta.",
  alternates: { canonical: "https://www.novvideos.online" },
};

export function OfferPage({
  pricing = false,
  pt = false,
  accountSlot,
  noticeBanner,
}: {
  pricing?: boolean;
  pt?: boolean;
  accountSlot?: React.ReactNode;
  noticeBanner?: React.ReactNode;
} = {}) {
  const t = (a: string, b: string) => (pt ? a : b);
  const usd = (c: number) =>
    "US$ " + (c / 100).toFixed(2).replace(".", pt ? "," : ".");
  const live = process.env.NOVA_ADS_CHECKOUT === "enabled";
  const PlanHeading = pricing ? "h1" : "h2";
  const green = "text-[#d6fa56]";
  const startHref = pt ? "/start?lang=pt" : "/start";

  const features = [
    t(
      "Ganchos, textos e variações de criativos em inglês",
      "AI ad copy, hooks & creative variations",
    ),
    t(
      "Campanhas criadas pausadas na sua conta da Meta",
      "Campaigns created paused in your own Meta account",
    ),
    t(
      "Gestão assistida (aprovação) ou automática com limite de 10%/24 h",
      "Assisted approval or autopilot (10%/24h budget cap)",
    ),
    t(
      "Atribuição de vendas via Meta, Shopify, FlowNexa e NovaMail",
      "Purchase tracking via Meta, Shopify, FlowNexa & NovaMail",
    ),
    t(
      "Diagnóstico de página e rascunhos contra fadiga criativa",
      "Landing page diagnostics & creative fatigue drafts",
    ),
    t("Cancele quando quiser, sem fidelidade", "Cancel anytime, no contracts"),
  ];

  const faqs = [
    [
      t(
        "Por que existem 3 períodos iniciais (2, 4 e 8 semanas)?",
        "Why are there 3 initial terms (2, 4, and 8 weeks)?",
      ),
      t(
        "Todos os planos liberam a plataforma completa desde o primeiro dia. A diferença é quanto tempo você paga o valor reduzido inicial antes da renovação padrão de US$ 79,95/mês: 14 dias no plano de 2 semanas (US$ 1,43/dia), 28 dias no de 4 semanas (US$ 1,07/dia) ou 56 dias no de 8 semanas (US$ 0,89/dia).",
        "Every plan unlocks the full platform on day one. The difference is how long you keep the lower introductory rate before standard US$ 79.95/month billing starts: 14 days on the 2-week term (US$ 1.43/day), 28 days on the 4-week term (US$ 1.07/day), or 56 days on the 8-week term (US$ 0.89/day).",
      ),
    ],
    [
      t(
        "A NOVA publica ou gasta minha verba sem permissão?",
        "Will NOVA launch ads or spend my budget without approval?",
      ),
      t(
        "Não. Toda campanha, conjunto e anúncio é enviado pausado para o seu Gerenciador da Meta. Você revisa e ativa quando quiser. No modo assistido, cada ajuste pede sua aprovação; no automático, as regras só atuam após o gasto mínimo e respeitam o teto e o intervalo de 24 horas.",
        "No. Every campaign, ad set, and ad is submitted in paused mode inside your Meta Ads Manager so you review and activate it yourself. In assisted mode, every change requires approval; in autopilot, rules only act after minimum spend with a 24-hour cooldown.",
      ),
    ],
    [
      t(
        "A assinatura inclui o dinheiro pago ao Facebook/Instagram?",
        "Does the subscription include my Meta ad spend?",
      ),
      t(
        "Não. A assinatura cobre o software NOVA Ads. Sua verba de mídia fica na sua própria conta de anúncios da Meta, com o cartão ou saldo configurado diretamente lá.",
        "No. Your subscription covers the NOVA Ads software. Your ad spend stays inside your own Meta ad account and is billed directly by Meta.",
      ),
    ],
    [
      t(
        "Como isso difere de uma agência ou de usar apenas o ChatGPT?",
        "How is this different from an agency or just prompting ChatGPT?",
      ),
      t(
        "Agências cobram mensalidades altas e demoram para testar; ferramentas de chat só entregam texto solto. A NOVA lê a página do produto, cria variações e rascunhos de vídeo, envia a campanha pausada para a Meta e monitora gasto, compras e ROAS no mesmo painel.",
        "Agencies charge heavy retainers and move slowly; general chat tools only hand you text. NOVA reads your product page, builds variations and studio drafts, submits paused campaigns directly to your Meta account, and monitors spend, purchases, and ROAS in one place.",
      ),
    ],
    [
      t(
        "Preciso de uma loja Shopify para usar?",
        "Do I need a Shopify store to use NOVA Ads?",
      ),
      t(
        "Não. Você pode colar qualquer link público de produto ou serviço, conectar uma loja Shopify com token próprio, ou anunciar para cliques no WhatsApp (wa.me) e páginas de agendamento.",
        "No. You can paste any public product or service URL, connect a Shopify store with your Admin API token, or run campaigns for WhatsApp (wa.me) clicks and booking pages.",
      ),
    ],
    [
      t("Vocês oferecem plano gratuito?", "Do you have a free tier?"),
      t(
        "Não oferecemos plano gratuito limitado. Você pode montar seu plano inicial personalizado gratuitamente em 2 minutos e, quando as vendas estiverem abertas, começar pelo período inicial de 2 semanas com acesso completo.",
        "No stripped-down free tier. You can build your tailored launch blueprint for free in 2 minutes, and once sales open, start with the 2-week introductory plan for full platform access.",
      ),
    ],
  ];

  return (
    <main
      lang={pt ? "pt-BR" : "en"}
      className="min-h-screen bg-[#0b0e0c] px-5 text-[#f5f6ef]"
    >
      <div className="mx-auto max-w-6xl">
        <nav className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 py-6">
          <a
            href={pt ? "/?lang=pt" : "/"}
            className="font-display text-2xl font-bold tracking-tight"
          >
            NOVA <span className={green}>Ads</span>
          </a>
          <div className="hidden items-center gap-6 text-sm text-zinc-300 md:flex">
            {!pricing && (
              <a href="#how-it-works" className="hover:text-white">
                {t("Como funciona", "How it works")}
              </a>
            )}
            <a href="#plans" className="hover:text-white">
              {t("Planos", "Plans")}
            </a>
            <a href="#faq" className="hover:text-white">
              FAQ
            </a>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <a
              className="text-zinc-300 hover:text-white"
              href={pt ? "?lang=en" : "?lang=pt"}
            >
              {pt ? "English" : "Português"}
            </a>
            {accountSlot || (
              <Link
                className="text-zinc-300 hover:text-white"
                href="/sign-in?redirect_url=%2Fdashboard%2Fads"
              >
                {t("Entrar", "Sign in")}
              </Link>
            )}
            <a
              href={startHref}
              className="rounded-full bg-[#d6fa56] px-4 py-2 text-xs font-semibold text-black transition hover:bg-[#e3ff7a]"
            >
              {t("Montar plano →", "Get NOVA →")}
            </a>
          </div>
        </nav>

        {noticeBanner}

        {!pricing && (
          <>
            <section className="grid items-center gap-12 py-14 lg:grid-cols-[1.25fr_0.95fr] lg:py-22">
              <div>
                <p
                  className={`text-xs font-semibold uppercase tracking-[0.18em] ${green}`}
                >
                  {t(
                    "GESTOR DE ANÚNCIOS COM IA · FACEBOOK & INSTAGRAM",
                    "AI META ADS MANAGER · FACEBOOK & INSTAGRAM",
                  )}
                </p>
                <h1 className="font-display my-5 text-5xl font-semibold leading-[1.01] tracking-tight md:text-7xl">
                  {t(
                    "Sua loja vende. A NOVA cuida dos anúncios.",
                    "You run the store. NOVA runs the ads.",
                  )}
                </h1>
                <p className="max-w-xl text-lg leading-relaxed text-zinc-300 md:text-xl">
                  {t(
                    "Cole o link do produto. A NOVA cria variações de anúncio, monta sua campanha pausada dentro da sua conta da Meta e protege sua verba com regras claras.",
                    "Paste a product link. NOVA creates ad variations, builds your paused campaign inside your own Meta account, and manages budgets under clear guardrails.",
                  )}
                </p>

                <form
                  action="/start"
                  method="get"
                  className="mt-8 flex max-w-xl flex-col gap-3 sm:flex-row"
                >
                  {pt && <input type="hidden" name="lang" value="pt" />}
                  <input
                    type="text"
                    name="url"
                    placeholder={t(
                      "Cole o link da sua loja ou produto (opcional)",
                      "Paste your store or product URL (optional)",
                    )}
                    aria-label={t(
                      "Link da sua loja ou produto",
                      "Store or product URL",
                    )}
                    className="h-14 flex-1 rounded-full border border-white/20 bg-[#131814] px-5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-[#d6fa56]"
                  />
                  <button
                    type="submit"
                    className="h-14 cursor-pointer rounded-full bg-[#d6fa56] px-7 text-sm font-semibold text-black transition hover:bg-[#e3ff7a]"
                  >
                    {t("Montar meu plano →", "Build my plan →")}
                  </button>
                </form>

                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-400">
                  <span>
                    {t(
                      "A partir de US$ 0,89/dia no período inicial",
                      "From US$ 0.89/day during intro term",
                    )}
                  </span>
                  <span>·</span>
                  <span>
                    {t(
                      "Campanhas sempre criadas pausadas",
                      "Campaigns always start paused",
                    )}
                  </span>
                  <span>·</span>
                  <a href="#plans" className="text-zinc-200 underline">
                    {t("Ver planos ↓", "View plans ↓")}
                  </a>
                </div>
                {!live && (
                  <p className="mt-4 text-xs text-zinc-400">
                    {t(
                      "Integração com a Meta em validação. Novas assinaturas em breve.",
                      "Meta integration under review. New subscriptions coming soon.",
                    )}
                  </p>
                )}
              </div>

              <article className="rounded-3xl border border-white/15 bg-[#131814] p-7 shadow-2xl">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>
                    {t(
                      "Exemplo ilustrativo · Meta · 7 dias",
                      "Illustrative example · Meta · 7 days",
                    )}
                  </span>
                  <span className="rounded-full border border-[#d6fa56]/40 px-2.5 py-0.5 font-mono text-[11px] text-[#d6fa56]">
                    {t("MODO ASSISTIDO", "ASSISTED MODE")}
                  </span>
                </div>
                <p className="mt-8 text-sm text-zinc-400">
                  {t("Receita atribuída", "Attributed revenue")}
                </p>
                <strong className="font-display text-5xl">US$ 960</strong>
                <div className="my-6 grid grid-cols-3 gap-2 border-y border-white/10 py-5">
                  {[
                    [t("Gasto", "Spend"), "US$ 240"],
                    [t("Compras", "Purchases"), "12"],
                    ["ROAS", "4×"],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <span className="text-xs text-zinc-400">{k}</span>
                      <p className="mt-1 text-lg font-semibold">{v}</p>
                    </div>
                  ))}
                </div>
                <p className={`text-sm font-medium ${green}`}>
                  {t(
                    "Proposta aguardando sua aprovação",
                    "Recommendation pending your approval",
                  )}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  {t(
                    "O retorno passou da meta de 3×. A NOVA sugere aumentar a verba diária de US$ 40 para US$ 44 (+10%, dentro do teto diário).",
                    "Return exceeded the 3× target. NOVA suggests raising daily spend from US$ 40 to US$ 44 (+10%, inside your daily cap).",
                  )}
                </p>
                <div className="mt-5 grid grid-cols-3 gap-2 border-t border-white/10 pt-4 text-[11px] text-zinc-400">
                  <div>
                    <strong className="block text-zinc-200">
                      {t("Seg", "Mon")}
                    </strong>
                    {t("Variantes pausadas", "Paused variants")}
                  </div>
                  <div>
                    <strong className="block text-zinc-200">
                      {t("Qua", "Wed")}
                    </strong>
                    {t("Checagem ROAS", "ROAS check")}
                  </div>
                  <div>
                    <strong className="block text-zinc-200">
                      {t("Sex", "Fri")}
                    </strong>
                    {t("Alerta fadiga", "Fatigue draft")}
                  </div>
                </div>
              </article>
            </section>

            <section
              id="how-it-works"
              className="border-t border-white/10 py-14"
            >
              <p
                className={`text-xs font-semibold uppercase tracking-[0.18em] ${green}`}
              >
                {t("DA CONFIGURAÇÃO ÀS VENDAS", "FROM SETUP TO SALES")}
              </p>
              <h2 className="font-display mt-2 text-3xl font-semibold md:text-4xl">
                {t(
                  "Como a NOVA trabalha dentro da sua conta da Meta",
                  "How NOVA runs inside your own Meta account",
                )}
              </h2>
              <div className="mt-8 grid gap-5 md:grid-cols-3">
                {[
                  [
                    "01",
                    t("Responda 4 perguntas", "Build your blueprint"),
                    t(
                      "Escolha objetivo, cole seu link e defina teto diário e modo de controle em 2 minutos.",
                      "Pick your goal, paste your product link, and set your daily cap and control mode in 2 minutes.",
                    ),
                  ],
                  [
                    "02",
                    t(
                      "Conecte a Meta e revise pausado",
                      "Connect Meta & review paused",
                    ),
                    t(
                      "A NOVA gera 5 ganchos, variações e sobe a campanha pausada na sua conta. Nada gasta sem seu ok.",
                      "NOVA generates 5 hooks and variations, then creates the campaign paused in your account. Nothing spends without your ok.",
                    ),
                  ],
                  [
                    "03",
                    t(
                      "Otimize com limites claros",
                      "Optimize within guardrails",
                    ),
                    t(
                      "Acompanhe compras da Meta, Shopify, FlowNexa e NovaMail. Pause anúncios fracos e ajuste verba em até 10%/24 h.",
                      "Track purchases across Meta, Shopify, FlowNexa, and NovaMail. Pause weak ads and adjust budgets by up to 10% every 24h.",
                    ),
                  ],
                ].map(([num, title, desc]) => (
                  <article
                    key={num}
                    className="rounded-2xl border border-white/12 bg-[#111512] p-6"
                  >
                    <span className={`font-mono text-sm font-bold ${green}`}>
                      {num}
                    </span>
                    <h3 className="mt-3 text-xl font-semibold text-white">
                      {title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                      {desc}
                    </p>
                  </article>
                ))}
              </div>
            </section>

            <section className="border-t border-white/10 py-14">
              <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
                <div>
                  <p
                    className={`text-xs font-semibold uppercase tracking-[0.18em] ${green}`}
                  >
                    {t(
                      "MESMO TRABALHO. OUTRA CONTA.",
                      "SAME JOB. DIFFERENT MATH.",
                    )}
                  </p>
                  <h2 className="font-display mt-2 text-3xl font-semibold md:text-4xl">
                    {t(
                      "O que a NOVA assume sem mensalidade de agência",
                      "What NOVA takes off your plate without agency retainers",
                    )}
                  </h2>
                  <p className="mt-4 text-sm leading-relaxed text-zinc-300">
                    {t(
                      "A NOVA não corrige uma oferta ruim nem promete vendas garantidas. Ela elimina o trabalho repetitivo no Gerenciador de Anúncios e protege seu orçamento com regras explícitas.",
                      "NOVA will not fix a weak offer and sales are never guaranteed. It removes repetitive Ads Manager work and protects your budget with explicit rules.",
                    )}
                  </p>
                  <a
                    href={startHref}
                    className="mt-6 inline-block rounded-full border border-[#d6fa56] px-6 py-3 text-sm font-semibold text-[#d6fa56] transition hover:bg-[#d6fa56] hover:text-black"
                  >
                    {t("Simular meu plano →", "Build my blueprint →")}
                  </a>
                </div>
                <div className="grid gap-3">
                  {[
                    [
                      t("Agência tradicional", "Marketing agency"),
                      t(
                        "US$ 2.000–5.000/mês · contratos longos · espera por ajustes",
                        "US$ 2,000–5,000/mo · long retainers · slow turnaround",
                      ),
                      false,
                    ],
                    [
                      t("Fazer tudo no manual", "Doing it manually"),
                      t(
                        "Horas no Gerenciador de Anúncios · testes sem critério · fadiga tarde demais",
                        "Hours in Ads Manager · guesswork tests · catching ad fatigue too late",
                      ),
                      false,
                    ],
                    [
                      "NOVA Ads",
                      t(
                        "A partir de US$ 19,95 no período inicial · monitoramento contínuo · sua conta Meta, suas regras",
                        "From US$ 19.95 intro term · 24/7 rule checks · your Meta account, your guardrails",
                      ),
                      true,
                    ],
                  ].map(([name, desc, highlight]) => (
                    <div
                      key={String(name)}
                      className={`rounded-2xl border p-5 ${
                        highlight
                          ? "border-[#d6fa56] bg-[#151e12]"
                          : "border-white/12 bg-[#111512]"
                      }`}
                    >
                      <strong
                        className={`text-base ${highlight ? green : "text-white"}`}
                      >
                        {name}
                      </strong>
                      <p className="mt-1 text-sm text-zinc-300">{desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}

        <section id="plans" className="border-t border-white/10 py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p
                className={`text-xs font-semibold uppercase tracking-[0.18em] ${green}`}
              >
                {t("ACESSO COMPLETO DESDE O DIA 1", "FULL ACCESS FROM DAY ONE")}
              </p>
              <PlanHeading className="font-display mt-2 text-4xl font-semibold">
                {pricing ? t("Planos do NOVA Ads", "NOVA Ads pricing") : t("Escolha o período inicial", "Choose your initial term")}
              </PlanHeading>
            </div>
            {!pricing && (
              <a
                href={startHref}
                className="text-sm font-medium text-[#d6fa56] underline"
              >
                {t(
                  "Não sabe qual escolher? Faça o plano em 2 min →",
                  "Not sure where to start? Build your 2-min plan →",
                )}
              </a>
            )}
          </div>
          <p className="my-5 max-w-3xl text-base leading-relaxed text-zinc-300">
            {t(
              "Todos incluem criação de anúncios, acompanhamento de compras e gestão assistida ou automática. Escolha por quanto tempo quer manter o preço inicial (14, 28 ou 56 dias); a renovação mensal de US$ 79,95 só começa após o término do período escolhido.",
              "All terms include ad creation, purchase reporting and assisted or automatic management. Pick how long you lock in the lower introductory rate (14, 28, or 56 days); standard US$ 79.95/month renewal only starts after your chosen intro term ends.",
            )}
          </p>

          <div className="grid gap-5 md:grid-cols-3">
            {offers.map((o) => {
              const days = o.weeks * 7;
              const dailyRate = perDayCents(o.cents, o.weeks);
              const best = o.weeks === 8;
              const subtitle =
                o.weeks === 2
                  ? t(
                      "Ideal para testar o motor no primeiro produto",
                      "Try the engine on your first campaign",
                    )
                  : o.weeks === 4
                    ? t(
                        "Equilíbrio ideal para novos anunciantes",
                        "The sweet spot for new advertisers",
                      )
                    : t(
                        "Menor custo por dia · quase 2 meses no preço inicial",
                        "Lowest cost per day · 56 days locked at intro rate",
                      );
              return (
                <article
                  key={o.weeks}
                  className={`flex flex-col rounded-2xl border p-6 ${
                    best
                      ? "border-[#d6fa56] bg-[#141d11]"
                      : "border-white/15 bg-[#111512]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold text-white">
                      {o.weeks} {t("semanas", "weeks")}
                    </h3>
                    {best && (
                      <span className="rounded-full bg-[#d6fa56] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-black">
                        {t("Mais escolhido", "Most popular")}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">{subtitle}</p>
                  <div className="my-5 flex items-baseline gap-2.5">
                    <p className="font-display text-4xl font-bold text-white">
                      {usd(o.cents)}
                    </p>
                    <span className={`font-mono text-xs ${green}`}>
                      ≈ {usd(dailyRate)}/{t("dia", "day")}
                    </span>
                  </div>
                  <p className="rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs text-zinc-200">
                    {t(
                      `${days} dias pagos hoje. Depois de ${days} dias, ${usd(renewal)}/mês até cancelar.`,
                      `${days} days paid today. After ${days} days, ${usd(renewal)}/month until canceled.`,
                    )}
                  </p>
                  <ul className="mt-5 flex-1 space-y-2.5 text-xs text-zinc-300">
                    {features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <span className={`font-bold ${green}`}>✓</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  {live && (
                    <a
                      className={`mt-6 block rounded-full px-5 py-3 text-center text-sm font-semibold transition ${
                        best
                          ? "bg-[#d6fa56] text-black hover:bg-[#e3ff7a]"
                          : "border border-white/25 text-white hover:border-[#d6fa56] hover:text-[#d6fa56]"
                      }`}
                      href={"/checkout/plan?plan=nova_ads&billing=" + o.weeks + "w"}
                    >
                      {t("Assinar", "Subscribe")} →
                    </a>
                  )}
                </article>
              );
            })}
          </div>

          {!live && (
            <p className={"mt-6 text-sm font-medium " + green}>
              {t(
                "Preços previstos. Vendas fechadas durante a validação da Meta.",
                "Proposed pricing. Sales closed during Meta validation.",
              )}
            </p>
          )}
          <p className="mt-4 max-w-3xl text-xs leading-relaxed text-zinc-400">
            {t(
              "Pagamento inicial imediato, sem acesso gratuito. A verba de mídia é separada. Adicione saldo ou configure o pagamento na sua conta de anúncios da Meta. Cancelar a NOVA interrompe a gestão ao fim do acesso. Para interromper gastos, pause os anúncios na Meta. Vendas não são garantidas.",
              "Payment is due upfront. No free access. Fund your Meta ad account or configure billing there separately. Canceling NOVA ends management when access expires. Pause ads on Meta to stop spending. Sales are not guaranteed.",
            )}
          </p>
        </section>

        <section id="faq" className="border-t border-white/10 py-14">
          <h2 className="font-display text-3xl font-semibold">
            {t("Perguntas frequentes", "Frequently asked questions")}
          </h2>
          <div className="mt-6 grid gap-3">
            {faqs.map(([q, a]) => (
              <details
                key={q}
                className="rounded-2xl border border-white/12 bg-[#111512] p-5"
              >
                <summary className="cursor-pointer text-base font-medium text-white">
                  {q}
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                  {a}
                </p>
              </details>
            ))}
          </div>
        </section>

        {!pricing && (
          <section className="border-t border-white/10 py-14">
            <h2 className="font-display text-3xl font-semibold">
              {t("Você tem duas opções", "Two ways to run Meta ads")}
            </h2>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <article className="rounded-2xl border border-white/12 bg-[#111512] p-6">
                <p className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                  {t("Opção A", "Option A")}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                  {t(
                    "Continuar adivinhando criativos, configurando cada conjunto manualmente e descobrindo tarde demais onde a verba foi gasta.",
                    "Keep guessing creatives, building every ad set by hand, and catching wasted spend inside Ads Manager after the budget is already gone.",
                  )}
                </p>
              </article>
              <article className="rounded-2xl border border-[#d6fa56]/50 bg-[#141d11] p-6">
                <p className={`font-mono text-xs uppercase tracking-wider ${green}`}>
                  {t("Opção B · NOVA Ads", "Option B · NOVA Ads")}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-zinc-200">
                  {t(
                    "Montar seu plano inicial em 2 minutos, revisar campanhas pausadas na sua própria conta e deixar a NOVA monitorar compras e limites para você.",
                    "Build your tailored blueprint in 2 minutes, review paused campaigns in your own Meta account, and let NOVA monitor purchases and budget guardrails.",
                  )}
                </p>
                <a
                  href={startHref}
                  className="mt-5 inline-block rounded-full bg-[#d6fa56] px-6 py-3 text-sm font-semibold text-black transition hover:bg-[#e3ff7a]"
                >
                  {t("Começar meu plano →", "Build my NOVA plan →")}
                </a>
              </article>
            </div>
          </section>
        )}

        {!pt && (
          <section className="border-t border-white/10 py-10">
            <h2 className="font-display text-3xl font-semibold">
              <a href={hub} className="hover:underline">Meta ads guides by country →</a>
            </h2>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {guides.map(g => (
                <a key={g.slug} href={hub + "/" + g.slug} className="text-zinc-200 hover:underline">
                  <span className="block text-sm text-[#d6fa56]">{g.country}</span>
                  {g.title}
                </a>
              ))}
            </div>
          </section>
        )}
        <footer className="flex flex-wrap gap-6 border-t border-white/10 py-8 text-sm text-zinc-400">
          <a href="/terms" className="hover:text-white">
            {t("Termos", "Terms")}
          </a>
          <a href="/privacy" className="hover:text-white">
            {t("Privacidade", "Privacy")}
          </a>
          <a href="/contact" className="hover:text-white">
            {t("Contato", "Contact")}
          </a>
        </footer>
      </div>
    </main>
  );
}
