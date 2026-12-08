import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { generateMotionAdHooks } from "@/lib/ad-engine/ai";

export const runtime = "nodejs";
export const maxDuration = 20;

const hooksSchema = z.object({
  brandName: z.string().trim().min(1).max(60),
  productTitle: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).optional().default(""),
  priceLabel: z.string().trim().max(48).optional().default(""),
  domain: z.string().trim().min(2).max(120),
  fatigueContext: z.string().trim().max(240).optional(),
});

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = hooksSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid hook request." },
      { status: 400 },
    );
  }

  const result = await generateMotionAdHooks(parsed.data);
  return NextResponse.json(result);
}
