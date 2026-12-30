import { NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { activatePlanSubscription, addApiCredits, d1Rows, PLAN_CONFIG, queryD1 } from "@/lib/db";
import { activatePaidVideoCycle, deactivatePaidVideoCycle } from "@/lib/freeGenerationQuota";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { paidOffer } from "@/lib/ads/offer";
const VALID_PLANS = new Set([
  "nova_ads",
  "basic",
  "plus",
  "ultra",
  "business",
  "ad_starter",
  "ad_growth",
  "ad_scale",
]);

function buildPriceToPlanMap() {
  const map = {
    // Legacy Creator Studio prices
    "price_1TTbBXPsIezuzlaECvxgoy59": "basic",
    "price_1TTbElPsIezuzlaEdfyVUJw7": "basic",
    "price_1TTbORPsIezuzlaEwyo0LYhF": "plus",
    "price_1TTbQHPsIezuzlaE7gXw5TEb": "plus",
    "price_1TTbVuPsIezuzlaEiJP3ukGR": "ultra",
    "price_1TTbbDPsIezuzlaESnMNcqne": "ultra",
    "price_1TTbkxPsIezuzlaEysolpSAz": "business",
    "price_1TTbirPsIezuzlaECJ38sSiO": "business",
    // NOVA 2.0 Motion Ad Engine live prices ($99 / $249 / $499)
    "price_1UkONbPsIezuzlaE3hdQJrg8": "ad_starter",
    "price_1UkONcPsIezuzlaEf0xey30V": "ad_starter",
    "price_1UkONdPsIezuzlaEfNM9Ys4M": "ad_growth",
    "price_1UkONdPsIezuzlaEKsJl4eRm": "ad_growth",
    "price_1UkONfPsIezuzlaE2FC7zSHK": "ad_scale",
    "price_1UkONgPsIezuzlaE4k3fKdhB": "ad_scale",
  };
  const envBindings = [
    ["STRIPE_PRICE_AD_STARTER_MONTHLY", "ad_starter"],
    ["STRIPE_PRICE_AD_STARTER_ANNUAL", "ad_starter"],
    ["STRIPE_PRICE_AD_GROWTH_MONTHLY", "ad_growth"],
    ["STRIPE_PRICE_AD_GROWTH_ANNUAL", "ad_growth"],
    ["STRIPE_PRICE_AD_SCALE_MONTHLY", "ad_scale"],
    ["STRIPE_PRICE_AD_SCALE_ANNUAL", "ad_scale"],
  ];
  for (const [envKey, planName] of envBindings) {
    const val = String(process.env[envKey] || "").trim();
    if (val) map[val] = planName;
  }
  return map;
}

function resolvePlanFromPrice(priceId, lookupKey = "", metadataPlan = "") {
  const map = buildPriceToPlanMap();
  if (priceId && map[priceId]) return map[priceId];
  const lk = String(lookupKey || "").toLowerCase();
  if (lk.includes("ad_scale")) return "ad_scale";
  if (lk.includes("ad_growth")) return "ad_growth";
  if (lk.includes("ad_starter")) return "ad_starter";
  const mp = String(metadataPlan || "").toLowerCase().trim();
  if (VALID_PLANS.has(mp)) return mp;
  return "basic";
}

function invoiceSubscriptionId(invoice) {
  return String(
    invoice?.subscription ||
    invoice?.parent?.subscription_details?.subscription ||
    ""
  );
}

function subscriptionDetails(subscription, fallbackBilling = "monthly") {
  const item = subscription?.items?.data?.[0] || {};
  const priceId = String(item?.price?.id || "");
  const lookupKey = String(item?.price?.lookup_key || "");
  const interval = String(item?.price?.recurring?.interval || fallbackBilling || "month").toLowerCase();
  const billingInterval = interval === "year" || interval === "annual" ? "annual" : "monthly";
  const periodStart = Number(item.current_period_start || subscription?.current_period_start || 0);
  const periodEnd = Number(item.current_period_end || subscription?.current_period_end || 0);
  const plan = resolvePlanFromPrice(priceId, lookupKey, subscription?.metadata?.plan || "");
  return { item, priceId, plan, billingInterval, periodStart, periodEnd };
}

async function findUserByStripe({ customerId = "", subscriptionId = "", userId = "", email = "" }) {
  const direct = await findUserByStripeIds({ customerId, subscriptionId });
  if (direct) return direct;
  // Fallbacks: subscriptions created before ids were stored (or whose activation failed)
  // are still found by the Clerk id saved in the subscription metadata, then by e-mail.
  if (userId) {
    const byUser = d1Rows(await queryD1(
      `SELECT id, clerk_id, plan, stripe_customer_id, stripe_subscription_id, billing_interval
       FROM users WHERE clerk_id = ? OR id = ? LIMIT 1`,
      [userId, userId]
    ))[0];
    if (byUser) return byUser;
  }
  if (email) {
    const byEmail = d1Rows(await queryD1(
      `SELECT id, clerk_id, plan, stripe_customer_id, stripe_subscription_id, billing_interval
       FROM users WHERE lower(email) = lower(?) LIMIT 1`,
      [email]
    ))[0];
    if (byEmail) return byEmail;
  }
  return null;
}

async function findUserByStripeIds({ customerId = "", subscriptionId = "" }) {
  if (subscriptionId) {
    const bySubscription = await queryD1(
      `SELECT id, clerk_id, plan, stripe_customer_id, stripe_subscription_id, billing_interval
       FROM users WHERE stripe_subscription_id = ? LIMIT 1`,
      [subscriptionId]
    );
    const row = d1Rows(bySubscription)[0];
    if (row) return row;
  }

  if (customerId) {
    const byCustomer = await queryD1(
      `SELECT id, clerk_id, plan, stripe_customer_id, stripe_subscription_id, billing_interval
       FROM users WHERE stripe_customer_id = ? LIMIT 1`,
      [customerId]
    );
    return d1Rows(byCustomer)[0] || null;
  }

  return null;
}

async function activateCycleForSubscription({ userId, subscription, invoiceId = "", fallbackBilling = "monthly" }) {
  const details = subscriptionDetails(subscription, fallbackBilling);
  if ((subscription?.status !== "active" && !paidOffer(subscription)) || !details.periodStart || !details.periodEnd) return false;

  await activatePaidVideoCycle({
    userId,
    stripeSubscriptionId: String(subscription.id),
    stripeInvoiceId: invoiceId,
    billingInterval: details.billingInterval,
    periodStart: details.periodStart,
    periodEnd: details.periodEnd,
  });
  return true;
}

export async function POST(request) {
  const stripe = getStripe();
  const signature = request.headers.get("stripe-signature");
  const rawBody = await request.text();

  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Missing STRIPE_WEBHOOK_SECRET" }, { status: 500 });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (error) {
    return NextResponse.json({ error: `Invalid Stripe signature: ${error.message}` }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const metadata = session.metadata || {};
    const userId = metadata.userId || session.client_reference_id;

    if (metadata.type === "api_credits") {
      const credits = Number(metadata.credits || 0);
      const pack = metadata.pack || "unknown";
      if (userId && credits > 0 && session.payment_status === "paid") {
        await addApiCredits({ userId, amount: credits, pack, stripeSessionId: session.id });
      }
      return NextResponse.json({ received: true, type: "api_credits" });
    }

    if (userId && session.customer && session.subscription && session.payment_status === "paid") {
      try {
        const subscription = await stripe.subscriptions.retrieve(String(session.subscription), { expand: ["latest_invoice"] });
        if (metadata.plan === "nova_ads" && !paidOffer(subscription)) return NextResponse.json({ received: true });
        const details = subscriptionDetails(subscription, metadata.billing || "monthly");
        const requestedPlan = String(metadata.plan || "").toLowerCase().trim();
        const plan = VALID_PLANS.has(requestedPlan) ? requestedPlan : details.plan;
        const billing = metadata.billing || details.billingInterval;

        await activatePlanSubscription({
          userId,
          plan,
          stripeCustomerId: String(session.customer),
          stripeSubscriptionId: String(session.subscription),
          billingInterval: billing,
        });

        await activateCycleForSubscription({
          userId,
          subscription,
          invoiceId: typeof subscription.latest_invoice === "string"
            ? subscription.latest_invoice
            : String(subscription.latest_invoice?.id || ""),
          fallbackBilling: billing,
        });

        console.log(`[stripe webhook] initial paid subscription plan=${plan} billing=${billing} userId=${userId}`);
      } catch (err) {
        console.error("[stripe webhook] checkout activation error:", err);
        return NextResponse.json({ error: "Activation failed" }, { status: 500 });
      }
    }
  }

  if (event.type === "invoice.payment_succeeded") {
    const invoice = event.data.object;
    const subscriptionId = invoiceSubscriptionId(invoice);
    const customerId = String(invoice.customer || "");

    if (subscriptionId && customerId) {
      try {
        const subscription = await stripe.subscriptions.retrieve(subscriptionId, { expand: ["latest_invoice"] });
        if (subscription.metadata?.plan === "nova_ads" && (!paidOffer(subscription) || invoice.id !== subscription.latest_invoice.id)) return NextResponse.json({ received: true });
        const details = subscriptionDetails(subscription);
        const user = await findUserByStripe({
          customerId,
          subscriptionId,
          userId: String(subscription?.metadata?.userId || ""),
          email: String(invoice.customer_email || ""),
        });

        if (user) {
          const userId = String(user.clerk_id || user.id);
          const credits = PLAN_CONFIG[details.plan]?.credits ?? 70;

          await activatePlanSubscription({
            userId,
            plan: details.plan,
            stripeCustomerId: customerId,
            stripeSubscriptionId: subscriptionId,
            billingInterval: details.billingInterval,
          });

          await queryD1(
            `UPDATE users SET credits = ?, image_gens_used = 0, subscription_status = 'active'
             WHERE id = ? OR clerk_id = ?`,
            [credits, userId, userId]
          );

          await activateCycleForSubscription({
            userId,
            subscription,
            invoiceId: String(invoice.id || ""),
            fallbackBilling: details.billingInterval,
          });

          console.log(`[stripe webhook] renewal paid plan=${details.plan} userId=${userId}`);
        }
      } catch (err) {
        return NextResponse.json({ error: "Renewal failed" }, { status: 500 });
      }
    }
  }

  if (event.type === "customer.subscription.updated") {
    const subscription = event.data.object;
    const subscriptionId = String(subscription.id || "");
    const customerId = String(subscription.customer || "");
    const status = String(subscription.status || "");
    try {
      const user = await findUserByStripe({ customerId, subscriptionId, userId: String(subscription?.metadata?.userId || "") });
      if (user) {
        const userId = String(user.clerk_id || user.id);
        const details = subscriptionDetails(subscription);
        if (status === "active" || status === "trialing") {
          if (details.plan === "nova_ads") return NextResponse.json({ received: true });
          await activatePlanSubscription({
            userId,
            plan: details.plan,
            stripeCustomerId: customerId,
            stripeSubscriptionId: subscriptionId,
            billingInterval: details.billingInterval,
          });
        } else if (status === "past_due" || status === "unpaid") {
          await queryD1(
            `UPDATE users SET subscription_status = ? WHERE id = ? OR clerk_id = ?`,
            [status, userId, userId]
          );
        }
      }
    } catch (err) {
      console.error("[stripe webhook] subscription.updated error:", err);
    }
  }

  if (event.type === "invoice.payment_failed") {
    const invoice = event.data.object;
    const subscriptionId = invoiceSubscriptionId(invoice);
    const customerId = String(invoice.customer || "");
    const user = await findUserByStripe({
      customerId,
      subscriptionId,
      userId: String(invoice?.parent?.subscription_details?.metadata?.userId || ""),
      email: String(invoice.customer_email || ""),
    });
    if (user) {
      const userId = String(user.clerk_id || user.id);
      await queryD1(
        `UPDATE users SET subscription_status = 'past_due' WHERE id = ? OR clerk_id = ?`,
        [userId, userId]
      );
      await deactivatePaidVideoCycle({ userId });
      console.log(`[stripe webhook] renewal payment failed userId=${userId}; paid video quota locked`);
    }
  }

  if (event.type === "customer.subscription.deleted") {
    const subscription = event.data.object;
    const subscriptionId = String(subscription.id || "");
    const customerId = String(subscription.customer || "");
    const user = await findUserByStripe({ customerId, subscriptionId, userId: String(subscription?.metadata?.userId || "") });
    if (user) {
      const userId = String(user.clerk_id || user.id);
      await queryD1(
        `UPDATE users
         SET plan = 'trial', credits = 10, image_gens_used = 0, subscription_status = 'canceled'
         WHERE id = ? OR clerk_id = ?`,
        [userId, userId]
      );
      await deactivatePaidVideoCycle({ userId });
      console.log(`[stripe webhook] subscription canceled userId=${userId}; returned to free plan`);
    }
  }

  return NextResponse.json({ received: true });
}
