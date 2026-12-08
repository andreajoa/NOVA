"use client";

import { useCallback, useEffect } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { trackBeginCheckout } from "@/lib/analytics";

const PLAN_PRICES = {
  ad_starter: 99,
  ad_growth: 249,
  ad_scale: 499,
  basic: 7,
  starter: 5,
  plus: 34,
  ultra: 119,
  business: 299,
};

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);

function CheckoutForm() {
  const params = useSearchParams();
  const plan = params.get("plan") || "ad_growth";
  const billing = params.get("billing") || "monthly";

  useEffect(() => {
    const value = PLAN_PRICES[plan] ?? 0;
    trackBeginCheckout({ value, plan: `Nova ${plan} (${billing})` });
  }, [plan, billing]);

  const fetchClientSecret = useCallback(async () => {
    const res = await fetch("/api/checkout/plans/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan, billing }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to create session");
    return data.clientSecret;
  }, [plan, billing]);

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center p-6">
      <div className="w-full max-w-xl">
        <a
          href="/pricing"
          className="mb-6 block text-xs font-black uppercase tracking-widest text-white/45 hover:text-[#D7FF00]"
        >
          ← Back to Pricing
        </a>
        <div className="overflow-hidden rounded-3xl border border-white/10 bg-white p-2">
          <EmbeddedCheckoutProvider stripe={stripePromise} options={{ fetchClientSecret }}>
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      </div>
    </div>
  );
}

export default function PlanCheckoutPage() {
  return (
    <Suspense>
      <CheckoutForm />
    </Suspense>
  );
}
