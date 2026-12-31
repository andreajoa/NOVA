import { SignUp } from "@clerk/nextjs";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const pt = (await searchParams).lang === "pt";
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
          {pt ? "Crie sua conta" : "Create your NOVA account"}
        </h1>
        <p className="text-sm leading-relaxed text-zinc-300">
          {pt
            ? "Gerencie suas campanhas da Meta, revise variações e acompanhe suas compras atribuídas."
            : "Manage your Meta campaigns, review ad variations and track attributed purchases."}
        </p>
      </div>
      <SignUp fallbackRedirectUrl="/dashboard/ads" />
    </main>
  );
}
