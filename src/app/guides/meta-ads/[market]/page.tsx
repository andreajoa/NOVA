import Link from "next/link";
import { notFound } from "next/navigation";
import { base, hub, guides } from "@/lib/ads/guides";

type Props = { params: Promise<{ market: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return guides.map(g => ({ market: g.slug }));
}

async function getGuide({ params }: Props) {
  const { market } = await params;
  return guides.find(g => g.slug === market) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const g = await getGuide(props);
  const url = base + hub + "/" + g.slug;
  return {
    title: g.title, description: g.answer,
    alternates: { canonical: url },
    openGraph: { type: "article", title: g.title, description: g.answer, url, locale: g.locale.replace("-", "_") },
  };
}

export default async function Guide(props: Props) {
  const g = await getGuide(props);
  const url = base + hub + "/" + g.slug;
  const data = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: g.question, description: g.answer, mainEntityOfPage: url,
    inLanguage: g.locale, spatialCoverage: { "@type": "Country", name: g.country },
    author: { "@type": "Organization", name: "NOVA Ads", url: base },
    articleSection: g.sections.map(([, heading]) => heading),
  };
  return (
    <main lang={g.locale} className="mx-auto w-full max-w-3xl px-6 py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
      <nav className="text-sm text-zinc-300"><a href={hub} className="underline">Meta ads guides</a> / {g.country}</nav>
      <article>
        <h1 className="font-display mt-7 text-4xl font-semibold tracking-tight md:text-5xl">{g.question}</h1>
        <p className="my-8 border-l-2 border-[#d6fa56] pl-5 text-xl leading-relaxed">{g.answer}</p>
        <p className="text-sm text-zinc-400">By NOVA Ads · Illustrative figures only. Use your own costs and sales.</p>
        {g.sections.map(([id, heading, body]) => (
          <section key={heading} id={id} className="mt-10 scroll-mt-28">
            <h2 className="font-display text-2xl font-semibold">{heading}</h2>
            <p className="mt-3 text-lg leading-relaxed text-zinc-300">{body}</p>
          </section>
        ))}
      </article>
      <aside className="mt-12 border-t border-white/20 pt-7">
        <Link className="text-[#d6fa56] underline" href="/">Explore Facebook and Instagram campaign management with NOVA Ads</Link>
        <a className="mt-4 block underline" href={hub}>All country guides</a>
      </aside>
    </main>
  );
}
