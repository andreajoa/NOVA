"use client";

import { SignOutButton, UserButton } from "@clerk/nextjs";

export default function AccountControls({
  hasAccess = false,
  pt = false,
}: {
  hasAccess?: boolean;
  pt?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      {hasAccess && (
        <a
          href="/dashboard/ads"
          className="rounded-full border border-[#d6fa56]/50 px-3.5 py-1.5 text-xs font-semibold text-[#d6fa56] transition hover:bg-[#d6fa56] hover:text-black"
        >
          {pt ? "Abrir painel ↗" : "Dashboard ↗"}
        </a>
      )}
      <SignOutButton redirectUrl={pt ? "/sign-in?lang=pt" : "/sign-in"}>
        <button
          type="button"
          className="cursor-pointer text-xs text-zinc-300 underline hover:text-white"
        >
          {pt ? "Sair / trocar conta" : "Sign out"}
        </button>
      </SignOutButton>
      <UserButton />
    </div>
  );
}
