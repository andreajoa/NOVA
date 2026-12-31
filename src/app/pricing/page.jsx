import { auth } from "@clerk/nextjs/server";
import { OfferPage } from "@/components/AdsOffer";
import AccountControls from "@/components/AccountControls";
import { access } from "@/lib/ads/access";

export const metadata = {
  title: "NOVA Ads pricing and subscription terms",
  description: "Compare introductory periods, renewal prices in USD and access to Facebook and Instagram campaign management.",
  alternates: { canonical: "/pricing" },
};

export default async function Pricing({ searchParams }) {
  const params = await searchParams;
  const pt = params.lang === "pt";
  let accountSlot = null;
  let noticeBanner = null;
  try {
    const { userId, sessionClaims } = await auth();
    if (userId) {
      const tier = await access(userId, sessionClaims).catch(() => "none");
      accountSlot = <AccountControls hasAccess={tier !== "none"} pt={pt} />;
      if (tier === "none") {
        noticeBanner = (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#d6fa56]/35 bg-[#141d11] px-5 py-4 text-sm text-zinc-200">
            <p>
              <strong className="text-[#d6fa56]">
                {pt ? "Você já está conectado." : "You are signed in."}
              </strong>{" "}
              {pt
                ? "Esta conta ainda não tem uma assinatura ativa da NOVA Ads. Se você tem outra conta com acesso, clique em Sair para trocar."
                : "This account does not have an active NOVA Ads subscription yet. If you have another account with access, click Sign out to switch."}
            </p>
          </div>
        );
      }
    }
  } catch {
    // Public fallback when auth context is absent.
  }
  return <OfferPage pricing pt={pt} accountSlot={accountSlot} noticeBanner={noticeBanner} />;
}
