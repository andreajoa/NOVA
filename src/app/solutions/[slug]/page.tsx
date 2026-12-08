import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SeoArticleView from "@/components/ad-engine/SeoArticleView";
import { getSeoArticle, getSeoArticlesBySection } from "@/lib/ad-engine/seo-content";

export function generateStaticParams() {
  return getSeoArticlesBySection("solutions").map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getSeoArticle("solutions", slug);
  if (!article) return { title: "Solution Not Found" };
  return {
    title: article.title,
    description: article.description,
    alternates: { canonical: `https://www.novvideos.online/solutions/${article.slug}` },
  };
}

export default async function SolutionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getSeoArticle("solutions", slug);
  if (!article) notFound();
  return <SeoArticleView article={article} />;
}
