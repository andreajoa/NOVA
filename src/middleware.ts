import { access, paidPath, adsOnly } from "@/lib/ads/access";
import { novaOrigin } from "@/lib/ads/origin";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextFetchEvent, NextRequest } from "next/server";

const isPublicRoute = createRouteMatcher([
  "/",
  "/start(.*)",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/webhooks(.*)",
  "/api/ad-engine/render/callback",
  "/api/ad-engine/shopify/webhooks",
  "/api/ad-engine/unsubscribe",
  "/api/ad-engine/prospector-preview",
  "/api/cron(.*)",
  "/solutions(.*)",
  "/vs(.*)",
  "/guides(.*)",
  "/llms.txt",
  "/llms-full.txt",
  "/pricing(.*)",
  "/contact(.*)",
  "/terms(.*)",
  "/privacy(.*)",
  "/cookies(.*)",
  "/explore(.*)",
  "/originals(.*)",
  "/claude(.*)",
  "/api/claude(.*)",
  "/sitemap.xml",
  "/robots.txt",
  "/googlef88c1df448f5c76f.html",
  "/ai(.*)",
  // CC0 music library fetched by the GPU worker without a session.
  "/music(.*)",
  // Owner panel (own password) and its first-party visit counter.
  "/painel(.*)",
  "/api/painel(.*)",
]);

const runClerk = clerkMiddleware(async (auth, req: NextRequest) => {
  const path = req.nextUrl.pathname;
  if (paidPath(path)) {
    const {userId, sessionClaims} = await auth();
    const api = path.startsWith("/api/");
    const pricing = new URL("/pricing", novaOrigin(req));
    if (!userId) return api ? NextResponse.json({error:"Sign in to continue."},{status:401}) : NextResponse.redirect(pricing);
    try {
      const tier = await access(userId, sessionClaims);
      if (tier === "none" || (tier === "legacy" && adsOnly(path))) {
        if (api) return NextResponse.json({error:"NOVA Ads subscription required."},{status:402});
        pricing.searchParams.set("reason", "subscription");
        return NextResponse.redirect(pricing);
      }
      if (tier === "ads" && (path === "/dashboard" || path === "/dashboard/free"))
        return NextResponse.redirect(new URL("/dashboard/ads", novaOrigin(req)));
    } catch {
      return NextResponse.json({error:"Could not verify subscription. Please try again."},{status:503});
    }
    return;
  }
  if (!isPublicRoute(req)) {
    // Keep the editor and checkout return path on the same origin as the preview.
    if (/^\/(dashboard|checkout)(\/|$)/.test(req.nextUrl.pathname) && !(await auth()).userId) {
      const base = novaOrigin(req);
      const login = new URL("/sign-in", base);
      const target = new URL(base);
      target.pathname = req.nextUrl.pathname;
      target.search = req.nextUrl.search;
      target.searchParams.delete("_rsc");
      login.searchParams.set("redirect_url", target.toString());
      return NextResponse.redirect(login);
    }
    await auth.protect();
  }
});

/** Bypass Clerk completely on public webhooks, cron endpoints & machine-readable crawler files. */
function shouldBypassClerk(pathname: string): boolean {
  return (
    pathname.startsWith("/api/webhooks") ||
    pathname === "/api/ad-engine/render/callback" ||
    pathname === "/api/ad-engine/shopify/webhooks" ||
    pathname === "/api/ad-engine/unsubscribe" ||
    pathname.startsWith("/api/cron") ||
    pathname === "/painel" ||
    pathname.startsWith("/painel/") ||
    (pathname.startsWith("/api/painel/") && pathname !== "/api/painel/t") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/llms.txt" ||
    pathname === "/llms-full.txt"
  );
}

export default function middleware(req: NextRequest, event: NextFetchEvent) {
  if (shouldBypassClerk(req.nextUrl.pathname)) {
    return NextResponse.next();
  }
  return runClerk(req, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
