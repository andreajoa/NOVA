"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Show, UserButton } from "@clerk/nextjs";
import { useState } from "react";
import CreditBalancePill from "@/components/CreditBalancePill";

const MENU_GROUPS = [
  {
    key: "platform",
    label: "Platform",
    description: "Autonomous HyperFrames + GSAP motion-graphics ad engine for Shopify & Meta Ads",
    columns: [
      {
        title: "Motion Ad Engine",
        items: [
          { label: "Free URL Ad Audit", href: "/ad-audit", path: "/ad-audit", accent: true },
          { label: "Motion Studio Workspace", href: "/dashboard/ad-engine", path: "/dashboard/ad-engine" },
          { label: "8 GSAP Templates", href: "/#templates", path: "/#templates" },
          { label: "Pricing ($99–$499)", href: "/pricing", path: "/pricing" },
        ],
      },
      {
        title: "Developer & AI",
        items: [
          { label: "Claude MCP Connect", href: "/claude", path: "/claude" },
          { label: "API Keys & Credits", href: "/dashboard/settings/api-keys", path: "/dashboard/settings/api-keys" },
          { label: "llms.txt Docs", href: "/llms.txt", path: "/llms.txt" },
          { label: "llms-full.txt Spec", href: "/llms-full.txt", path: "/llms-full.txt" },
        ],
      },
    ],
  },
  {
    key: "solutions",
    label: "Solutions",
    description: "Purpose-built workflows for DTC stores, agencies, and high-velocity growth teams",
    columns: [
      {
        title: "By Use Case",
        items: [
          { label: "Shopify Brands", href: "/solutions/shopify-brands", path: "/solutions/shopify-brands" },
          { label: "Meta Fatigue Radar", href: "/solutions/meta-ads-fatigue", path: "/solutions/meta-ads-fatigue" },
          { label: "DTC Agencies", href: "/solutions/dtc-agencies", path: "/solutions/dtc-agencies" },
          { label: "SaaS Launch Motion", href: "/solutions/saas-launch-motion", path: "/solutions/saas-launch-motion" },
        ],
      },
      {
        title: "Playbooks",
        items: [
          { label: "Detect Meta Ads Fatigue", href: "/guides/detect-meta-ads-fatigue", path: "/guides/detect-meta-ads-fatigue" },
          { label: "Motion vs AI Avatars", href: "/guides/hyperframes-motion-ads-vs-ai-avatars", path: "/guides/hyperframes-motion-ads-vs-ai-avatars" },
          { label: "9:16 Hook Formulas", href: "/guides/high-converting-9x16-hook-formulas", path: "/guides/high-converting-9x16-hook-formulas" },
          { label: "PAUSED Draft Workflow", href: "/guides/paused-draft-creative-testing-workflow", path: "/guides/paused-draft-creative-testing-workflow" },
        ],
      },
    ],
  },
  {
    key: "compare",
    label: "Compare",
    description: "See why performance buyers switch from warped AI avatars to deterministic motion graphics",
    columns: [
      {
        title: "Head-to-Head",
        items: [
          { label: "NOVA vs Arcads", href: "/vs/arcads", path: "/vs/arcads" },
          { label: "NOVA vs Creatify", href: "/vs/creatify", path: "/vs/creatify" },
          { label: "NOVA vs Pencil AI", href: "/vs/pencil-ai", path: "/vs/pencil-ai" },
          { label: "NOVA vs Manual Editors", href: "/vs/manual-editors", path: "/vs/manual-editors" },
        ],
      },
    ],
  },
  {
    key: "legacy",
    label: "Legacy Studio",
    description: "Classic NOVA generative image, video, character & Brand Kit tools — fully preserved",
    columns: [
      {
        title: "Generate",
        items: [
          { label: "Generate Free Now", href: "/dashboard/free", path: "/dashboard/free" },
          { label: "Generate Image", href: "/dashboard/models", path: "/dashboard/models" },
          { label: "Generate Video", href: "/dashboard/generate", path: "/dashboard/generate" },
          { label: "UGC & Viral Templates", href: "/dashboard/viral-templates", path: "/dashboard/viral-templates" },
        ],
      },
      {
        title: "Assets",
        items: [
          { label: "Brand Kit", href: "/dashboard/brandkit", path: "/dashboard/brandkit" },
          { label: "Projects", href: "/dashboard/projects", path: "/dashboard/projects" },
          { label: "Uploads", href: "/dashboard/uploads", path: "/dashboard/uploads" },
          { label: "Explore", href: "/explore", path: "/explore" },
        ],
      },
    ],
  },
];

function isActivePath(pathname, item) {
  const routePath = item.path || item.href;
  if (routePath.includes("#")) return false;
  if (routePath === "/") return pathname === "/";
  if (pathname === routePath || pathname === item.href) return true;
  if (!routePath.includes("[") && pathname.startsWith(routePath + "/")) return true;
  return false;
}

function groupIsActive(pathname, group) {
  return group.columns.some((column) =>
    column.items.some((item) => isActivePath(pathname, item)),
  );
}

function MenuItem({ item, pathname, closeMenu }) {
  const active = isActivePath(pathname, item);
  const accented = Boolean(item.accent);

  return (
    <Link
      href={item.href}
      onClick={closeMenu}
      className={[
        "group block rounded-xl border px-4 py-3 no-underline transition",
        active
          ? "border-[#D7FF00]/60 bg-[#D7FF00]/10"
          : accented
            ? "border-[#D7FF00]/35 bg-[#D7FF00]/10 hover:bg-[#D7FF00]/15"
            : "border-white/8 bg-white/[.025] hover:border-[#D7FF00]/35 hover:bg-[#D7FF00]/5",
      ].join(" ")}
    >
      <div className="flex items-center justify-between gap-3">
        <span
          className={
            active || accented
              ? "text-sm font-black text-[#D7FF00]"
              : "text-sm font-bold text-[#F5F5F0]/80 group-hover:text-[#F5F5F0]"
          }
        >
          {item.label}
        </span>
        <span
          className={
            active || accented
              ? "text-[#D7FF00]"
              : "text-white/25 group-hover:text-[#D7FF00]"
          }
        >
          →
        </span>
      </div>
    </Link>
  );
}

function MegaPanel({ group, pathname, closeMenu }) {
  return (
    <div className="absolute left-1/2 top-[68px] hidden w-[min(1120px,calc(100vw-32px))] -translate-x-1/2 rounded-3xl border border-white/12 bg-[#070707]/96 p-5 shadow-[0_30px_120px_rgba(0,0,0,.82)] backdrop-blur-2xl lg:block">
      <div className="pointer-events-none absolute inset-0 rounded-3xl bg-[radial-gradient(circle_at_18%_0%,rgba(215,255,0,.11),transparent_32%),radial-gradient(circle_at_88%_20%,rgba(16,185,129,.09),transparent_32%)]" />

      <div className="relative z-10 grid gap-5 lg:grid-cols-[270px_1fr]">
        <div className="rounded-2xl border border-white/8 bg-white/[.03] p-5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[.22em] text-[#D7FF00]">
            NOVA 2.0
          </p>
          <h3 className="mt-2.5 font-display text-2xl font-extrabold text-[#F5F5F0]">
            {group.label}
          </h3>
          <p className="mt-2.5 text-xs leading-6 text-[#F5F5F0]/55">
            {group.description}
          </p>

          <Link
            href="/ad-audit"
            onClick={closeMenu}
            className="mt-5 inline-flex rounded-xl bg-[#D7FF00] px-4 py-2.5 text-[11px] font-black uppercase tracking-[.14em] text-[#050505] no-underline transition hover:bg-[#c7ef00]"
          >
            Free Ad Audit →
          </Link>
        </div>

        <div
          className={[
            "grid gap-4",
            group.columns.length >= 3 ? "lg:grid-cols-3" : "",
            group.columns.length === 2 ? "lg:grid-cols-2" : "",
            group.columns.length === 1 ? "lg:grid-cols-1" : "",
          ].join(" ")}
        >
          {group.columns.map((column) => (
            <div key={column.title}>
              <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[#F5F5F0]/40">
                {column.title}
              </p>
              <div className="space-y-2">
                {column.items.map((item) => (
                  <MenuItem
                    key={`${column.title}-${item.path || item.href}`}
                    item={item}
                    pathname={pathname}
                    closeMenu={closeMenu}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function TopNav() {
  const pathname = usePathname() || "/";
  const [openMenu, setOpenMenu] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentGroup = MENU_GROUPS.find((group) => group.key === openMenu);

  return (
    <nav className="sticky top-0 z-[100] border-b border-white/10 bg-[#050505]/92 backdrop-blur-2xl">
      <div
        className="relative mx-auto flex h-[74px] max-w-[1540px] items-center justify-between gap-4 px-4 md:px-6"
        onMouseLeave={() => setOpenMenu(null)}
      >
        <Link href="/" className="flex shrink-0 items-center gap-2 no-underline">
          <img
            src="/nova/logo-nova.jpeg"
            alt="NOVA"
            className="h-11 w-auto rounded-lg object-contain md:h-12"
          />
          <span className="hidden rounded-md border border-[#D7FF00]/35 bg-[#D7FF00]/10 px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-[#D7FF00] sm:inline-block">
            MOTION
          </span>
        </Link>

        <div className="hidden items-center gap-1 lg:flex">
          {MENU_GROUPS.map((group) => {
            const active = groupIsActive(pathname, group);
            const opened = openMenu === group.key;

            return (
              <button
                key={group.key}
                type="button"
                onMouseEnter={() => setOpenMenu(group.key)}
                onFocus={() => setOpenMenu(group.key)}
                onClick={() => setOpenMenu((cur) => (cur === group.key ? null : group.key))}
                className={[
                  "cursor-pointer rounded-xl px-3.5 py-2 text-[11px] font-black uppercase tracking-[.14em] transition",
                  active || opened
                    ? "bg-[#D7FF00] text-[#050505]"
                    : "bg-transparent text-[#F5F5F0]/60 hover:bg-white/8 hover:text-[#F5F5F0]",
                ].join(" ")}
              >
                {group.label}
              </button>
            );
          })}

          <Link
            href="/pricing"
            className={[
              "rounded-xl px-3.5 py-2 text-[11px] font-black uppercase tracking-[.14em] no-underline transition",
              pathname === "/pricing"
                ? "bg-[#D7FF00] text-[#050505]"
                : "text-[#F5F5F0]/60 hover:bg-white/8 hover:text-[#F5F5F0]",
            ].join(" ")}
          >
            Pricing
          </Link>

          <Link
            href="/ad-audit"
            className="ml-2 rounded-xl border border-[#D7FF00]/40 bg-[#D7FF00]/10 px-4 py-2 text-[11px] font-black uppercase tracking-[.14em] text-[#D7FF00] no-underline transition hover:bg-[#D7FF00] hover:text-[#050505]"
          >
            Free Ad Audit
          </Link>
        </div>

        <div className="flex items-center gap-2 md:gap-3">
          <Show when="signed-out">
            <Link
              href="/sign-in"
              className="hidden rounded-xl border border-white/15 px-4 py-2.5 text-[11px] font-black uppercase tracking-[.12em] text-[#F5F5F0]/75 no-underline transition hover:border-white/30 hover:text-white sm:inline-flex"
            >
              Sign In
            </Link>

            <Link
              href="/sign-up"
              className="rounded-xl bg-[#D7FF00] px-4 py-2.5 text-[11px] font-black uppercase tracking-[.12em] text-[#050505] no-underline transition hover:bg-[#c7ef00] md:px-5"
            >
              Start Free
            </Link>
          </Show>

          <Show when="signed-in">
            <CreditBalancePill />
            <Link
              href="/dashboard/ad-engine"
              className="hidden rounded-xl bg-[#D7FF00] px-4 py-2.5 text-[11px] font-black uppercase tracking-[.12em] text-[#050505] no-underline transition hover:bg-[#c7ef00] sm:inline-flex"
            >
              Ad Engine
            </Link>

            <UserButton
              showName
              appearance={{
                elements: {
                  userButtonAvatarBox: "h-9 w-9",
                  userButtonTrigger: "focus:shadow-none",
                },
              }}
            />
          </Show>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="grid h-10 w-10 place-items-center rounded-xl border border-white/12 bg-white/[.03] text-xl text-white lg:hidden"
            aria-label="Open menu"
          >
            {mobileOpen ? "×" : "☰"}
          </button>
        </div>

        {currentGroup && (
          <MegaPanel
            group={currentGroup}
            pathname={pathname}
            closeMenu={() => setOpenMenu(null)}
          />
        )}
      </div>

      {mobileOpen && (
        <div className="max-h-[82vh] overflow-y-auto border-t border-white/10 bg-[#050505] px-4 pb-6 lg:hidden">
          <div className="mx-auto max-w-[760px] space-y-4 pt-4">
            <Link
              href="/ad-audit"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between rounded-2xl bg-[#D7FF00] px-5 py-4 text-xs font-black uppercase tracking-[.14em] text-[#050505] no-underline"
            >
              <span>Run Free URL Ad Audit</span>
              <span>→</span>
            </Link>

            {MENU_GROUPS.map((group) => (
              <div
                key={group.key}
                className="rounded-2xl border border-white/10 bg-white/[.025] p-4"
              >
                <p className="font-mono text-[11px] font-black uppercase tracking-[.18em] text-[#D7FF00]">
                  {group.label}
                </p>

                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {group.columns
                    .flatMap((column) => column.items)
                    .map((item) => (
                      <MenuItem
                        key={`${group.key}-${item.path || item.href}`}
                        item={item}
                        pathname={pathname}
                        closeMenu={() => setMobileOpen(false)}
                      />
                    ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </nav>
  );
}
