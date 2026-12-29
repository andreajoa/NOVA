import { NextResponse } from "next/server";
import Stripe from "stripe";
import { auth } from "@clerk/nextjs/server";

const LEGACY_PRICE_MAP: Record<string, string> = {
  basic_monthly:    "price_1TTbBXPsIezuzlaECvxgoy59",
  basic_annual:     "price_1TTbElPsIezuzlaEdfyVUJw7",
  plus_monthly:     "price_1TTbORPsIezuzlaEwyo0LYhF",
  plus_annual:      "price_1TTbQHPsIezuzlaE7gXw5TEb",
  ultra_monthly:    "price_1TTbVuPsIezuzlaEiJP3ukGR",
  ultra_annual:     "price_1TTbbDPsIezuzlaESnMNcqne",
  business_monthly: "price_1TTbkxPsIezuzlaEysolpSAz",
  business_annual:  "price_1TTbirPsIezuzlaECJ38sSiO",
};

function resolvePriceId(key: string): { priceId: string | undefined; isAdPlan: boolean } {
  const adEnvMap: Record<string, string | undefined> = {
    ad_starter_monthly: process.env.STRIPE_PRICE_AD_STARTER_MONTHLY?.trim() || "price_1UkONbPsIezuzlaE3hdQJrg8",
    ad_starter_annual:  process.env.STRIPE_PRICE_AD_STARTER_ANNUAL?.trim() || "price_1UkONcPsIezuzlaEf0xey30V",
    ad_growth_monthly:  process.env.STRIPE_PRICE_AD_GROWTH_MONTHLY?.trim() || "price_1UkONdPsIezuzlaEfNM9Ys4M",
    ad_growth_annual:   process.env.STRIPE_PRICE_AD_GROWTH_ANNUAL?.trim() || "price_1UkONdPsIezuzlaEKsJl4eRm",
    ad_scale_monthly:   process.env.STRIPE_PRICE_AD_SCALE_MONTHLY?.trim() || "price_1UkONfPsIezuzlaE2FC7zSHK",
    ad_scale_annual:    process.env.STRIPE_PRICE_AD_SCALE_ANNUAL?.trim() || "price_1UkONgPsIezuzlaE4k3fKdhB",
  };

  if (key in adEnvMap) {
    return { priceId: adEnvMap[key] || undefined, isAdPlan: true };
  }
  return { priceId: LEGACY_PRICE_MAP[key], isAdPlan: false };
}

export async function POST(req: Request) {
  const stripeSecret = process.env.STRIPE_SECRET_KEY;
  if (!stripeSecret) {
    return NextResponse.json({ error: "Stripe is not configured." }, { status: 503 });
  }
  const stripe = new Stripe(stripeSecret);

  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await req.json()) as { plan?: string; billing?: string };
    const plan = String(body.plan || "").trim();
    const billing = String(body.billing || "").trim();
    const key = `${plan}_${billing}`;
    const { priceId, isAdPlan } = resolvePriceId(key);

    if (!priceId) {
      if (isAdPlan) {
        return NextResponse.json(
          {
            error: `Motion Ad Engine Stripe price (${key}) is not activated yet. Configure STRIPE_PRICE_${key.toUpperCase()} in NexaCloud environment variables or choose a Legacy Creator Studio plan below.`,
          },
          { status: 400 },
        );
      }
      return NextResponse.json({ error: `Invalid plan: ${key}` }, { status: 400 });
    }

    const appUrl = (
      process.env.NEXT_PUBLIC_APP_URL ||
      new URL(req.url).origin ||
      "https://www.novvideos.online"
    ).replace(/\/$/, "");
    const returnPath = isAdPlan
      ? "/dashboard/ad-engine?subscribed=true"
      : "/dashboard?subscribed=true";

    const session = await stripe.checkout.sessions.create({
      ui_mode: "embedded_page",
      line_items: [{ price: priceId, quantity: 1 }],
      mode: "subscription",
      client_reference_id: userId,
      subscription_data: { metadata: { userId, plan, billing } },
      return_url: `${appUrl}${returnPath}`,
      metadata: { userId, plan, billing },
    });

    return NextResponse.json({ clientSecret: session.client_secret });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unexpected checkout error";
    console.error("Plan checkout error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
