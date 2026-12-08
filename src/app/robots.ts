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
    rules: [
      { userAgent: "*", allow: "/", disallow: DISALLOW },
      { userAgent: "GPTBot", allow: "/", disallow: DISALLOW },
      { userAgent: "OAI-SearchBot", allow: "/", disallow: DISALLOW },
      { userAgent: "ChatGPT-User", allow: "/", disallow: DISALLOW },
      { userAgent: "PerplexityBot", allow: "/", disallow: DISALLOW },
      { userAgent: "ClaudeBot", allow: "/", disallow: DISALLOW },
      { userAgent: "Google-Extended", allow: "/", disallow: DISALLOW },
    ],
    sitemap: "https://www.novvideos.online/sitemap.xml",
  };
}
