export const offers = [
  { weeks: 2, cents: 1995 },
  { weeks: 4, cents: 2995 },
  { weeks: 8, cents: 4995 },
];
export const renewal = 7995;
export const intro = (billing: string) => offers.find(o => billing === o.weeks + "w");
export function paidOffer(sub: {
  status: string;
  metadata?: { intro?: string; plan?: string };
  latest_invoice?: string | null | { id: string; currency: string; status: string; amount_paid: number };
}) {
  const invoice = sub.latest_invoice;
  if (sub.metadata?.plan !== "nova_ads" || !invoice || typeof invoice === "string") return false;
  const offer = intro(sub.metadata.intro || "");
  const amount = sub.status === "trialing" ? offer?.cents : renewal;
  return !!offer && ["active","trialing"].includes(sub.status) &&
    invoice?.status === "paid" && invoice.currency === "usd" &&
    invoice.amount_paid === amount && !!invoice.id;
}
