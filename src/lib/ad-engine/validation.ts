import { z } from "zod";
import { isValidAspectRatio, isValidTemplateId } from "./templates";

export const motionPayloadSchema = z.object({
  brandName: z.string().trim().min(1).max(60),
  domain: z.string().trim().min(1).max(120),
  productTitle: z.string().trim().min(1).max(100),
  hookHeadline: z.string().trim().min(2).max(90),
  subheadline: z.string().trim().max(220).default(""),
  offerBadge: z.string().trim().max(48).default("FEATURED"),
  priceLabel: z.string().trim().max(48).default(""),
  proofQuote: z.string().trim().max(180).default(""),
  proofMetricLabel: z.string().trim().max(48).default("VERIFIED"),
  proofMetricValue: z.string().trim().max(24).default("30FPS"),
  bullets: z.array(z.string().trim().min(1).max(120)).max(5).default([]),
  ctaText: z.string().trim().min(1).max(36).default("Shop Now"),
  imageUrl: z
    .string()
    .trim()
    .max(2048)
    .refine((v) => !v || /^https?:\/\//i.test(v), "Image URL must start with http:// or https://")
    .default(""),
  accentColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Accent color must be a 6-digit hex code")
    .default("#D7FF00"),
  templateId: z.string().refine(isValidTemplateId, "Unsupported template id"),
  ratio: z.string().refine(isValidAspectRatio, "Unsupported aspect ratio"),
});
