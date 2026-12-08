import { NextResponse } from "next/server";
import { z } from "zod";
import { safeEqual } from "@/lib/ad-engine/crypto";
import { sendViaNovaMail } from "@/lib/ad-engine/novamail";
import {
  buildUnsubscribeUrl,
  enrichNextProspects,
  ensureProspectorSchema,
  getProspectorSettings,
  getSesHealth,
  getStatusCounts,
  importPreverifiedProspects,
  runProspectorSendBatch,
  updateProspectorSettings,
} from "@/lib/ad-engine/prospector";
import { buildNovaProspectEmail } from "@/lib/ad-engine/prospector-email";
import { isD1Configured } from "@/lib/ad-engine/schema";
import { d1Rows, queryD1 } from "@/lib/db";

export const runtime = "nodejs";
export const maxDuration = 60;

function isAuthorized(req: Request): boolean {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret) return false;
  const h = (req.headers.get("authorization") || "").trim();
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m?.[1]) return false;
  return safeEqual(m[1].trim(), secret);
}

const importSchema = z.object({
  items: z
    .array(
      z.object({
        domain: z.string().trim().min(3).max(180),
        email: z.string().trim().min(5).max(180),
        company: z.string().trim().max(120).optional(),
        country: z.string().trim().max(6).optional(),
        niche: z.string().trim().max(60).optional(),
        source: z.string().trim().max(40).optional(),
      }),
    )
    .max(100),
});

const settingsSchema = z.object({
  sending_enabled: z.boolean().optional(),
  brake_tripped: z.boolean().optional(),
  brake_reason: z.string().max(240).optional(),
  warmup_start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  daily_initial_cap: z.number().int().min(1).max(500).optional(),
  daily_weekly_step: z.number().int().min(0).max(200).optional(),
  daily_max_cap: z.number().int().min(1).max(1000).optional(),
  from_name: z.string().trim().min(1).max(80).optional(),
  from_email: z.string().trim().email().max(140).optional(),
  reply_to: z.string().trim().email().max(140).optional(),
  postal_address: z.string().max(240).optional(),
});

const testEmailSchema = z.object({
  to: z.string().trim().email(),
  domain: z.string().trim().max(120).optional().default("novaemail.online"),
  company: z.string().trim().max(80).optional().default("NovaMail"),
  score: z.number().int().min(0).max(100).optional().default(94),
  step: z.number().int().min(0).max(3).optional().default(0),
  fromOverride: z.string().trim().max(160).optional(),
});

export async function GET(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isD1Configured()) {
    return NextResponse.json({ error: "D1 database not configured." }, { status: 503 });
  }

  try {
    await ensureProspectorSchema();
    const settings = await getProspectorSettings();
    const [counts, health, supRes] = await Promise.all([
      getStatusCounts(),
      getSesHealth(settings),
      queryD1(`SELECT COUNT(*) AS n FROM nova_prospect_suppressions`, []),
    ]);

    return NextResponse.json({
      ok: true,
      counts,
      suppressions: Number(d1Rows(supRes)[0]?.n ?? 0),
      hasPostal: Boolean(settings.postal_address.trim()),
      novamailConfigured: Boolean((process.env.NOVAMAIL_API_KEY || "").trim()),
      webhookConfigured: Boolean((process.env.NOVAMAIL_WEBHOOK_SECRET || "").trim()),
      settings: {
        sending_enabled: settings.sending_enabled === 1,
        brake_tripped: settings.brake_tripped === 1,
        brake_reason: settings.brake_reason,
        warmup_start_date: settings.warmup_start_date,
        daily_initial_cap: settings.daily_initial_cap,
        daily_weekly_step: settings.daily_weekly_step,
        daily_max_cap: settings.daily_max_cap,
        from_name: settings.from_name,
        from_email: settings.from_email,
        reply_to: settings.reply_to,
        postal_address: settings.postal_address,
      },
      health,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load prospector status.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isD1Configured()) {
    return NextResponse.json({ error: "D1 database not configured." }, { status: 503 });
  }

  const sp = new URL(req.url).searchParams;
  const mode = (sp.get("mode") || "send").toLowerCase();

  try {
    if (mode === "import") {
      const body = await req.json().catch(() => null);
      const parsed = importSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid import body." },
          { status: 400 },
        );
      }
      const res = await importPreverifiedProspects(parsed.data.items);
      return NextResponse.json({ ok: true, ...res });
    }

    if (mode === "enrich") {
      const limit = Number.parseInt(sp.get("limit") || "3", 10);
      const res = await enrichNextProspects(Number.isFinite(limit) ? limit : 3);
      return NextResponse.json({ ok: true, ...res });
    }

    if (mode === "settings") {
      const body = await req.json().catch(() => null);
      const parsed = settingsSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid settings payload." },
          { status: 400 },
        );
      }
      const updated = await updateProspectorSettings(parsed.data);
      const health = await getSesHealth(updated);
      return NextResponse.json({
        ok: true,
        settings: {
          ...updated,
          sending_enabled: updated.sending_enabled === 1,
          brake_tripped: updated.brake_tripped === 1,
        },
        health,
      });
    }

    if (mode === "test-email") {
      const body = await req.json().catch(() => null);
      const parsed = testEmailSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid test-email payload." },
          { status: 400 },
        );
      }
      const apiKey = (process.env.NOVAMAIL_API_KEY || "").trim();
      if (!apiKey) {
        return NextResponse.json({ error: "NOVAMAIL_API_KEY not configured." }, { status: 503 });
      }
      const settings = await getProspectorSettings();
      const s = parsed.data.score;
      const grade = s >= 90 ? "A+" : s >= 82 ? "A" : s >= 74 ? "B+" : s >= 65 ? "B" : "C";
      const unsubUrl = buildUnsubscribeUrl(parsed.data.to, "test_preview");
      const rendered = buildNovaProspectEmail({
        prospect: {
          domain: parsed.data.domain,
          company: parsed.data.company,
          email: parsed.data.to,
          platform: "Shopify",
          score: s,
          grade,
          priceLabel: "$49",
          imageCount: 4,
          hasPixel: true,
          gaps: ["Visible price / offer anchor", "Product / Offer JSON-LD schema"],
        },
        step: parsed.data.step,
        senderName: `${settings.from_name} team`,
        postalAddress: settings.postal_address,
        unsubscribeUrl: unsubUrl,
      });
      const from = parsed.data.fromOverride || `${settings.from_name} <${settings.from_email}>`;
      const result = await sendViaNovaMail({
        apiKey,
        from,
        to: parsed.data.to,
        replyTo: settings.reply_to,
        subject: `[TEST PREVIEW] ${rendered.subject}`,
        html: rendered.html,
        text: rendered.text,
        tags: [{ name: "brand", value: "nova-test" }],
      });
      return NextResponse.json({ ok: result.sent, from, ...result }, { status: result.sent ? 200 : 502 });
    }

    // Default: send round
    const dryRun = sp.get("dryRun") === "true" || sp.get("dry_run") === "true";
    const ignoreWindow = sp.get("ignoreWindow") === "true";
    const maxRaw = Number.parseInt(sp.get("max") || "10", 10);
    const out = await runProspectorSendBatch({
      dryRun,
      ignoreWindow,
      max: Number.isFinite(maxRaw) ? maxRaw : 10,
    });
    return NextResponse.json({ ok: true, dryRun, ...out });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Prospector error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
