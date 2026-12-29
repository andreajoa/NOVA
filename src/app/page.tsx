import NovaMotionHome from "@/components/ad-engine/NovaMotionHome";
import { headers } from "next/headers";
export const metadata = {
  title: {
    absolute: "NOVA | Product links to video ads for Instagram & Facebook",
  },
  description:
    "Preview a video ad from your store link. Edit the copy and format before exporting or preparing a Meta campaign.",
  alternates: { canonical: "https://www.novvideos.online" },
  openGraph: { images: ["/nova/luma.png"] },
};
export default async function Home() {
  const lang = (await headers()).get("accept-language") || "";
  return <NovaMotionHome portuguese={!lang || lang.startsWith("pt")} />;
}
