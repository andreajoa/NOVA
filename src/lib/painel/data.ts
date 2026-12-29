/* eslint-disable @typescript-eslint/no-explicit-any */
// Data for the owner panel. Sources of truth:
//   sign-ups  → Clerk (every account, even ones that never reached the database)
//   payments  → Stripe (checkout sessions, invoices, subscriptions of the NOVA account)
//   visits    → painel_events / painel_visitors (first-party counter)
//   usage     → D1 users / projects / free_generation_usage / ad_stores
import { getStripe } from "@/lib/stripe"
import { ensureSchema, rows } from "@/lib/painel/core"

const TZ = "-3 hours" // Brasília time for day buckets

type Cache<T> = { at: number; value: T }
const cache = new Map<string, Cache<unknown>>()
async function cached<T>(key: string, ttlMs: number, fresh: boolean, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key) as Cache<T> | undefined
  if (!fresh && hit && Date.now() - hit.at < ttlMs) return hit.value
  const value = await load()
  cache.set(key, { at: Date.now(), value })
  return value
}

// ---------- Clerk ----------

export type Signup = {
  id: string; email: string; name: string; created: number; lastSignIn: number | null; lastActive: number | null; via: string
}

async function loadClerkUsers(): Promise<Signup[]> {
  const key = process.env.CLERK_SECRET_KEY
  if (!key) throw new Error("CLERK_SECRET_KEY ausente")
  const out: Signup[] = []
  for (let offset = 0; offset < 20000; offset += 500) {
    const res = await fetch(`https://api.clerk.com/v1/users?limit=500&offset=${offset}&order_by=-created_at`, {
      headers: { Authorization: `Bearer ${key}`, "User-Agent": "nova-painel/1.0" },
      cache: "no-store",
    })
    if (!res.ok) throw new Error(`Clerk HTTP ${res.status}`)
    const page = (await res.json()) as any[]
    for (const u of page) {
      const primary = (u.email_addresses || []).find((e: any) => e.id === u.primary_email_address_id) || (u.email_addresses || [])[0]
      const via = (u.external_accounts || []).map((a: any) => String(a.provider || "").replace(/^oauth_/, "")).filter(Boolean)
      out.push({
        id: String(u.id),
        email: String(primary?.email_address || ""),
        name: [u.first_name, u.last_name].filter(Boolean).join(" "),
        created: Number(u.created_at || 0),
        lastSignIn: u.last_sign_in_at ? Number(u.last_sign_in_at) : null,
        lastActive: u.last_active_at ? Number(u.last_active_at) : null,
        via: via.length ? via.join(", ") : "e-mail",
      })
    }
    if (page.length < 500) break
  }
  return out
}

// ---------- Stripe ----------

const PRICE_PLAN: Record<string, string> = {
  price_1TTbBXPsIezuzlaECvxgoy59: "basic", price_1TTbElPsIezuzlaEdfyVUJw7: "basic",
  price_1TTbORPsIezuzlaEwyo0LYhF: "plus", price_1TTbQHPsIezuzlaE7gXw5TEb: "plus",
  price_1TTbVuPsIezuzlaEiJP3ukGR: "ultra", price_1TTbbDPsIezuzlaESnMNcqne: "ultra",
  price_1TTbkxPsIezuzlaEysolpSAz: "business", price_1TTbirPsIezuzlaECJ38sSiO: "business",
  price_1UkONbPsIezuzlaE3hdQJrg8: "ad_starter", price_1UkONcPsIezuzlaEf0xey30V: "ad_starter",
  price_1UkONdPsIezuzlaEfNM9Ys4M: "ad_growth", price_1UkONdPsIezuzlaEKsJl4eRm: "ad_growth",
  price_1UkONfPsIezuzlaE2FC7zSHK: "ad_scale", price_1UkONgPsIezuzlaE4k3fKdhB: "ad_scale",
}
const NOVA_PLANS = new Set(["basic", "plus", "ultra", "business", "ad_starter", "ad_growth", "ad_scale"])

export type Payment = {
  id: string; at: number; email: string; userId: string; customer: string; amount: number; currency: string
  plan: string; kind: string; interval: string; status: string
}
export type Checkout = {
  id: string; at: number; email: string; userId: string; customer: string; amount: number; currency: string
  plan: string; interval: string; status: string; paid: boolean; mode: string
}
export type Subscription = {
  id: string; customer: string; email: string; userId: string; plan: string; status: string; amount: number; currency: string
  interval: string; started: number; periodEnd: number | null; cancelAt: number | null; canceledAt: number | null
}

function isNovaSession(s: any): boolean {
  const ref = String(s.client_reference_id || s.metadata?.userId || "")
  const success = String(s.success_url || "")
  return ref.startsWith("user_") || /novvideos|nova-black-omega|nova\.nexaclouds/.test(success) || NOVA_PLANS.has(String(s.metadata?.plan || "")) || s.metadata?.type === "api_credits"
}

async function loadStripe() {
  const stripe = getStripe()
  const sessions = (await stripe.checkout.sessions.list({ limit: 100 }).autoPagingToArray({ limit: 2000 })) as any[]
  const nova = sessions.filter(isNovaSession)
  const customers = new Set(nova.map((s) => String(s.customer || "")).filter(Boolean))
  const userByCustomer = new Map<string, string>()
  const emailByCustomer = new Map<string, string>()
  for (const s of nova) {
    const c = String(s.customer || "")
    const uid = String(s.client_reference_id || s.metadata?.userId || "")
    if (c && uid && !userByCustomer.has(c)) userByCustomer.set(c, uid)
    const email = String(s.customer_details?.email || s.customer_email || "")
    if (c && email && !emailByCustomer.has(c)) emailByCustomer.set(c, email)
  }

  const checkouts: Checkout[] = nova.map((s) => ({
    id: String(s.id),
    at: Number(s.created) * 1000,
    email: String(s.customer_details?.email || s.customer_email || emailByCustomer.get(String(s.customer || "")) || ""),
    userId: String(s.client_reference_id || s.metadata?.userId || userByCustomer.get(String(s.customer || "")) || ""),
    customer: String(s.customer || ""),
    amount: Number(s.amount_total || 0) / 100,
    currency: String(s.currency || "usd").toUpperCase(),
    plan: s.metadata?.type === "api_credits" ? `Créditos API (${s.metadata?.pack || "pacote"})` : String(s.metadata?.plan || "?"),
    interval: String(s.metadata?.billing || (s.mode === "payment" ? "avulso" : "")),
    status: String(s.status || ""),
    paid: s.payment_status === "paid" || s.payment_status === "no_payment_required",
    mode: String(s.mode || ""),
  }))

  const subsRaw = (await stripe.subscriptions.list({ status: "all", limit: 100, expand: ["data.customer"] }).autoPagingToArray({ limit: 2000 })) as any[]
  const subscriptions: Subscription[] = subsRaw
    .filter((s) => customers.has(typeof s.customer === "string" ? s.customer : String(s.customer?.id || "")) || NOVA_PLANS.has(String(s.metadata?.plan || "")))
    .map((s) => {
      const cust = typeof s.customer === "string" ? s.customer : String(s.customer?.id || "")
      const item = s.items?.data?.[0] || {}
      const price = item.price || {}
      return {
        id: String(s.id),
        customer: cust,
        email: String((typeof s.customer === "object" && s.customer?.email) || emailByCustomer.get(cust) || ""),
        userId: String(s.metadata?.userId || userByCustomer.get(cust) || ""),
        plan: String(s.metadata?.plan || PRICE_PLAN[String(price.id || "")] || price.nickname || "?"),
        status: String(s.status),
        amount: Number(price.unit_amount || 0) / 100,
        currency: String(price.currency || "usd").toUpperCase(),
        interval: String(price.recurring?.interval === "year" ? "anual" : "mensal"),
        started: Number(s.start_date || s.created) * 1000,
        periodEnd: item.current_period_end || s.current_period_end ? Number(item.current_period_end || s.current_period_end) * 1000 : null,
        cancelAt: s.cancel_at ? Number(s.cancel_at) * 1000 : null,
        canceledAt: s.canceled_at ? Number(s.canceled_at) * 1000 : null,
      }
    })
  const subById = new Map(subscriptions.map((s) => [s.id, s]))
  for (const s of subscriptions) customers.add(s.customer)

  const invoicesRaw = (await stripe.invoices.list({ status: "paid", limit: 100 }).autoPagingToArray({ limit: 3000 })) as any[]
  const payments: Payment[] = []
  for (const inv of invoicesRaw) {
    const cust = String(inv.customer || "")
    if (!customers.has(cust) || Number(inv.amount_paid || 0) <= 0) continue
    const subId = String(inv.subscription || inv.parent?.subscription_details?.subscription || "")
    const sub = subById.get(subId)
    const priceId = String(inv.lines?.data?.[0]?.pricing?.price_details?.price || inv.lines?.data?.[0]?.price?.id || "")
    payments.push({
      id: String(inv.id),
      at: Number(inv.status_transitions?.paid_at || inv.created) * 1000,
      email: String(inv.customer_email || emailByCustomer.get(cust) || ""),
      userId: String(sub?.userId || userByCustomer.get(cust) || ""),
      customer: cust,
      amount: Number(inv.amount_paid) / 100,
      currency: String(inv.currency || "usd").toUpperCase(),
      plan: String(sub?.plan || PRICE_PLAN[priceId] || "?"),
      kind: inv.billing_reason === "subscription_create" ? "Assinatura nova" : inv.billing_reason === "subscription_cycle" ? "Renovação" : "Cobrança",
      interval: sub?.interval || "",
      status: "pago",
    })
  }
  // One-off payments (API credit packs) do not create invoices.
  for (const c of checkouts) {
    if (c.mode === "payment" && c.paid && c.amount > 0) {
      payments.push({ id: c.id, at: c.at, email: c.email, userId: c.userId, customer: c.customer, amount: c.amount, currency: c.currency, plan: c.plan, kind: "Compra avulsa", interval: "avulso", status: "pago" })
    }
  }
  payments.sort((a, b) => b.at - a.at)
  checkouts.sort((a, b) => b.at - a.at)
  subscriptions.sort((a, b) => b.started - a.started)
  return { payments, checkouts, subscriptions }
}

// ---------- D1 (usage + visits) ----------

async function settled<T>(p: Promise<T>, fallback: T, errors: string[], label: string): Promise<T> {
  try {
    return await p
  } catch (err) {
    errors.push(`${label}: ${err instanceof Error ? err.message.slice(0, 160) : String(err)}`)
    return fallback
  }
}

export async function panelData(opts: { days: number; fresh: boolean }) {
  const errors: string[] = []
  const now = Date.now()
  const since = opts.days > 0 ? now - opts.days * 86400_000 : 0
  await settled(ensureSchema(), undefined, errors, "tabelas")

  const q = (sql: string, params: unknown[] = []) => settled(rows(sql, params), [] as Record<string, unknown>[], errors, "banco")

  const [
    clerk, stripe,
    dbUsers, gens, freeUse, stores,
    kpi, avgDur, bounce, online, daily, sources, campaigns, referrers, countries, cities, devices, oses, browsers, pages, landings, clicks, live, visitors, linked, preview,
  ] = await Promise.all([
    settled(cached("clerk", 60_000, opts.fresh, loadClerkUsers), [] as Signup[], errors, "Clerk (cadastros)"),
    settled(cached("stripe", 60_000, opts.fresh, loadStripe), { payments: [], checkouts: [], subscriptions: [] } as Awaited<ReturnType<typeof loadStripe>>, errors, "Stripe (pagamentos)"),
    q(`SELECT id, clerk_id, email, plan, credits, subscription_status, role, created_at FROM users`),
    q(`SELECT user_id, COUNT(*) n, MAX(created_at) last FROM projects GROUP BY user_id`),
    q(`SELECT user_id, SUM(used) n FROM free_generation_usage GROUP BY user_id`),
    q(`SELECT user_id, COUNT(*) n, GROUP_CONCAT(shop_domain, ', ') shops FROM ad_stores GROUP BY user_id`),
    q(`SELECT COUNT(DISTINCT vid) visitors, COUNT(DISTINCT sid) sessions, SUM(ev='pv') pageviews, SUM(ev='click') clicks FROM painel_events WHERE ts >= ?`, [since]),
    q(`SELECT AVG(d) avg FROM (SELECT sid, SUM(dur) d FROM painel_events WHERE ts >= ? AND ev='end' GROUP BY sid)`, [since]),
    q(`SELECT COUNT(*) total, SUM(p = 1) single FROM (SELECT sid, SUM(ev='pv') p FROM painel_events WHERE ts >= ? GROUP BY sid)`, [since]),
    q(`SELECT COUNT(DISTINCT vid) n FROM painel_events WHERE ts >= ?`, [now - 5 * 60_000]),
    q(`SELECT date(ts/1000, 'unixepoch', '${TZ}') day, COUNT(DISTINCT vid) visitors, SUM(ev='pv') pageviews FROM painel_events WHERE ts >= ? GROUP BY day ORDER BY day`, [since]),
    q(`SELECT src, med, COUNT(DISTINCT vid) visitors, COUNT(*) sessions FROM painel_events WHERE ts >= ? AND newses = 1 GROUP BY src, med ORDER BY visitors DESC LIMIT 40`, [since]),
    q(`SELECT cmp, src, COUNT(DISTINCT vid) visitors FROM painel_events WHERE ts >= ? AND newses = 1 AND cmp <> '' GROUP BY cmp, src ORDER BY visitors DESC LIMIT 40`, [since]),
    q(`SELECT ref, COUNT(DISTINCT vid) visitors FROM painel_events WHERE ts >= ? AND newses = 1 AND ref <> '' GROUP BY ref ORDER BY visitors DESC LIMIT 40`, [since]),
    q(`SELECT country, COUNT(DISTINCT vid) visitors FROM painel_events WHERE ts >= ? GROUP BY country ORDER BY visitors DESC LIMIT 60`, [since]),
    q(`SELECT city, region, country, COUNT(DISTINCT vid) visitors FROM painel_events WHERE ts >= ? AND city <> '' GROUP BY city, region, country ORDER BY visitors DESC LIMIT 80`, [since]),
    q(`SELECT dev k, COUNT(DISTINCT vid) visitors FROM painel_events WHERE ts >= ? GROUP BY dev ORDER BY visitors DESC`, [since]),
    q(`SELECT os k, COUNT(DISTINCT vid) visitors FROM painel_events WHERE ts >= ? GROUP BY os ORDER BY visitors DESC`, [since]),
    q(`SELECT br k, COUNT(DISTINCT vid) visitors FROM painel_events WHERE ts >= ? GROUP BY br ORDER BY visitors DESC`, [since]),
    q(`SELECT path, SUM(ev='pv') views, COUNT(DISTINCT CASE WHEN ev='pv' THEN vid END) visitors,
              AVG(CASE WHEN ev='end' THEN dur END) avg_dur, AVG(CASE WHEN ev='end' THEN sc END) avg_scroll
       FROM painel_events WHERE ts >= ? AND ev IN ('pv','end') GROUP BY path ORDER BY views DESC LIMIT 80`, [since]),
    q(`SELECT path, COUNT(*) sessions FROM painel_events WHERE ts >= ? AND newses = 1 AND ev='pv' GROUP BY path ORDER BY sessions DESC LIMIT 40`, [since]),
    q(`SELECT label, path, COUNT(*) n, COUNT(DISTINCT vid) visitors FROM painel_events WHERE ts >= ? AND ev='click' GROUP BY label, path ORDER BY n DESC LIMIT 80`, [since]),
    q(`SELECT ts, vid, uid, ev, path, label, src, ref, city, region, country, dev, br FROM painel_events WHERE ev IN ('pv','click') ORDER BY ts DESC LIMIT 80`),
    q(`SELECT * FROM painel_visitors WHERE last_ts >= ? ORDER BY last_ts DESC LIMIT 400`, [since]),
    q(`SELECT * FROM painel_visitors WHERE uid <> '' ORDER BY first_ts`),
    q(`SELECT label, COUNT(DISTINCT sid) sessions FROM painel_events WHERE ev='preview' AND ts>=? GROUP BY label`, [since]),
  ])

  // ----- join everything per account -----
  const dbByClerk = new Map<string, Record<string, unknown>>()
  for (const u of dbUsers) dbByClerk.set(String(u.clerk_id || u.id), u)
  const gensBy = new Map(gens.map((g) => [String(g.user_id), g]))
  const freeBy = new Map(freeUse.map((g) => [String(g.user_id), Number(g.n || 0)]))
  const storesBy = new Map(stores.map((g) => [String(g.user_id), g]))
  const firstTouch = new Map<string, Record<string, unknown>>()
  for (const v of linked) if (!firstTouch.has(String(v.uid))) firstTouch.set(String(v.uid), v)
  const clerkById = new Map(clerk.map((u) => [u.id, u]))
  const clerkByEmail = new Map(clerk.filter((u) => u.email).map((u) => [u.email.toLowerCase(), u]))
  const resolveUser = (userId: string, email: string) => clerkById.get(userId) || (email ? clerkByEmail.get(email.toLowerCase()) : undefined)

  const paidBy = new Map<string, number>()
  for (const p of stripe.payments) {
    const u = resolveUser(p.userId, p.email)
    const key = u?.id || p.email.toLowerCase()
    paidBy.set(key, (paidBy.get(key) || 0) + p.amount)
  }
  const activeSubBy = new Map<string, Subscription>()
  for (const s of stripe.subscriptions) {
    const u = resolveUser(s.userId, s.email)
    const key = u?.id || s.email.toLowerCase()
    if (!activeSubBy.has(key) || s.status === "active") activeSubBy.set(key, s)
  }

  const accounts = clerk.map((u) => {
    const db = dbByClerk.get(u.id)
    const g = gensBy.get(u.id)
    const st = storesBy.get(u.id)
    const ft = firstTouch.get(u.id)
    const sub = activeSubBy.get(u.id)
    return {
      id: u.id, email: u.email, name: u.name, created: u.created, lastSignIn: u.lastSignIn, lastActive: u.lastActive, via: u.via,
      inDb: Boolean(db), plan: String(db?.plan || "—"), credits: db ? Number(db.credits ?? 0) : null, role: String(db?.role || ""),
      generations: Number(g?.n || 0), lastGeneration: g?.last ? String(g.last) : "", freeUsed: freeBy.get(u.id) || 0,
      stores: Number(st?.n || 0), shops: String(st?.shops || ""),
      source: ft ? String(ft.src || "Direto") : "", sourceRef: ft ? String(ft.ref || "") : "", campaign: ft ? String(ft.cmp || "") : "",
      landing: ft ? String(ft.landing || "") : "", city: ft ? String(ft.city || "") : "", region: ft ? String(ft.region || "") : "", country: ft ? String(ft.country || "") : "",
      device: ft ? String(ft.dev || "") : "", firstVisit: ft ? Number(ft.first_ts) : null, vid: ft ? String(ft.vid) : "",
      paid: paidBy.get(u.id) || 0, subStatus: sub?.status || "", subPlan: sub?.plan || "", subAmount: sub?.amount || 0, subInterval: sub?.interval || "",
    }
  })

  // ----- alerts: things that are wrong right now -----
  const alerts: string[] = []
  const missingInDb = accounts.filter((a) => !a.inDb).length
  if (missingInDb > 0) alerts.push(`${missingInDb} cadastro(s) existem no login (Clerk) mas não chegaram ao banco do NOVA — a sincronização de novos usuários não está gravando.`)
  const payingWrongPlan = accounts.filter((a) => (a.subStatus === "active" || a.subStatus === "past_due") && a.inDb && !NOVA_PLANS.has(a.plan) && a.role !== "admin")
  if (payingWrongPlan.length) alerts.push(`${payingWrongPlan.length} assinante(s) com cobrança ativa na Stripe estão com plano "${payingWrongPlan.map((a) => a.plan).join(", ")}" no banco (plano pago não foi ativado): ${payingWrongPlan.map((a) => a.email).join(", ")}.`)
  const pastDue = stripe.subscriptions.filter((s) => s.status === "past_due")
  if (pastDue.length) alerts.push(`${pastDue.length} assinatura(s) com pagamento atrasado (cartão recusado): ${pastDue.map((s) => s.email || s.customer).join(", ")}.`)

  // ----- headline numbers -----
  const inRange = (t: number | null | undefined) => typeof t === "number" && t >= since
  const signupsInRange = accounts.filter((a) => inRange(a.created))
  const paymentsInRange = stripe.payments.filter((p) => inRange(p.at))
  const checkoutsInRange = stripe.checkouts.filter((c) => inRange(c.at))
  const active = stripe.subscriptions.filter((s) => s.status === "active" || s.status === "trialing" || s.status === "past_due")
  const mrr = active.reduce((sum, s) => sum + (s.interval === "anual" ? s.amount / 12 : s.amount), 0)
  const payingCustomers = new Set(stripe.payments.map((p) => resolveUser(p.userId, p.email)?.id || p.email.toLowerCase())).size

  const dayOf = (ms: number) => new Date(ms - 3 * 3600_000).toISOString().slice(0, 10)
  const dayMap = new Map<string, { day: string; visitors: number; pageviews: number; signups: number; payments: number; revenue: number }>()
  const dayRow = (day: string) => {
    if (!dayMap.has(day)) dayMap.set(day, { day, visitors: 0, pageviews: 0, signups: 0, payments: 0, revenue: 0 })
    return dayMap.get(day)!
  }
  for (const d of daily) Object.assign(dayRow(String(d.day)), { visitors: Number(d.visitors || 0), pageviews: Number(d.pageviews || 0) })
  for (const a of signupsInRange) dayRow(dayOf(a.created)).signups += 1
  for (const p of paymentsInRange) { const r = dayRow(dayOf(p.at)); r.payments += 1; r.revenue += p.amount }

  const emailOfUid = new Map(accounts.map((a) => [a.id, a.email]))
  const visitorsOut = visitors.map((v) => ({ ...v, email: emailOfUid.get(String(v.uid)) || "" }))
  const liveOut = live.map((e) => ({ ...e, email: emailOfUid.get(String(e.uid)) || "" }))

  const sessions = Number(kpi[0]?.sessions || 0)
  return {
    preview: Object.fromEntries(preview.map(r => [String(r.label), Number(r.sessions)])),
    generatedAt: now, days: opts.days, since, errors, alerts,
    kpis: {
      online: Number(online[0]?.n || 0),
      visitors: Number(kpi[0]?.visitors || 0), sessions, pageviews: Number(kpi[0]?.pageviews || 0), clicks: Number(kpi[0]?.clicks || 0),
      avgSessionSec: Math.round(Number(avgDur[0]?.avg || 0)),
      bounceRate: Number(bounce[0]?.total || 0) ? Math.round((Number(bounce[0]?.single || 0) / Number(bounce[0]?.total)) * 100) : 0,
      signups: signupsInRange.length, signupsTotal: accounts.length,
      checkoutsStarted: checkoutsInRange.length, checkoutsPaid: checkoutsInRange.filter((c) => c.paid).length,
      revenue: paymentsInRange.reduce((s, p) => s + p.amount, 0), revenueAll: stripe.payments.reduce((s, p) => s + p.amount, 0),
      payments: paymentsInRange.length, payingCustomers, activeSubs: active.length, mrr,
    },
    daily: [...dayMap.values()].sort((a, b) => a.day.localeCompare(b.day)),
    sources, campaigns, referrers, countries, cities, devices, oses, browsers, pages, landings, clicks,
    live: liveOut, visitors: visitorsOut,
    accounts,
    payments: stripe.payments, subscriptions: stripe.subscriptions,
    checkouts: stripe.checkouts.map((c) => ({ ...c, account: resolveUser(c.userId, c.email)?.email || c.email })),
  }
}

export async function visitorJourney(id: string) {
  await ensureSchema()
  const isUser = id.startsWith("user_")
  const events = await rows(
    isUser
      ? `SELECT e.* FROM painel_events e WHERE e.vid IN (SELECT vid FROM painel_visitors WHERE uid = ?) OR e.uid = ? ORDER BY e.ts DESC LIMIT 600`
      : `SELECT * FROM painel_events WHERE vid = ? ORDER BY ts DESC LIMIT 600`,
    isUser ? [id, id] : [id]
  )
  const visitor = await rows(isUser ? `SELECT * FROM painel_visitors WHERE uid = ? ORDER BY first_ts` : `SELECT * FROM painel_visitors WHERE vid = ?`, [id])
  return { visitor, events }
}
