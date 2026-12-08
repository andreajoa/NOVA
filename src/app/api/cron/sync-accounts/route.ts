// Hourly: Clerk accounts → users table, Stripe subscriptions → paid plans. Bearer CRON_SECRET.
import { NextResponse } from "next/server"
import { safeEqual } from "@/lib/ad-engine/crypto"
import { reconcileStripeSubscriptions, syncClerkUsers } from "@/lib/accountSync"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 120

function authorized(req: Request) {
  const secret = (process.env.CRON_SECRET || "").trim()
  const m = (req.headers.get("authorization") || "").trim().match(/^Bearer\s+(.+)$/i)
  return Boolean(secret && m?.[1] && safeEqual(m[1].trim(), secret))
}

export async function GET(req: Request) {
  return POST(req)
}

export async function POST(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const out: Record<string, unknown> = {}
  try {
    out.clerk = await syncClerkUsers()
  } catch (err) {
    out.clerkError = err instanceof Error ? err.message : String(err)
  }
  try {
    out.stripe = await reconcileStripeSubscriptions()
  } catch (err) {
    out.stripeError = err instanceof Error ? err.message : String(err)
  }
  console.log("[cron/sync-accounts]", JSON.stringify(out))
  const failed = Boolean(out.clerkError || out.stripeError)
  return NextResponse.json(out, { status: failed ? 500 : 200 })
}
