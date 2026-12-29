import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextFetchEvent, NextRequest } from "next/server";

const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/webhooks(.*)",
  "/api/landing-page(.*)",
  "/api/ad-engine/scan",
  "/api/product-ad/analyze",
  "/api/ad-engine/render/callback",
  "/api/ad-engine/shopify/webhooks",
  "/api/ad-engine/unsubscribe",
  "/api/ad-engine/prospector-preview",
  "/api/cron(.*)",
  "/ad-audit(.*)",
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
  "/generate(.*)",
  "/product-ad-generator(.*)",
  "/brandkit(.*)",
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
  if (!isPublicRoute(req)) {
    // Keep the editor and checkout return path on the same origin as the preview.
    if (/^\/(dashboard|checkout)(\/|$)/.test(req.nextUrl.pathname) && !(await auth()).userId) {
      const host = [req.headers.get("x-forwarded-host"), req.headers.get("host"), req.nextUrl.host]
        .find((value) => value === "www.novvideos.online" || value === "novvideos.online");
      const base = host ? `https://${host}` : process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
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
    pathname === "/api/ad-engine/scan" ||
    pathname === "/api/product-ad/analyze" ||
    pathname === "/api/ad-engine/render/callback" ||
    pathname === "/api/ad-engine/shopify/webhooks" ||
    pathname === "/api/ad-engine/unsubscribe" ||
    pathname === "/api/ad-engine/prospector-preview" ||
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
