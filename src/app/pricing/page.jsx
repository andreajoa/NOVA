"use client";
import Link from "next/link";
import { useState } from "react";
import { AD_ENGINE_PLANS, LEGACY_STUDIO_PLANS } from "@/lib/ad-engine/plans";
export default function Pricing() {
  const [annual, bill] = useState(false),
    [studio, toggle] = useState(false);
  const plans = studio
    ? [
        ...LEGACY_STUDIO_PLANS,
        {
          id: "business",
          name: "Creator Business",
          monthlyUsd: 89,
          annualMonthlyUsd: 62,
          credits: "3.000 créditos/mês",
        },
      ]
    : AD_ENGINE_PLANS;
  return (
    <main className="min-h-screen bg-[#10120f] px-5 py-14">
      <div className="max-w-6xl mx-auto">
        <Link className="text-[#d6fa56]" href="/">
          ← Criar prévia gratuita
        </Link>
        <h1 className="font-display text-4xl md:text-6xl tracking-tight mt-6 mb-4">
          Quanto você quer produzir?
        </h1>
        <p className="text-zinc-300">
          Valores em dólares americanos. A verba de mídia é paga separadamente à
          plataforma de anúncios.
        </p>
        <div className="flex flex-wrap justify-between gap-4 my-10">
          {[
            [studio, toggle, "Anúncios", "Estúdio de IA"],
            [annual, bill, "Mensal", "Anual"],
          ].map(([active, set, a, b]) => (
            <div key={a} className="rounded-xl p-1 bg-white/10">
              {[a, b].map((x, i) => (
                <button
                  key={x}
                  onClick={() => set(!!i)}
                  aria-pressed={active === !!i}
                  className="px-4 py-3 cursor-pointer rounded-lg aria-pressed:bg-[#d6fa56] aria-pressed:text-black"
                >
                  {x}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div
          className={
            "grid gap-4 " + (studio ? "md:grid-cols-2" : "md:grid-cols-3")
          }
        >
          {plans.map((p) => {
            const price = annual
              ? p.annualTotalUsd || p.annualMonthlyUsd * 12
              : p.monthlyUsd;
            return (
              <article
                key={p.id}
                className="bg-[#1c1f1b] p-7 rounded-3xl border border-white/10"
              >
                <h2 className="text-xl">{p.name}</h2>
                <div className="my-5">
                  <strong className="text-4xl tracking-tight">
                    US$ {price}
                  </strong>{" "}
                  / {annual ? "ano" : "mês"}
                </div>
                <p className="text-[#d6fa56]">
                  {studio
                    ? p.credits
                    : p.rendersPerMonth + " vídeos em MP4 por mês"}
                </p>
                <p className="my-5 text-zinc-300">
                  {studio
                    ? "Crie vídeos e imagens usando créditos."
                    : "Formatos para Reels, feed e posts quadrados. " +
                      (p.id === "ad_scale"
                        ? "Várias lojas."
                        : p.id === "ad_growth"
                          ? "Até cinco lojas."
                          : "Uma loja.")}
                </p>
                <Link
                  className="block rounded-xl bg-[#d6fa56] p-4 font-bold text-center text-black hover:bg-white"
                  href={
                    "/checkout/plan?plan=" +
                    p.id +
                    "&billing=" +
                    (annual ? "annual" : "monthly")
                  }
                >
                  Escolher {p.name} →
                </Link>
              </article>
            );
          })}
        </div>
        <p className="mt-9">
          Assinatura recorrente com cobrança{" "}
          {annual ? "anual integral" : "mensal"}.{" "}
          <Link href="/terms" className="underline">
            Ver termos
          </Link>{" "}
          ·{" "}
          <Link href="/contact" className="underline">
            Falar com suporte
          </Link>
        </p>
      </div>
    </main>
  );
}
