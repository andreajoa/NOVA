import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import Script from "next/script";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import TopNav from "@/components/TopNav";
import PromoPopup from "@/components/PromoPopup";
import GeneratePaywallProvider from "@/components/GeneratePaywallProvider";
import StructuredData from "@/components/StructuredData";
import GoogleAnalytics from "@/components/GoogleAnalytics";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://www.novvideos.online"),
  icons: {
    icon: [
      { url: "/fav2_nova.png", sizes: "512x512", type: "image/png" },
      { url: "/favicon.ico", sizes: "256x256", type: "image/x-icon" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  title: {
    default: "NOVA — Autonomous Motion-Graphics Ad Engine",
    template: "%s | NOVA",
  },
  description:
    "Turn Shopify catalogs & product URLs into 1080p 30fps HyperFrames + GSAP motion-graphics Meta ads with automated fatigue radar and PAUSED draft uploads.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html
        lang="en"
        className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable} h-full antialiased`}
      >
        <body className="min-h-full flex flex-col bg-[#050505] font-sans text-[#F5F5F0]">
          <GoogleAnalytics />
          <TopNav />
          <StructuredData />
          {children}
          <GeneratePaywallProvider />
          <PromoPopup />
          <Script src="/painel-t.js" strategy="afterInteractive" />
        </body>
      </html>
    </ClerkProvider>
  );
}
