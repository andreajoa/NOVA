import { OfferPage } from "@/components/AdsOffer";
export { metadata } from "@/components/AdsOffer";
export default async function Home({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  return <OfferPage pt={(await searchParams).lang === "pt"} />;
}
