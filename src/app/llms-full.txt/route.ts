import { base, guides, hub } from "@/lib/ads/guides";

export function GET() {
  return new Response([
    "# NOVA Ads",
    "Source: " + base + "/",
    "NOVA Ads supports Facebook and Instagram campaign planning, budget controls and reporting. Campaign creation requires a connected, authorised Meta account. New campaigns start paused.",
    "Meta attribution and matched Shopify orders are separate measures. Shopify order imports require permission and use nova_id on a first or last visit. Reports keep currencies separate.",
    "For subscription availability, introductory periods and renewal terms in USD see " + base + "/pricing",
    ...guides.flatMap(g => [
      "## " + g.country + " — " + g.question,
      "Source: " + base + hub + "/" + g.slug,
      "Illustrative example. " + g.answer,
      ...g.sections.map(([heading, body], i) =>
        "### " + heading + "\n" + body + "\nSource: " + base + hub + "/" + g.slug + "#example-" + (i + 1)),
    ]),
  ].join("\n\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
