import StartFunnel from "@/components/StartFunnel";

export const metadata = {
  title: "Build your Meta Ads plan",
  description:
    "Answer 4 quick questions and get a tailored NOVA Ads launch blueprint with budget guardrails.",
};

export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; url?: string }>;
}) {
  const params = await searchParams;
  const pt = params.lang === "pt";
  const live = process.env.NOVA_ADS_CHECKOUT === "enabled";
  const initialUrl = typeof params.url === "string" ? params.url.slice(0, 500) : "";
  return <StartFunnel pt={pt} live={live} initialUrl={initialUrl} />;
}
