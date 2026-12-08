import type { Metadata } from "next";
import NovaMotionHome from "@/components/ad-engine/NovaMotionHome";

export const metadata: Metadata = {
  title: "NOVA — Autonomous Motion-Graphics Ad Engine (HyperFrames + GSAP)",
  description:
    "Turn any Shopify store or product URL into crisp 1080p 30fps HyperFrames + GSAP motion-graphics Meta ads (9:16, 4:5, 1:1) with real product photos, automated fatigue radar, and PAUSED draft uploads.",
  alternates: { canonical: "https://www.novvideos.online" },
  openGraph: {
    title: "NOVA — Autonomous Motion-Graphics Ad Engine",
    description:
      "Programmatic HyperFrames + GSAP motion ads from real product media. Automated Meta Ads fatigue radar. Hard-locked PAUSED drafts.",
    url: "https://www.novvideos.online",
    siteName: "NOVA",
    type: "website",
  },
};

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "NOVA Motion Ad Engine",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, Cloud",
      url: "https://www.novvideos.online",
      description:
        "Autonomous motion-graphics ad engine using HyperFrames and GSAP to convert real Shopify & e-commerce product assets into 1080p 30fps Meta Ads uploaded strictly as PAUSED drafts.",
      offers: [
        { "@type": "Offer", name: "Starter", price: "99", priceCurrency: "USD" },
        { "@type": "Offer", name: "Growth", price: "249", priceCurrency: "USD" },
        { "@type": "Offer", name: "Scale", price: "499", priceCurrency: "USD" },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Does NOVA ever turn on live Meta Ads spend automatically?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "No. Every Meta Marketing API upload in NOVA hard-codes status PAUSED server-side so media buyers retain 100% control before launching spend.",
          },
        },
        {
          "@type": "Question",
          name: "Why HyperFrames motion graphics instead of AI avatars?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Programmatic HyperFrames + GSAP motion graphics use your real studio product photography and crisp vector typography at 1080p 30fps with zero label distortion.",
          },
        },
        {
          "@type": "Question",
          name: "Do I need local software to render MP4 video ads?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "No. Previews run live in the browser, standalone GSAP HTML downloads in one click, and 1080p 30fps MP4 encoding runs on cloud Playwright Chromium + FFmpeg uploaded to Cloudflare R2.",
          },
        },
      ],
    },
    {
      "@type": "WebPage",
      name: "NOVA — Autonomous Motion-Graphics Ad Engine",
      url: "https://www.novvideos.online",
      speakable: {
        "@type": "SpeakableSpecification",
        cssSelector: ["h1", ".answer"],
      },
    },
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />
      <NovaMotionHome />
    </>
  );
}
