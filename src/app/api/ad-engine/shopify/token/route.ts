import { auth } from "@clerk/nextjs/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { decryptToken, encryptToken } from "@/lib/ad-engine/crypto";
import { rows, setup } from "@/lib/ads/storage";
import { isD1Configured } from "@/lib/ad-engine/schema";
import { novaOrigin } from "@/lib/ads/origin";

export const maxDuration = 55;
const reply = (data: object, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
async function user() {
  const { userId } = await auth();
  if (!userId) throw new Problem(401, "Entre novamente na NOVA.");
  if (!isD1Configured()) throw new Problem(503, "Armazenamento indisponível.");
  await setup();
  return userId;
}
function failure(e: unknown) {
  return e instanceof Problem
    ? reply({ error: e.message }, e.status)
    : reply(
        { error: "Não foi possível sincronizar a loja. Tente novamente." },
        502,
      );
}
function domain(input: string) {
  const value = input.trim().toLowerCase();
  const slug = value.match(
    /^(?:https:\/\/)?admin\.shopify\.com\/store\/([a-z0-9-]+)(?:[/?#].*)?$/,
  )?.[1];
  const host = slug
    ? slug + ".myshopify.com"
    : value.match(
        /^(?:https:\/\/)?([a-z0-9-]+\.myshopify\.com)(?:[/?#].*)?$/,
      )?.[1];
  if (
    !host ||
    !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/.test(host)
  )
    throw new Problem(
      400,
      "Use loja.myshopify.com ou admin.shopify.com/store/loja.",
    );
  return host;
}
const hash = (...parts: string[]) =>
  createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 32);
const body = z.object({
  action: z.enum(["connect", "sync", "orders", "disconnect"]),
  shop: z.string().max(1024),
  cursor: z.string().max(2048).optional(),
  token: z
    .string()
    .trim()
    .min(10)
    .max(1024)
    .regex(/^[!-~]+$/)
    .optional(),
});
const catalog = `query NovaCatalog($after:String){
 shop { myshopifyDomain }
 products(first:50, after:$after,query:"status:active"){
 pageInfo{hasNextPage endCursor}
 nodes{id title handle onlineStoreUrl vendor description featuredImage{url} priceRangeV2{minVariantPrice{amount currencyCode}}}
 }}`;
const orders = `query NovaOrders($after:String){
 orders(first:50, after:$after,query:"financial_status:paid",sortKey:CREATED_AT,reverse:true){
 pageInfo{hasNextPage endCursor}
 nodes{id test processedAt displayFinancialStatus totalPriceSet{shopMoney{amount currencyCode}}
 customerJourneySummary{firstVisit{landingPage} lastVisit{landingPage}}}
 }}`;
const money = z.object({
  amount: z.string(),
  currencyCode: z.string().regex(/^[A-Z]{3}$/),
});
const product = z.object({
  id: z.string(),
  title: z.string(),
  handle: z.string(),
  onlineStoreUrl: z.string().nullish(),
  vendor: z.string().nullish(),
  description: z.string().nullish(),
  featuredImage: z.object({ url: z.string() }).nullish(),
  priceRangeV2: z.object({ minVariantPrice: money }),
});
const visit = z.object({ landingPage: z.string().nullish() }).nullish();
const order = z.object({
  id: z.string(),
  test: z.boolean(),
  processedAt: z.iso.datetime({ offset: true }),
  displayFinancialStatus: z.string(),
  totalPriceSet: z.object({ shopMoney: money }),
  customerJourneySummary: z
    .object({ firstVisit: visit, lastVisit: visit })
    .nullish(),
});
function landing(value?: string | null) {
  try {
    return z.uuid().safeParse(new URL(value || "").searchParams.get("nova_id"))
      .data;
  } catch {
    return undefined;
  }
}
async function page(
  shop: string,
  token: string,
  sales: boolean,
  after: string | null,
) {
  const res = await fetch(
    "https://" + shop + "/admin/api/2026-10/graphql.json",
    {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": token,
      },
      body: JSON.stringify({
        query: sales ? orders : catalog,
        variables: { after },
      }),
      signal: AbortSignal.timeout(12000),
    },
  );
  if (res.status === 401)
    throw new Problem(
      401,
      "Token inválido ou expirado. Gere outro na Shopify e reconecte a loja.",
    );
  if (res.status === 429)
    throw new Problem(
      429,
      "Limite temporário da Shopify. Tente novamente em alguns minutos.",
    );
  const json = await res.json().catch(() => null);
  if (
    res.status === 403 ||
    json?.errors?.some(
      (e: { extensions?: { code?: string } }) =>
        e.extensions?.code === "ACCESS_DENIED",
    )
  )
    throw new Problem(
      403,
      sales
        ? "Confira read_orders e o acesso aos dados de jornada do cliente no app da Shopify."
        : "O app precisa da permissão read_products para importar o catálogo.",
    );
  if (!res.ok || json?.errors?.length || !json?.data)
    throw new Problem(
      502,
      "A Shopify não confirmou a consulta. Confira a loja e tente novamente.",
    );
  if (!sales && domain(json.data.shop.myshopifyDomain) !== shop)
    throw new Problem(400, "O endereço não corresponde à loja do token.");
  return z
    .object({
      nodes: z.array(z.unknown()),
      pageInfo: z.object({
        hasNextPage: z.boolean(),
        endCursor: z.string().nullable(),
      }),
    })
    .parse(json.data[sales ? "orders" : "products"]);
}

export async function GET() {
  try {
    const owner = await user();
    return reply({
      stores: await rows(
        "SELECT shop_domain,last_sync_at FROM ad_stores WHERE provider='shopify_token' AND user_id=? ORDER BY last_sync_at DESC",
        owner,
      ),
    });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(req: Request) {
  try {
    if (
      !req.headers.get("content-type")?.startsWith("application/json") ||
      req.headers.get("sec-fetch-site") === "cross-site" ||
      (req.headers.has("origin") &&
        req.headers.get("origin") !== novaOrigin(req))
    )
      return reply({ error: "Origem inválida." }, 403);
    const owner = await user();
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
      return reply(
        { error: "Confira o endereço e o token de acesso da Admin API." },
        400,
      );
    const { action, token: provided } = parsed.data;
    const shop = domain(parsed.data.shop);
    const id = "shpt_" + hash(owner, shop);
    const [existing] = await rows(
      "SELECT access_token_enc FROM ad_stores WHERE id=? AND user_id=? AND provider='shopify_token'",
      id,
      owner,
    );
    if (action !== "connect" && !existing)
      return reply({ error: "Loja não conectada." }, 404);
    if (action === "disconnect") {
      await rows(
        "DELETE FROM ad_stores WHERE id=? AND user_id=? AND provider='shopify_token'",
        id,
        owner,
      );
      return reply({ ok: true });
    }
    const token =
      action === "connect"
        ? provided
        : decryptToken(String(existing.access_token_enc));
    if (!token)
      return reply({ error: "Informe o token de acesso da Admin API." }, 400);
    const sales = action === "orders";
    let count = 0,
      after: string | null =
        action === "connect" ? null : parsed.data.cursor || null;
    const deadline = Date.now() + 28000;
    for (let i = 0; i < 10; i++) {
      const data = await page(shop, token, sales, after);
      if (sales) {
        const batch = [];
        for (const raw of data.nodes) {
          const o = order.parse(raw),
            journey = o.customerJourneySummary;
          const target =
            landing(journey?.lastVisit?.landingPage) ||
            landing(journey?.firstVisit?.landingPage);
          const number = o.id.match(/^gid:\/\/shopify\/Order\/(\d+)$/)?.[1];
          const m = o.totalPriceSet.shopMoney;
          if (
            !o.test &&
            o.displayFinancialStatus === "PAID" &&
            number &&
            target &&
            Number(m.amount) > 0 &&
            Number.isFinite(Number(m.amount))
          )
            batch.push([
              shop + "/" + number,
              target,
              Number(m.amount),
              m.currencyCode,
              o.processedAt,
            ]);
        }
        if (batch.length)
          count += (
            await rows(
              `INSERT OR IGNORE INTO nova_sales(source,event,id,amount,currency,created)
 SELECT 'shopify',json_extract(j.value,'$[0]'),a.id,json_extract(j.value,'$[2]'),json_extract(j.value,'$[3]'),datetime(json_extract(j.value,'$[4]'))
 FROM json_each(?) j JOIN nova_ads a ON json_extract(j.value,'$[1]')=a.id WHERE a.owner=? RETURNING event`,
              JSON.stringify(batch),
              owner,
            )
          ).length;
      } else {
        const batch = data.nodes.map((raw) => {
          const p = product.parse(raw),
            m = p.priceRangeV2.minVariantPrice;
          const label = new Intl.NumberFormat(
            m.currencyCode === "BRL" ? "pt-BR" : "en-US",
            { style: "currency", currency: m.currencyCode },
          ).format(Number(m.amount));
          return [
            "prd_" + hash(id, p.id),
            p.onlineStoreUrl?.startsWith("https://")
              ? p.onlineStoreUrl
              : "https://" + shop + "/products/" + encodeURIComponent(p.handle),
            p.title.slice(0, 120),
            (p.vendor || shop).slice(0, 60),
            (p.description || "").replace(/\s+/g, " ").trim().slice(0, 360),
            label,
            p.featuredImage?.url || "",
          ];
        });
        if (batch.length)
          await rows(
            `INSERT INTO ad_products(id,user_id,store_id,domain,source_url,title,brand_name,description,price_label,image_url,platform,readiness_score)
 SELECT json_extract(value,'$[0]'),?,?,?,json_extract(value,'$[1]'),json_extract(value,'$[2]'),json_extract(value,'$[3]'),json_extract(value,'$[4]'),json_extract(value,'$[5]'),json_extract(value,'$[6]'),'Shopify',CASE WHEN json_extract(value,'$[6]')='' THEN 60 ELSE 90 END FROM json_each(?) WHERE true
 ON CONFLICT(id) DO UPDATE SET title=excluded.title,source_url=excluded.source_url,brand_name=excluded.brand_name,description=excluded.description,price_label=excluded.price_label,image_url=excluded.image_url,readiness_score=excluded.readiness_score WHERE ad_products.user_id=excluded.user_id`,
            owner,
            id,
            shop,
            JSON.stringify(batch),
          );
        count += batch.length;
      }
      if (!data.pageInfo.hasNextPage || i === 9 || Date.now() > deadline) {
        if (action === "connect") {
          const enc = encryptToken(token);
          if (!enc) throw Error();
          await rows(
            `INSERT INTO ad_stores(id,user_id,provider,shop_domain,access_token_enc,last_sync_at) VALUES(?,?,'shopify_token',?,?,CURRENT_TIMESTAMP)
 ON CONFLICT(id) DO UPDATE SET access_token_enc=excluded.access_token_enc,last_sync_at=CURRENT_TIMESTAMP WHERE ad_stores.user_id=excluded.user_id`,
            id,
            owner,
            shop,
            enc,
          );
        } else if (!sales)
          await rows(
            "UPDATE ad_stores SET last_sync_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?",
            id,
            owner,
          );
        return reply({
          ok: true,
          count,
          more: data.pageInfo.hasNextPage,
          cursor: data.pageInfo.hasNextPage ? data.pageInfo.endCursor : null,
          shop,
        });
      }
      after = data.pageInfo.endCursor;
      if (!after) throw Error();
    }
    throw Error();
  } catch (e) {
    return failure(e);
  }
}
