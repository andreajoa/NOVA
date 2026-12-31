import { hub, base, guides } from "@/lib/ads/guides";
import type { MetadataRoute } from "next";
import { SEO_ARTICLES } from "@/lib/ad-engine/seo-content";

export default function sitemap(): MetadataRoute.Sitemap {

  const staticPages = [
    { url: base, priority: 1.0, changeFrequency: "weekly" as const },
    { url: `${base}/pricing`, priority: 0.9, changeFrequency: "weekly" as const },
    { url: `${base}/explore`, priority: 0.65, changeFrequency: "weekly" as const },
    { url: `${base}/contact`, priority: 0.5, changeFrequency: "monthly" as const },
    { url: `${base}/terms`, priority: 0.3, changeFrequency: "yearly" as const },
    { url: `${base}/privacy`, priority: 0.3, changeFrequency: "yearly" as const },
  ];

  const seoPages = SEO_ARTICLES.map((a) => ({
    url: `${base}/${a.section}/${a.slug}`,
    priority: a.section === "solutions" ? 0.9 : 0.85,
    changeFrequency: "monthly" as const,
  }));

  const aiPages = [
    { url: `${base}/ai/kling-video-generator`, priority: 0.7, changeFrequency: "monthly" as const },
    { url: `${base}/ai/veo-video-generator`, priority: 0.7, changeFrequency: "monthly" as const },
    { url: `${base}/ai/seedance-video-generator`, priority: 0.7, changeFrequency: "monthly" as const },
    { url: `${base}/ai/wan-video-generator`, priority: 0.7, changeFrequency: "monthly" as const },
    { url: `${base}/ai/pixverse-video-generator`, priority: 0.7, changeFrequency: "monthly" as const },
    { url: `${base}/ai/hunyuan-video-generator`, priority: 0.7, changeFrequency: "monthly" as const },
    { url: `${base}/ai/text-to-video`, priority: 0.75, changeFrequency: "weekly" as const },
    { url: `${base}/ai/image-to-video`, priority: 0.75, changeFrequency: "weekly" as const },
  ];

  const markets = [hub, ...guides.map(g => hub + "/" + g.slug)];
  return [...staticPages, ...seoPages, ...aiPages, ...markets.map(path => ({ url: base + path }))];
}
