import { NextResponse } from "next/server";
import { makeId } from "@/lib/ad-engine/crypto";
import { verifyNovaMailWebhookRequest } from "@/lib/ad-engine/novamail";
import {
  ensureProspectorSchema,
  getProspectorSettings,
  getSesHealth,
  suppressValue,
  tripSesBrakeIfNeeded,
} from "@/lib/ad-engine/prospector";
import { isD1Configured } from "@/lib/ad-engine/schema";
import { d1Rows, queryD1 } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function normalizeEventStatus(rawType: string): string | null {
  const t = rawType.toLowerCase();
  if (t.includes("complain")) return "complained";
  if (t.includes("bounce")) return "bounced";
  if (t.includes("delay")) return "delayed";
  if (t.includes("click")) return "clicked";
  if (t.includes("open")) return "opened";
  if (t.includes("deliver")) return "delivered";
  if (t.includes("fail")) return "failed";
  return null;
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  const check = verifyNovaMailWebhookRequest(rawBody, req.headers);
  if (!check.configured) {
    return NextResponse.json({ error: "Webhook secret not configured." }, { status: 503 });
  }
  if (!check.ok) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }
  if (!isD1Configured()) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const eventType = String(body.type ?? body.event ?? "");
  const status = normalizeEventStatus(eventType);
  if (!status) {
    return NextResponse.json({ ok: true, ignored: eventType });
  }

  const data = (
    body.data && typeof body.data === "object" ? body.data : body
  ) as Record<string, unknown>;
  const messageId = String(data.email_id ?? data.message_id ?? data.id ?? "").trim();
  const toRaw = Array.isArray(data.to) ? data.to[0] : (data.to ?? data.email ?? "");
  const toEmail = String(toRaw ?? "").trim().toLowerCase();
  const eventId = String(
    body.id ?? req.headers.get("webhook-id") ?? `${messageId}:${status}:${toEmail}`,
  ).slice(0, 160);

  await ensureProspectorSchema();

  if (eventId) {
    const existing = await queryD1(
      `SELECT id FROM nova_webhook_events WHERE external_event_id = ? LIMIT 1`,
      [eventId],
    );
    if (d1Rows(existing).length > 0) {
      return NextResponse.json({ ok: true, duplicate: true });
    }
    await queryD1(
      `INSERT OR IGNORE INTO nova_webhook_events (id, provider, external_event_id, event_type)
       VALUES (?, 'novamail', ?, ?)`,
      [makeId("whk"), eventId, eventType.slice(0, 80)],
    );
  }

  if (messageId) {
    await queryD1(
      `UPDATE nova_prospect_emails SET status = ?, last_event_at = datetime('now')
       WHERE provider_message_id = ?`,
      [status, messageId],
    );
  } else if (toEmail) {
    await queryD1(
      `UPDATE nova_prospect_emails SET status = ?, last_event_at = datetime('now')
       WHERE id = (SELECT id FROM nova_prospect_emails WHERE to_email = ? ORDER BY sent_at DESC LIMIT 1)`,
      [status, toEmail],
    );
  }

  if ((status === "bounced" || status === "complained") && toEmail) {
    await suppressValue(toEmail, "email", `novamail_${status}`);
    const settings = await getProspectorSettings();
    const health = await getSesHealth(settings);
    await tripSesBrakeIfNeeded(health);
  }

  return NextResponse.json({ ok: true, status });
}
