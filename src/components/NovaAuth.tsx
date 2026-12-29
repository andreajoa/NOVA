"use client";

import { ClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations/pt-BR";

export default function NovaAuth({ children }: { children: React.ReactNode }) {
  const pt = typeof window !== "undefined" && window.navigator.language.startsWith("pt");
  return (
    <ClerkProvider signInUrl="/sign-in" signUpUrl="/sign-up" localization={pt ? ptBR : undefined}>
      {children}
    </ClerkProvider>
  );
}
