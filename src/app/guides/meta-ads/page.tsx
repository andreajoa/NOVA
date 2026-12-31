import Link from "next/link";
import { hub, guides } from "@/lib/ads/guides";

export const metadata = {
  title: "Meta ads guides for ecommerce and small businesses",
  description: "Work through Facebook budgets, Shopify attribution, delivery costs, break-even ROAS and Instagram bookings with examples in five currencies.",
  alternates: { canonical: hub },
};

export default function GuideIndex() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-16">
      <Link href="/" className="text-[#d6fa56]">NOVA Ads</Link>
      <h1 className="font-display mt-6 text-5xl font-semibold tracking-tight">Meta ads guides by country</h1>
      <p className="my-6 max-w-xl text-lg text-zinc-300">Choose a question to work through the numbers for a Facebook or Instagram campaign. Each example uses a local currency and hypothetical sales figures.</p>
      {guides.map(g => (
        <a className="grid gap-2 border-t border-white/15 py-7 sm:grid-cols-[12rem_1fr] hover:underline" key={g.slug} href={hub + "/" + g.slug}>
          <span className="text-[#d6fa56]">{g.country}</span>
          <span className="text-xl">{g.question}</span>
        </a>
      ))}
      <a className="mt-6 inline-block underline" href="/pricing">NOVA Ads plans in USD</a>
    </main>
  );
}
