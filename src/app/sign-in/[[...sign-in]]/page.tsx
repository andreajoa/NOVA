import { SignIn } from '@clerk/nextjs'

export default function SignInPage() {
  return (
    <main className="flex min-h-[85vh] flex-wrap gap-10 items-center justify-center bg-[#10120f] py-12 px-4">
      <div className="max-w-sm"><p className="text-[#d6fa56]">NOVA Studio</p><h1 className="font-display text-4xl tracking-tight my-4">Continue seu projeto</h1><p>Edite seus anúncios, salve os vídeos e acompanhe suas campanhas.</p></div>
      <SignIn fallbackRedirectUrl="/dashboard" />
    </main>
  )
}
