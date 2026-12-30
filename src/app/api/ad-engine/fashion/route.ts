import { submitFashion, readFashion } from "@/lib/ad-engine/fashion-jobs";
export const runtime = "nodejs";
export const maxDuration = 120;
export const POST = submitFashion;
export const GET = readFashion;
