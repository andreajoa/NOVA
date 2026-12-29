"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import CreditBalanceCard from "@/components/CreditBalanceCard";

const navGroups = [
  { label: "WORKSPACE", items: [
      { href: "/dashboard/ads", label: "NOVA Ads", icon: "↗", accent: true },
      { href: "/dashboard/ad-engine",          label: "Motion Ad Engine", icon: "◈", accent: true },
      { href: "/ad-audit",                     label: "Free URL Audit",   icon: "◎" },
      { href: "/dashboard",                    label: "Dashboard",        icon: "▦" },
      { href: "/dashboard/projects",           label: "Projects",         icon: "▣" },
  ]},
  { label: "CREATIVE TOOLS", collapsible: true, items: [
      { href: "/dashboard/free",               label: "Generate Free",    icon: "⚡" },
      { href: "/dashboard/models",             label: "Image Models",     icon: "⬛" },
      { href: "/dashboard/generate",           label: "Video Models",     icon: "▶" },
      { href: "/dashboard/viral-templates",    label: "Viral Templates",  icon: "✦" },
      { href: "/dashboard/templates",          label: "UGC Templates",    icon: "✦" },
      { href: "/dashboard/landing-page",       label: "Landing Page",     icon: "▣" },
      { href: "/dashboard/music-video",        label: "Music Video",      icon: "♫" },
  ]},
  { label: "ADVANCED VIDEO", collapsible: true, items: [
      { href: "/dashboard/talking-avatar",     label: "Talking Avatar",   icon: "◉" },
      { href: "/dashboard/video-tools",        label: "Extend Video",     icon: "➜" },
      { href: "/dashboard/long-video",         label: "Long Video",       icon: "▤" },
      { href: "/dashboard/story-studio",       label: "Story Studio",     icon: "◈" },
  ]},
  { label: "AI & TOOLS", collapsible: true, items: [
      { href: "/claude",                       label: "Claude AI",        icon: "◇" },
      { href: "/dashboard/claude-connect",     label: "Claude Connect",   icon: "⌁" },
      { href: "/dashboard/creative-agent",     label: "Creative Agent",   icon: "⚡" },
      { href: "/dashboard/characters",         label: "Characters",       icon: "◎" },
      { href: "/dashboard/brandkit",           label: "Brand Kit",        icon: "◎" },
  ]},
  { label: "ACCOUNT", items: [
      { href: "/dashboard/uploads",            label: "Uploads",          icon: "↑" },
      { href: "/dashboard/settings/api-keys",  label: "API Keys",         icon: "⊙" },
      { href: "/dashboard/settings",           label: "Settings",         icon: "≡" },
  ]},
];

const mobileItems = [
  { href: "/dashboard/ad-engine", label: "Ad Engine", icon: "◈", accent: true },
  { href: "/dashboard",           label: "Home",      icon: "▦" },
  { href: "/dashboard/generate",  label: "Video",     icon: "▶" },
  { href: "/dashboard/ads", label: "Ads", icon: "↗" },
];

const mobileDrawerGroups = [
  { label: "CREATIVE TOOLS", icon: "✦", items: [
      { href: "/dashboard/free",            label: "Generate Free",   icon: "⚡" },
      { href: "/dashboard/templates",       label: "UGC Templates",   icon: "✦" },
      { href: "/dashboard/landing-page",    label: "Landing Page",    icon: "▣" },
      { href: "/dashboard/viral-templates", label: "Viral Templates", icon: "✦" },
      { href: "/dashboard/music-video",     label: "Music Video",     icon: "♫" },
  ]},
  { label: "ADVANCED VIDEO", icon: "▶", items: [
      { href: "/dashboard/talking-avatar",  label: "Talking Avatar", icon: "◉" },
      { href: "/dashboard/video-tools",     label: "Extend Video",   icon: "➜" },
      { href: "/dashboard/long-video",      label: "Long Video",     icon: "▤" },
      { href: "/dashboard/story-studio",    label: "Story Studio",   icon: "◈" },
  ]},
  { label: "AI & TOOLS", icon: "◇", items: [
      { href: "/claude",                    label: "Claude AI",      icon: "◇" },
      { href: "/dashboard/claude-connect",  label: "Claude Connect", icon: "⌁" },
      { href: "/dashboard/creative-agent",  label: "Creative Agent", icon: "⚡" },
      { href: "/dashboard/characters",      label: "Characters",     icon: "◎" },
      { href: "/dashboard/brandkit",        label: "Brand Kit",      icon: "◎" },
  ]},
  { label: "ACCOUNT", icon: "≡", items: [
      { href: "/dashboard/uploads",           label: "Uploads",  icon: "↑" },
      { href: "/dashboard/settings/api-keys", label: "API",      icon: "⊙" },
      { href: "/dashboard/settings",          label: "Settings", icon: "≡" },
  ]},
];

function isActive(href, pathname) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(href + "/");
}

function NavGroup({ group, pathname }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="mb-1">
      {group.label && (
        <button
          type="button"
          onClick={() => group.collapsible && setOpen((v) => !v)}
          className={["flex w-full items-center justify-between px-4 pb-1 pt-3", group.collapsible ? "cursor-pointer" : "cursor-default"].join(" ")}
        >
          <span className="font-mono text-[9px] font-black tracking-[0.2em] text-white/30">{group.label}</span>
          {group.collapsible && (
            <span className="text-[10px] text-white/25 transition-transform duration-200" style={{ display: "inline-block", transform: open ? "rotate(90deg)" : "rotate(0deg)" }}>›</span>
          )}
        </button>
      )}
      {open && (
        <div className="space-y-0.5">
          {group.items.map((item) => {
            const active = isActive(item.href, pathname);
            const accented = item.accent && !active;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className={[
                  "flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-black no-underline transition",
                  active
                    ? "bg-[#D7FF00] text-[#050505]"
                    : accented
                      ? "border border-[#D7FF00]/30 bg-[#D7FF00]/10 text-[#D7FF00] hover:bg-[#D7FF00]/15"
                      : "text-white/50 hover:bg-white/[.04] hover:text-white",
                ].join(" ")}
              >
                <span className="w-5 text-center text-base">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DrawerAccordionGroup({ group, pathname, onClose }) {
  const hasActive = group.items.some((i) => isActive(i.href, pathname));
  const [open, setOpen] = useState(hasActive);
  return (
    <div className="border-b border-white/[0.06] last:border-0">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between px-1 py-3">
        <div className="flex items-center gap-2">
          <span className="text-base leading-none text-white/40">{group.icon}</span>
          <span className="text-[10px] font-black uppercase tracking-[0.18em] text-white/55">{group.label}</span>
          {hasActive && <span className="h-1.5 w-1.5 rounded-full bg-[#D7FF00]" />}
        </div>
        <span className="text-sm text-white/25 transition-transform duration-200" style={{ display: "inline-block", transform: open ? "rotate(90deg)" : "rotate(0deg)" }}>›</span>
      </button>
      {open && (
        <div className="grid grid-cols-2 gap-2 pb-3">
          {group.items.map((item) => {
            const active = isActive(item.href, pathname);
            return (
              <Link key={item.href} href={item.href} prefetch={false} onClick={onClose} className={["rounded-2xl border px-3 py-3 no-underline transition", active ? "border-[#D7FF00] bg-[#D7FF00] text-black" : "border-white/10 bg-white/[0.03] text-white/60 hover:text-white"].join(" ")}>
                <span className="block text-lg">{item.icon}</span>
                <span className="mt-1 block text-[10px] font-black uppercase tracking-[0.12em]">{item.label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function Sidebar() {
  const pathname = usePathname() || "/dashboard";
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <aside className="hidden h-full w-[260px] shrink-0 flex-col border-r border-white/10 bg-[#050505] lg:flex">
        <div className="flex h-20 items-center justify-between border-b border-white/10 px-6">
          <Link href="/dashboard/ad-engine" prefetch={false} className="font-mono text-[11px] font-black uppercase tracking-[0.22em] text-[#D7FF00] no-underline">
            NOVA · AD ENGINE
          </Link>
          <span className="rounded bg-[#D7FF00]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#D7FF00]">
            2.0
          </span>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {navGroups.map((group, i) => <NavGroup key={i} group={group} pathname={pathname} />)}
        </nav>
        <CreditBalanceCard />
        <div className="border-t border-white/10 px-5 py-4 font-mono text-[10px] uppercase tracking-wider text-white/30">
          nova motion engine
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden" onClick={() => setMobileOpen(false)}>
          <div className="absolute bottom-[76px] left-3 right-3 max-h-[70vh] overflow-y-auto rounded-[1.5rem] border border-white/10 bg-[#050505] shadow-[0_0_80px_rgba(215,255,0,.12)]" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-[1.5rem] border-b border-white/10 bg-[#050505] px-5 py-4">
              <p className="text-xs font-black uppercase tracking-[0.22em] text-[#D7FF00]">Menu</p>
              <button type="button" onClick={() => setMobileOpen(false)} className="rounded-full border border-white/10 px-3 py-1 text-xs font-black text-white/50">Close</button>
            </div>
            <div className="px-4 pb-2">
              {mobileDrawerGroups.map((group, i) => <DrawerAccordionGroup key={i} group={group} pathname={pathname} onClose={() => setMobileOpen(false)} />)}
            </div>
          </div>
        </div>
      )}

      <nav className="fixed bottom-0 left-0 right-0 z-50 grid grid-cols-5 border-t border-white/10 bg-[#050505]/95 backdrop-blur-md lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        {mobileItems.map((item) => {
          const active = isActive(item.href, pathname);
          return (
            <Link key={item.href} href={item.href} prefetch={false} className={["flex flex-col items-center gap-1 px-1 py-3 no-underline transition", active || item.accent ? "text-[#D7FF00]" : "text-white/35 hover:text-white"].join(" ")}>
              <span className="text-lg leading-none">{item.icon}</span>
              <span className="text-[8px] font-black uppercase tracking-wider">{item.label}</span>
            </Link>
          );
        })}
        <button type="button" onClick={() => setMobileOpen((v) => !v)} className={["flex flex-col items-center gap-1 px-1 py-3 transition", mobileOpen ? "text-[#D7FF00]" : "text-white/35 hover:text-white"].join(" ")}>
          <span className="text-lg leading-none">☰</span>
          <span className="text-[8px] font-black uppercase tracking-wider">More</span>
        </button>
      </nav>
    </>
  );
}
