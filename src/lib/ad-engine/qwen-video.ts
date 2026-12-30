import { fashionInput, type FashionRequest } from "./fashion";
import { isAdminUser } from "@/lib/db";

export type VideoBackend = "qwen-plan" | "qwen-cloud" | "fal";
export async function videoBackend(
  owner: string,
): Promise<VideoBackend | undefined> {
  const provider = process.env.NOVA_VIDEO_PROVIDER;
  if (provider === "fal" && (process.env.FAL_KEY || process.env.FAL_API_KEY))
    return "fal";
  if (
    provider === "qwen-cloud" &&
    /^sk-(?!sp-).+/.test(process.env.NOVA_QWEN_VIDEO_KEY || "")
  )
    return "qwen-cloud";
  if (provider && provider !== "qwen-plan") return;
  if (!process.env.NOVA_QWEN_VIDEO_KEY?.startsWith("sk-sp-")) return;
  // A personal Token Plan may only be used by its subscriber.
  if (
    process.env.NOVA_QWEN_SUBSCRIBER_ID === owner &&
    (await isAdminUser(owner))
  )
    return "qwen-plan";
}
export function qwenInput(r: FashionRequest) {
  const input = fashionInput(r);
  return {
    model: "happywan",
    input: {
      prompt: input.prompt.replaceAll("Image 1", "@Image1"),
      media: input.reference_image_urls.map((url) => ({
        type: "reference_image",
        url,
      })),
    },
    parameters: {
      reference_task_type: "reference",
      resolution: "480P",
      ratio: input.aspect_ratio,
      duration: input.duration,
      audio: true,
    },
  };
}
export function qwenRequest(
  provider: Exclude<VideoBackend, "fal">,
  data: FashionRequest | string,
) {
  const token = process.env.NOVA_QWEN_VIDEO_KEY?.trim();
  if (!token || token.startsWith("sk-sp-") !== (provider === "qwen-plan"))
    throw Error("Incompatible API key");
  const host = provider === "qwen-plan" ? "token-plan" : "ap-southeast-1";
  const submit = typeof data !== "string";
  const path = submit
    ? "services/aigc/video-generation/video-synthesis"
    : "tasks/" + encodeURIComponent(data);
  return fetch("https://" + host + ".maas.qwencloudapi.com/api/v1/" + path, {
    method: submit ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + token,
      ...(submit
        ? { "Content-Type": "application/json", "X-DashScope-Async": "enable" }
        : {}),
    },
    body: submit ? JSON.stringify(qwenInput(data)) : undefined,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
}
