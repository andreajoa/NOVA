import { SignIn } from '@clerk/nextjs'

import { headers } from "next/headers";
import Link from "next/link";

export default async function SignInPage() {
  const pt = ((await headers()).get("accept-language") || "pt").startsWith("pt");
  return (
    <main className="flex min-h-[85vh] flex-wrap gap-10 items-center justify-center bg-[#10120f] py-12 px-4">
      <div className="max-w-sm"><Link href="/" className="font-bold text-[#d6fa56]">NOVA ✳</Link><h1 className="font-display text-3xl lg:text-4xl tracking-tight my-3">{pt ? "Continue seu projeto" : "Continue your project"}</h1><p>{pt ? "Edite seus anúncios, salve os vídeos e acompanhe suas campanhas." : "Edit ads, save videos and track your campaigns."}</p></div>
      <SignIn fallbackRedirectUrl="/dashboard" />
    </main>
  )
}
