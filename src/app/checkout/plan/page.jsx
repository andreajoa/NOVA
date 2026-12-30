"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
  EmbeddedCheckout,
  EmbeddedCheckoutProvider,
} from "@stripe/react-stripe-js";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { trackBeginCheckout } from "@/lib/analytics";

import { intro } from "@/lib/ads/offer";

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
);

function CheckoutForm() {
  const params = useSearchParams();
  const plan = params.get("plan") || "ad_growth";
  const billing = params.get("billing") || "monthly";

  const [error, setError] = useState(false);
  const tracked = useRef("");
  const offer = intro(billing);
  const value = plan === "nova_ads" && offer ? offer.cents / 100 : undefined;
  useEffect(() => {
    const key = plan + "/" + billing;
    if (value === undefined || tracked.current === key) return;
    tracked.current = key;
    trackBeginCheckout({ value, plan, billing });
  }, [value, plan, billing]);

  const fetchClientSecret = useCallback(async () => {
    try {
      const res = await fetch("/api/checkout/plans/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, billing }),
      });
      const data = await res.json();
      if (!res.ok || !data.clientSecret)
        throw new Error("Checkout unavailable");
      return data.clientSecret;
    } catch (err) {
      setError(true);
      throw err;
    }
  }, [plan, billing, setError]);

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center p-6">
      <div className="w-full max-w-xl">
        <a
          href="/pricing"
          className="mb-6 block text-xs font-black uppercase tracking-widest text-white/45 hover:text-[#D7FF00]"
        >
          ← Back to plans
        </a>
        {value !== undefined && <p className="mb-5">US$ {value.toFixed(2)} today for {offer.weeks} weeks. Then US$ 79.95 per month until canceled. Pay Meta separately for ad spend.</p>}
        {error || value === undefined ? (
          <div role="alert">
            <p>
              Could not open checkout. Check your selected plan or try again.
            </p>
            <button
              className="mt-4 text-[#d7ff00]"
              onClick={() => window.location.reload()}
            >
              Try again
            </button>
          </div>
        ) : (
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-white p-2">
            <EmbeddedCheckoutProvider
              stripe={stripePromise}
              options={{ fetchClientSecret }}
            >
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          </div>
        )}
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
