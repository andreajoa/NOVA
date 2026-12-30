import { createHmac } from "node:crypto";
import { z } from "zod";
import { decryptToken, safeEqual } from "@/lib/ad-engine/crypto";
import { rows, setup } from "@/lib/ads/storage";
const order = z.object({
  type: z.literal("order.created"),
  created_at: z.iso.datetime({ offset: true }),
  data: z.object({
    order_id: z.union([z.string(), z.number()]),
    store_id: z.string().min(1),
    attributed_campaign: z.string().nullish(),
    total: z.number().positive().max(1e8),
    currency: z.string().regex(/^[A-Za-z]{3}$/),
  }),
});
export async function POST(req: Request) {
  const id = new URL(req.url).searchParams.get("campaign");
  const ts = req.headers.get("webhook-timestamp") || "",
    msg = req.headers.get("webhook-id");
  if (
    !z.uuid().safeParse(id).success ||
    !msg ||
    !/^\d{10}$/.test(ts) ||
    Math.abs(Date.now() / 1000 - Number(ts)) > 300
  )
    return new Response(null, { status: 401 });
  const raw = await req.text();
  if (raw.length > 131072) return new Response(null, { status: 413 });
  await setup();
  const [row] = await rows(
    "SELECT secret FROM nova_channels c JOIN nova_ads a ON a.owner=c.owner WHERE a.id=? AND channel=?",
    id,
    "mail:" + id,
  );
  const config = JSON.parse(decryptToken(String(row?.secret || "")) || "{}");
  if (!config.key) return new Response(null, { status: 401 });
  const signature =
    "v1," +
    createHmac("sha256", Buffer.from(config.key.slice(6), "base64"))
      .update(msg + "." + ts + "." + raw)
      .digest("base64");
  if (
    !(req.headers.get("webhook-signature") || "")
      .split(" ")
      .some((s) => safeEqual(s, signature))
  )
    return new Response(null, { status: 401 });
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (
    body?.type !== "order.created" ||
    body.data?.attributed_campaign !== config.broadcast
  )
    return Response.json({ ignored: true });
  const parsed = order.safeParse(body);
  if (!parsed.success) return new Response(null, { status: 400 });
  const { data, created_at } = parsed.data;
  const event = JSON.stringify([data.store_id, String(data.order_id)]);
  const inserted = await rows(
    `INSERT OR IGNORE INTO nova_sales(source,event,id,amount,currency,created)
 SELECT 'novamail',?,a.id,?,?,datetime(?) FROM nova_ads a WHERE a.id=? AND NOT EXISTS
 (SELECT 1 FROM nova_sales s JOIN nova_ads b ON b.id=s.id WHERE b.owner=a.owner AND s.source='novamail' AND s.event=?) RETURNING event`,
    event,
    data.total,
    data.currency.toUpperCase(),
    created_at,
    id,
    event,
  );
  return Response.json({ registered: !!inserted.length });
}
