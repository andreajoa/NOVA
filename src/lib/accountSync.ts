/* eslint-disable @typescript-eslint/no-explicit-any */
// Safety net that keeps the NOVA database in line with its two sources of truth:
//   1. Clerk  → every login account must have a row in `users` (with its real e-mail).
//   2. Stripe → every paying subscriber must have the paid plan, the Stripe ids and the
//               paid video cycle; canceled subscribers go back to the free plan.
// Runs hourly from /api/cron/sync-accounts and is idempotent (only fixes what is wrong).
import { activatePlanSubscription, d1Rows, queryD1 } from "@/lib/db"
import { getStripe } from "@/lib/stripe"
import { activatePaidVideoCycle, deactivatePaidVideoCycle } from "@/lib/freeGenerationQuota"

import { paidOffer } from "./ads/offer"
const PAID_PLANS = new Set(["nova_ads", "basic", "plus", "ultra", "business", "ad_starter", "ad_growth", "ad_scale"])
const PRICE_PLAN: Record<string, string> = {
  price_1TTbBXPsIezuzlaECvxgoy59: "basic", price_1TTbElPsIezuzlaEdfyVUJw7: "basic",
  price_1TTbORPsIezuzlaEwyo0LYhF: "plus", price_1TTbQHPsIezuzlaE7gXw5TEb: "plus",
  price_1TTbVuPsIezuzlaEiJP3ukGR: "ultra", price_1TTbbDPsIezuzlaESnMNcqne: "ultra",
  price_1TTbkxPsIezuzlaEysolpSAz: "business", price_1TTbirPsIezuzlaECJ38sSiO: "business",
  price_1UkONbPsIezuzlaE3hdQJrg8: "ad_starter", price_1UkONcPsIezuzlaEf0xey30V: "ad_starter",
  price_1UkONdPsIezuzlaEfNM9Ys4M: "ad_growth", price_1UkONdPsIezuzlaEKsJl4eRm: "ad_growth",
  price_1UkONfPsIezuzlaE2FC7zSHK: "ad_scale", price_1UkONgPsIezuzlaE4k3fKdhB: "ad_scale",
}

async function clerkUsers() {
  const key = process.env.CLERK_SECRET_KEY
  if (!key) throw new Error("CLERK_SECRET_KEY missing")
  const out: { id: string; email: string; created: number }[] = []
  for (let offset = 0; offset < 50000; offset += 500) {
    const res = await fetch(`https://api.clerk.com/v1/users?limit=500&offset=${offset}&order_by=-created_at`, {
      headers: { Authorization: `Bearer ${key}`, "User-Agent": "nova-app/1.0" },
      cache: "no-store",
    })
    if (!res.ok) throw new Error(`Clerk HTTP ${res.status}`)
    const page = (await res.json()) as any[]
    for (const u of page) {
      const list = u.email_addresses || []
      const primary = list.find((e: any) => e.id === u.primary_email_address_id) || list[0]
      out.push({ id: String(u.id), email: String(primary?.email_address || ""), created: Number(u.created_at || 0) })
    }
    if (page.length < 500) break
  }
  return out
}

export async function syncClerkUsers() {
  const users = await clerkUsers()
  const rows = d1Rows(await queryD1(`SELECT id, clerk_id, email FROM users`))
  const byClerk = new Map(rows.map((r) => [String(r.clerk_id || r.id), r]))
  const emails = new Map(rows.map((r) => [String(r.email || "").toLowerCase(), String(r.clerk_id || r.id)]))
  const liveIds = new Set(users.map((u) => u.id))
  let created = 0, emailFixed = 0
  const conflicts: string[] = []
  for (const u of users) {
    const email = u.email || `${u.id}@pending.novvideos.online`
    const row = byClerk.get(u.id)
    if (row) {
      const current = String(row.email || "")
      if (u.email && (current === "" || current.endsWith("@pending.novvideos.online")) && !emails.has(u.email.toLowerCase())) {
        await queryD1(`UPDATE users SET email = ? WHERE clerk_id = ?`, [u.email, u.id])
        emails.set(u.email.toLowerCase(), u.id)
        emailFixed++
      }
      continue
    }
    const owner = emails.get(email.toLowerCase())
    if (owner && owner !== u.id) {
      if (!liveIds.has(owner)) {
        // The e-mail's row belongs to a login account that was deleted and re-created:
        // move the row to the live account (only when the old id owns no projects).
        await queryD1(
          `UPDATE users SET id = ?, clerk_id = ? WHERE clerk_id = ? AND NOT EXISTS (SELECT 1 FROM projects WHERE user_id = ?)`,
          [u.id, u.id, owner, owner]
        )
        const moved = d1Rows(await queryD1(`SELECT 1 FROM users WHERE clerk_id = ?`, [u.id]))[0]
        if (moved) {
          emails.set(email.toLowerCase(), u.id)
          created++
          continue
        }
      }
      conflicts.push(`${email} já pertence a ${owner}`)
      continue
    }
    const createdAt = new Date(u.created || Date.now()).toISOString().replace("T", " ").slice(0, 19)
    await queryD1(
      `INSERT OR IGNORE INTO users (id, email, clerk_id, plan, credits, image_gens_used, created_at)
       VALUES (?, ?, ?, 'trial', 10, 0, ?)`,
      [u.id, email, u.id, createdAt]
    )
    emails.set(email.toLowerCase(), u.id)
    created++
  }
  return { clerkUsers: users.length, created, emailFixed, conflicts }
}

function planOf(sub: any): string {
  const item = sub.items?.data?.[0] || {}
  const metaPlan = String(sub.metadata?.plan || "").toLowerCase()
  if (PAID_PLANS.has(metaPlan)) return metaPlan
  const byPrice = PRICE_PLAN[String(item.price?.id || "")]
  if (byPrice) return byPrice
  const lk = String(item.price?.lookup_key || "").toLowerCase()
  for (const p of ["ad_scale", "ad_growth", "ad_starter", "business", "ultra", "plus", "basic"]) if (lk.includes(p)) return p
  return "basic"
}

async function findUser(sub: any) {
  const customerId = typeof sub.customer === "string" ? sub.customer : String(sub.customer?.id || "")
  const email = typeof sub.customer === "object" ? String(sub.customer?.email || "") : ""
  const tries: [string, unknown[]][] = [
    [`SELECT * FROM users WHERE stripe_subscription_id = ? LIMIT 1`, [sub.id]],
    [`SELECT * FROM users WHERE clerk_id = ? LIMIT 1`, [String(sub.metadata?.userId || "")]],
    [`SELECT * FROM users WHERE stripe_customer_id = ? LIMIT 1`, [customerId]],
    [`SELECT * FROM users WHERE lower(email) = lower(?) LIMIT 1`, [email]],
  ]
  for (const [sql, params] of tries) {
    if (!params[0]) continue
    const row = d1Rows(await queryD1(sql, params))[0]
    if (row) return { row, customerId }
  }
  return { row: null, customerId }
}

export async function reconcileStripeSubscriptions() {
  const stripe = getStripe()
  const subs = (await stripe.subscriptions.list({ status: "all", limit: 100, expand: ["data.customer","data.latest_invoice"] }).autoPagingToArray({ limit: 5000 })) as any[]
  const fixed: string[] = []
  const unmatched: string[] = []
  const seen = new Set<string>()
  // Newest first, so a customer with an old canceled and a new active subscription keeps the active one.
  subs.sort((a, b) => Number(b.created) - Number(a.created))
  for (const sub of subs) {
    const status = String(sub.status)
    if (!["active", "trialing", "past_due", "unpaid", "canceled"].includes(status)) continue
    // Only NOVA subscriptions (this Stripe account also serves other brands).
    const priceId = String(sub.items?.data?.[0]?.price?.id || "")
    const isNova = Boolean(PRICE_PLAN[priceId]) || PAID_PLANS.has(String(sub.metadata?.plan || "").toLowerCase()) || String(sub.metadata?.userId || "").startsWith("user_")
    if (!isNova) continue
    const { row, customerId } = await findUser(sub)
    const label = typeof sub.customer === "object" ? String(sub.customer?.email || customerId) : customerId
    if (!row) {
      if (status !== "canceled") unmatched.push(`${label} (${sub.id})`)
      continue
    }
    const userId = String(row.clerk_id || row.id)
    if (seen.has(userId)) continue
    seen.add(userId)
    const plan = planOf(sub)
    const item = sub.items?.data?.[0] || {}
    const interval = item.price?.recurring?.interval === "year" ? "annual" : "monthly"

    if (status === "active" || status === "trialing") {
      if (plan === "nova_ads" && !paidOffer(sub)) continue
      const wrong = String(row.plan) !== plan || String(row.stripe_subscription_id || "") !== sub.id || String(row.subscription_status || "") !== "active"
      if (wrong) {
        await activatePlanSubscription({ userId, plan, stripeCustomerId: customerId, stripeSubscriptionId: sub.id, billingInterval: interval })
        const start = Number(item.current_period_start || sub.current_period_start || 0)
        const end = Number(item.current_period_end || sub.current_period_end || 0)
        if (start && end) {
          await activatePaidVideoCycle({
            userId, stripeSubscriptionId: sub.id,
            stripeInvoiceId: typeof sub.latest_invoice === "string" ? sub.latest_invoice : String(sub.latest_invoice?.id || ""),
            billingInterval: interval, periodStart: start, periodEnd: end,
          })
        }
        fixed.push(`${label}: plano ${row.plan} → ${plan} (ativa)`)
      }
    } else if (status === "past_due" || status === "unpaid") {
      if (String(row.subscription_status || "") !== status || String(row.stripe_subscription_id || "") !== sub.id || !PAID_PLANS.has(String(row.plan))) {
        await queryD1(
          `UPDATE users SET plan = CASE WHEN plan IN ('trial','free') THEN ? ELSE plan END, stripe_customer_id = ?, stripe_subscription_id = ?,
             billing_interval = ?, subscription_status = ? WHERE clerk_id = ? OR id = ?`,
          [plan, customerId, sub.id, interval, status, userId, userId]
        )
        await deactivatePaidVideoCycle({ userId })
        fixed.push(`${label}: pagamento atrasado registrado`)
      }
    } else if (status === "canceled") {
      if (String(row.stripe_subscription_id || "") === sub.id && PAID_PLANS.has(String(row.plan)) && String(row.subscription_status || "") !== "canceled") {
        await queryD1(
          `UPDATE users SET plan = 'trial', credits = 10, image_gens_used = 0, subscription_status = 'canceled' WHERE clerk_id = ? OR id = ?`,
          [userId, userId]
        )
        await deactivatePaidVideoCycle({ userId })
        fixed.push(`${label}: assinatura cancelada → plano grátis`)
      }
    }
    if (status !== "canceled" && sub.metadata?.userId !== userId) {
      // Make future renewal webhooks self-identifying.
      await stripe.subscriptions.update(sub.id, { metadata: { ...(sub.metadata || {}), userId, plan, billing: interval } })
    }
  }
  return { subscriptions: subs.length, fixed, unmatched }
}
