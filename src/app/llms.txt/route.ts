import { base, guides, hub } from "@/lib/ads/guides";

export function GET() {
  return new Response([
    "# NOVA Ads",
    "> NOVA Ads helps businesses manage Facebook and Instagram campaigns, review budgets and compare Meta attribution with matched Shopify orders.",
    "",
    "## Product",
    "- [NOVA Ads](" + base + "/)",
    "- [Subscription terms and current availability in USD](" + base + "/pricing)",
    "- [Detailed product and country reference](" + base + "/llms-full.txt)",
    "",
    "## Meta ads guides",
    ...guides.map(g => "- [" + g.title + "](" + base + hub + "/" + g.slug + ")"),
  ].join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
