import crypto from "node:crypto";

export const DEFAULT_NOVAMAIL_API_URL = "https://api.novamail.nexaclouds.online";

export interface NovaMailSendInput {
  apiUrl?: string;
  apiKey: string;
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
  headers?: Record<string, string>;
  tags?: Array<{ name: string; value: string }>;
}

export interface NovaMailSendResult {
  sent: boolean;
  statusCode?: number;
  id?: string;
  error?: string;
}

export async function sendViaNovaMail(input: NovaMailSendInput): Promise<NovaMailSendResult> {
  const baseUrl = (input.apiUrl || process.env.NOVAMAIL_API_URL || DEFAULT_NOVAMAIL_API_URL).replace(/\/+$/, "");
  const apiKey = input.apiKey.trim();
  if (!apiKey) {
    return { sent: false, error: "NOVAMAIL_API_KEY not configured." };
  }

  const reqHeaders: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    "User-Agent": "NOVA-Prospector/2.0",
  };
  if (input.idempotencyKey) {
    reqHeaders["Idempotency-Key"] = input.idempotencyKey.slice(0, 180);
  }

  const payload: Record<string, unknown> = {
    from: input.from,
    to: [input.to],
    subject: input.subject,
    html: input.html,
    text: input.text,
  };
  if (input.replyTo) payload.reply_to = input.replyTo;
  if (input.headers && Object.keys(input.headers).length > 0) payload.headers = input.headers;
  if (input.tags && input.tags.length > 0) payload.tags = input.tags;

  try {
    const res = await fetch(`${baseUrl}/emails`, {
      method: "POST",
      headers: reqHeaders,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(14_000),
    });

    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as { id?: string; data?: { id?: string } };
      return {
        sent: true,
        statusCode: res.status,
        id: data.id ?? data.data?.id ?? "",
      };
    }

    const detail = (await res.text().catch(() => "")).slice(0, 260);
    return {
      sent: false,
      statusCode: res.status,
      error: `HTTP ${res.status}: ${detail || res.statusText}`,
    };
  } catch (err: unknown) {
    return {
      sent: false,
      statusCode: 0,
      error: err instanceof Error ? err.message : "network_error",
    };
  }
}

/**
 * Verifies Standard Webhooks / Svix HMAC-SHA256 signatures or exact Bearer token.
 * Fails closed when NOVAMAIL_WEBHOOK_SECRET is missing so unsigned events are never accepted.
 */
export function verifyNovaMailWebhookRequest(
  rawBody: string,
  headers: Headers,
  secretOverride?: string,
): { ok: boolean; configured: boolean } {
  const secret = (secretOverride ?? process.env.NOVAMAIL_WEBHOOK_SECRET ?? "").trim();
  if (!secret) return { ok: false, configured: false };

  const auth = headers.get("authorization") ?? "";
  if (auth.startsWith("Bearer ")) {
    const candidate = Buffer.from(auth.slice(7).trim(), "utf8");
    const expected = Buffer.from(secret, "utf8");
    if (candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected)) {
      return { ok: true, configured: true };
    }
  }

  const msgId = headers.get("webhook-id") ?? headers.get("svix-id") ?? "";
  const msgTs = headers.get("webhook-timestamp") ?? headers.get("svix-timestamp") ?? "";
  const sigHeader = headers.get("webhook-signature") ?? headers.get("svix-signature") ?? "";
  if (!msgId || !msgTs || !sigHeader) return { ok: false, configured: true };

  const tsNum = Number.parseInt(msgTs, 10);
  if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
    return { ok: false, configured: true };
  }

  const rawKey = secret.startsWith("whsec_")
    ? Buffer.from(secret.slice(6), "base64")
    : Buffer.from(secret, "utf8");
  const expectedB64 = crypto
    .createHmac("sha256", rawKey)
    .update(`${msgId}.${msgTs}.${rawBody}`)
    .digest("base64");
  const expectedBuf = Buffer.from(expectedB64, "utf8");

  for (const part of sigHeader.split(/\s+/)) {
    const val = part.includes(",") ? (part.split(",")[1] ?? "") : part;
    const candBuf = Buffer.from(val.trim(), "utf8");
    if (candBuf.length === expectedBuf.length && crypto.timingSafeEqual(candBuf, expectedBuf)) {
      return { ok: true, configured: true };
    }
  }
  return { ok: false, configured: true };
}
