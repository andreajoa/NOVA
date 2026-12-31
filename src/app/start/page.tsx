import { auth } from "@clerk/nextjs/server";
import StartFunnel from "@/components/StartFunnel";
import AccountControls from "@/components/AccountControls";
import { access } from "@/lib/ads/access";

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
  let accountSlot = null;
  try {
    const { userId, sessionClaims } = await auth();
    if (userId) {
      const tier = await access(userId, sessionClaims).catch(() => "none");
      accountSlot = <AccountControls hasAccess={tier !== "none"} pt={pt} />;
    }
  } catch {
    // Public fallback when auth context is absent.
  }
  return <StartFunnel pt={pt} live={live} initialUrl={initialUrl} accountSlot={accountSlot} />;
}
