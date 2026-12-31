import { auth } from "@clerk/nextjs/server";
import { OfferPage } from "@/components/AdsOffer";
import AccountControls from "@/components/AccountControls";
import { access } from "@/lib/ads/access";

export { metadata } from "@/components/AdsOffer";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const pt = (await searchParams).lang === "pt";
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
  return <OfferPage pt={pt} accountSlot={accountSlot} />;
}
