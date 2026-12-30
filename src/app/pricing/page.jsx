import { OfferPage } from "@/components/AdsOffer";
export const metadata = { title: "NOVA Ads subscriptions" };
export default async function Pricing({ searchParams }) {
  return <OfferPage pricing pt={(await searchParams).lang === "pt"} />;
}
