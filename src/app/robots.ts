import type { MetadataRoute } from "next";

const DISALLOW = [
  "/dashboard/",
  "/api/",
  "/sign-in",
  "/sign-up",
  "/settings",
  "/checkout/",
  "/*?_rsc=",
  "/*&_rsc=",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: ["*", "Googlebot", "Google-Extended", "Bingbot", "GPTBot", "OAI-SearchBot",
        "ChatGPT-User", "PerplexityBot", "Perplexity-User", "ClaudeBot", "Claude-SearchBot", "Claude-User"],
      allow: "/",
      disallow: DISALLOW,
    }],
    sitemap: "https://www.novvideos.online/sitemap.xml",
  };
}
