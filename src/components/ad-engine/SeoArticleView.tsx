import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { getSeoArticlesBySection, type SeoArticle } from "@/lib/ad-engine/seo-content";

const SECTION_LABEL: Record<SeoArticle["section"], string> = {
  solutions: "Solutions",
  vs: "Comparisons",
  guides: "Guides & Playbooks",
};

export default function SeoArticleView({ article }: { article: SeoArticle }) {
  const baseUrl = "https://www.novvideos.online";
  const canonical = `${baseUrl}/${article.section}/${article.slug}`;
  const siblings = getSeoArticlesBySection(article.section).filter(
    (item) => item.slug !== article.slug,
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: article.title,
        description: article.description,
        mainEntityOfPage: canonical,
        author: { "@type": "Organization", name: "NOVA" },
        publisher: { "@type": "Organization", name: "NOVA", url: baseUrl },
      },
      {
        "@type": "FAQPage",
        mainEntity: article.faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
      {
        "@type": "WebPage",
        name: article.title,
        url: canonical,
        speakable: { "@type": "SpeakableSpecification", cssSelector: ["h1", ".answer"] },
      },
    ],
  };

  return (
    <main className="min-h-screen bg-[#050505] px-5 pb-24 pt-12 text-[#F5F5F0] md:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <article className="mx-auto max-w-[980px]">
        <nav aria-label="Breadcrumb" className="font-mono text-[11px] text-[#F5F5F0]/45">
          <Link href="/" className="no-underline hover:text-[#D7FF00]">
            NOVA
          </Link>{" "}
          / <span>{SECTION_LABEL[article.section]}</span>
        </nav>

        <div className="mt-5 inline-block rounded-full border border-[#D7FF00]/35 bg-[#D7FF00]/10 px-3.5 py-1 font-mono text-[10px] font-black uppercase tracking-[0.18em] text-[#D7FF00]">
          {article.eyebrow}
        </div>

        <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.0] tracking-[-0.03em] sm:text-5xl">
          {article.title}
        </h1>

        <p className="mt-4 text-base text-[#F5F5F0]/65">{article.description}</p>

        {/* Direct citable answer block for GEO / AI search engines */}
        <section className="mt-8 rounded-3xl border border-[#D7FF00]/35 bg-[#0D100B] p-6">
          <div className="font-mono text-[10px] font-black uppercase tracking-[0.18em] text-[#D7FF00]">
            SHORT ANSWER
          </div>
          <p className="answer mt-2 text-base font-medium leading-relaxed text-[#F5F5F0]">
            {article.directAnswer}
          </p>
        </section>

        {/* Highlights */}
        <section className="mt-8 grid gap-3 sm:grid-cols-2">
          {article.highlights.map((h) => (
            <div
              key={h}
              className="flex items-start gap-2.5 rounded-2xl border border-white/10 bg-[#0A0B0A] p-4 text-sm text-[#F5F5F0]/85"
            >
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#D7FF00]" />
              <span>{h}</span>
            </div>
          ))}
        </section>

        {/* Semantic Comparison Table */}
        <section className="mt-10 overflow-x-auto rounded-3xl border border-white/10 bg-[#0A0B0A]">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.02] font-mono text-[11px] uppercase tracking-[0.16em]">
                <th className="px-5 py-4 text-[#F5F5F0]/55">Criterion</th>
                <th className="px-5 py-4 text-[#D7FF00]">NOVA HyperFrames</th>
                <th className="px-5 py-4 text-[#F5F5F0]/55">{article.alternativeLabel}</th>
              </tr>
            </thead>
            <tbody>
              {article.comparisonRows.map((row) => (
                <tr key={row.criterion} className="border-b border-white/8 last:border-b-0">
                  <td className="px-5 py-3.5 font-semibold text-[#F5F5F0]">{row.criterion}</td>
                  <td className="px-5 py-3.5 font-semibold text-[#D7FF00]">{row.nova}</td>
                  <td className="px-5 py-3.5 text-[#F5F5F0]/60">{row.alternative}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Deep-dive sections */}
        <div className="mt-12 space-y-8">
          {article.sections.map((sec) => (
            <section key={sec.heading}>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#F5F5F0]">
                {sec.heading}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#F5F5F0]/70">{sec.body}</p>
            </section>
          ))}
        </div>

        {/* FAQs */}
        {article.faqs.length > 0 && (
          <section className="mt-12 rounded-3xl border border-white/10 bg-[#0A0B0A] p-6 md:p-8">
            <h2 className="font-display text-2xl font-extrabold text-[#F5F5F0]">
              Frequently Asked Questions
            </h2>
            <dl className="mt-6 space-y-5">
              {article.faqs.map((f) => (
                <div key={f.q} className="border-b border-white/8 pb-5 last:border-b-0 last:pb-0">
                  <dt className="text-sm font-bold text-[#D7FF00]">{f.q}</dt>
                  <dd className="mt-2 text-sm leading-relaxed text-[#F5F5F0]/70">{f.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* Conversion CTA */}
        <section className="mt-12 flex flex-col justify-between gap-6 rounded-3xl border border-[#D7FF00] bg-[#D7FF00] p-7 text-[#050505] sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight">
              Test NOVA on your own product URL
            </h2>
            <p className="mt-1 text-sm font-medium text-[#050505]/75">
              Free 6-pillar audit + 5 Llama 3.3 hooks + instant playable GSAP HTML export.
            </p>
          </div>
          <Link
            href="/ad-audit"
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-[#050505] px-6 text-xs font-black uppercase tracking-[0.14em] text-[#D7FF00] no-underline hover:opacity-90"
          >
            Run Free Audit <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        {/* Related Articles */}
        {siblings.length > 0 && (
          <section className="mt-12 border-t border-white/10 pt-8">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#F5F5F0]/45">
              MORE IN {SECTION_LABEL[article.section].toUpperCase()}
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {siblings.map((rel) => (
                <Link
                  key={rel.slug}
                  href={`/${rel.section}/${rel.slug}`}
                  className="rounded-2xl border border-white/10 bg-[#0A0B0A] p-4 no-underline transition hover:border-[#D7FF00]/50"
                >
                  <div className="font-mono text-[9px] font-bold text-[#D7FF00]">{rel.eyebrow}</div>
                  <div className="mt-1.5 text-sm font-bold text-[#F5F5F0]">{rel.title}</div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </main>
  );
}
