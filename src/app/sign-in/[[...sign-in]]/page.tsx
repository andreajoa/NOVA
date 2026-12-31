import { SignIn } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { access } from "@/lib/ads/access";
import AccountControls from "@/components/AccountControls";

export const dynamic = "force-dynamic";

function safeReturnPath(raw?: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/dashboard/ads";
  return raw;
}

export default async function SignInPage({
  params,
  searchParams,
}: {
  params: Promise<{ "sign-in"?: string[] }>;
  searchParams: Promise<{ lang?: string; redirect_url?: string }>;
}) {
  const [routeParams, query] = await Promise.all([params, searchParams]);
  const pt = query.lang === "pt";
  const subPath = routeParams["sign-in"];
  const isRootSignIn = !subPath || subPath.length === 0;

  if (isRootSignIn) {
    const { userId, sessionClaims } = await auth();
    if (userId) {
      const tier = await access(userId, sessionClaims).catch(() => "none");
      if (tier === "admin" || tier === "ads") {
        redirect(safeReturnPath(query.redirect_url));
      }
      if (tier === "legacy") {
        redirect("/dashboard");
      }
      return (
        <main
          lang={pt ? "pt-BR" : "en"}
          className="flex min-h-[85vh] items-center justify-center bg-[#0b0e0c] px-4 py-12 text-[#f5f6ef]"
        >
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#121613] p-8">
            <Link href={pt ? "/?lang=pt" : "/"} className="font-display text-xl font-bold">
              NOVA <span className="text-[#d6fa56]">Ads</span>
            </Link>
            <h1 className="font-display mt-4 text-2xl font-semibold">
              {pt ? "Você já está conectado" : "You're already signed in"}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              {pt
                ? "Esta conta ainda não tem uma assinatura ativa da NOVA Ads. Você pode ver os planos ou sair para entrar com outra conta."
                : "This account does not have an active NOVA Ads subscription yet. You can view plans or sign out to switch accounts."}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
              <Link
                href={pt ? "/pricing?lang=pt" : "/pricing"}
                className="rounded-full bg-[#d6fa56] px-5 py-2.5 text-sm font-semibold text-black hover:bg-[#e3ff7a]"
              >
                {pt ? "Ver planos →" : "View plans →"}
              </Link>
              <AccountControls hasAccess={false} pt={pt} />
            </div>
          </div>
        </main>
      );
    }
  }

  return (
    <main
      lang={pt ? "pt-BR" : "en"}
      className="flex min-h-[85vh] flex-wrap items-center justify-center gap-10 bg-[#0b0e0c] px-4 py-12 text-[#f5f6ef]"
    >
      <div className="max-w-sm">
        <Link href={pt ? "/?lang=pt" : "/"} className="font-display text-xl font-bold">
          NOVA <span className="text-[#d6fa56]">Ads</span>
        </Link>
        <h1 className="font-display my-3 text-3xl tracking-tight lg:text-4xl">
          {pt ? "Continue seu projeto" : "Sign in to NOVA Ads"}
        </h1>
        <p className="text-sm leading-relaxed text-zinc-300">
          {pt
            ? "Gerencie suas campanhas da Meta, revise variações e acompanhe suas compras atribuídas."
            : "Manage your Meta campaigns, review ad variations and track attributed purchases."}
        </p>
      </div>
      <SignIn fallbackRedirectUrl="/dashboard/ads" />
    </main>
  );
}
