import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/webhooks(.*)",
  "/api/landing-page(.*)",
  "/api/ad-engine/scan",
  "/api/ad-engine/render/callback",
  "/api/ad-engine/shopify/webhooks",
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
]);

export default clerkMiddleware(async (auth, req: NextRequest) => {
  const path = req.nextUrl.pathname;
  if (
    path.startsWith("/api/webhooks") ||
    path === "/api/ad-engine/scan" ||
    path === "/api/ad-engine/render/callback" ||
    path === "/api/ad-engine/shopify/webhooks" ||
    path.startsWith("/api/cron") ||
    path === "/robots.txt" ||
    path === "/sitemap.xml" ||
    path === "/llms.txt" ||
    path === "/llms-full.txt"
  ) {
    return NextResponse.next();
  }
  if (!isPublicRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
