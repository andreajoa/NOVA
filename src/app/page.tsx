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
  const session = await auth().catch(() => null);
  const tier = session?.userId
    ? await access(session.userId, session.sessionClaims).catch(() => "none")
    : null;
  const accountSlot = tier ? <AccountControls hasAccess={tier !== "none"} pt={pt} /> : null;
  return <OfferPage pt={pt} accountSlot={accountSlot} />;
}
