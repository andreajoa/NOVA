import { z } from "zod";
import { decryptToken, safeEqual, signHmacHex } from "@/lib/ad-engine/crypto";
import { rows, setup } from "@/lib/ads/storage";
const event = z.object({
  source: z.enum(["flownexa", "novamail"]),
  event: z.string().regex(/^[\w-]{1,100}$/),
  nova_id: z.uuid(),
  amount: z.number().positive().max(1e8),
  currency: z.string().regex(/^[A-Z]{3}$/),
});
export async function POST(req: Request) {
  const ts = req.headers.get("x-nova-time") || "";
  if (!/^\d{10}$/.test(ts) || Math.abs(Date.now() / 1000 - Number(ts)) > 300)
    return new Response(null, { status: 401 });
  const body = await req.text();
  if (body.length > 2048) return new Response(null, { status: 413 });
  const parsed = event.safeParse(
    await Promise.resolve()
      .then(() => JSON.parse(body))
      .catch(() => null),
  );
  if (!parsed.success) return new Response(null, { status: 400 });
  const e = parsed.data;
  await setup();
  const [row] = await rows(
    "SELECT secret FROM nova_channels c JOIN nova_ads a ON a.owner=c.owner WHERE a.id=? AND channel=?",
    e.nova_id,
    e.source,
  );
  const key = decryptToken(String(row?.secret || ""));
  if (
    !key ||
    !safeEqual(
      signHmacHex(ts + "." + body, key),
      req.headers.get("x-nova-signature") || "",
    )
  )
    return new Response(null, { status: 401 });
  await rows(
    "INSERT OR IGNORE INTO nova_sales(source,event,id,amount,currency) VALUES(?,?,?,?,?)",
    e.source,
    e.event,
    e.nova_id,
    e.amount,
    e.currency,
  );
  return Response.json({ ok: true });
}
