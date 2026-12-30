import { auth } from "@clerk/nextjs/server";
import { z } from "zod";
import { scanStoreForMotionAds } from "@/lib/ad-engine/scanner";
import { mediaAdvice } from "@/lib/ad-engine/ai";
import { novaOrigin } from "@/lib/ads/origin";
import { rows, setup } from "@/lib/ads/storage";
import type { Metric } from "@/lib/ads/policy";
import type { StoreAdScanResult } from "@/lib/ad-engine/types";
export const maxDuration = 80;
const input = z.object({
  account: z
    .string()
    .regex(/^act_\d+$/)
    .optional(),
  goal: z.enum(["sale", "traffic", "lead", "booking", "whatsapp"]),
  urls: z
    .array(
      z
        .url()
        .regex(/^https:\/\//)
        .max(1600),
    )
    .max(3),
  daily: z.number().positive().max(1000000),
  currency: z.enum(["BRL", "USD", "EUR", "GBP", "CAD", "AUD"]),
  question: z.string().trim().min(2).max(600),
  history: z
    .array(
      z.object({ question: z.string().max(600), answer: z.string().max(1800) }),
    )
    .max(3),
});
const advice: Record<string, [string, string]> = {
  "hero-media": [
    "Foto do produto",
    "Mostre o produto em uso na primeira tela e defina a imagem de compartilhamento.",
  ],
  "hook-clarity": [
    "Título",
    "Diga o que vende e para quem no primeiro título.",
  ],
  "price-offer": [
    "Oferta",
    "Mostre o preço e a condição de compra perto do botão.",
  ],
  "structured-data": [
    "Dados do produto",
    "Inclua dados estruturados de produto com preço, moeda e disponibilidade.",
  ],
  "proof-cta": [
    "Confiança e ação",
    "Use um botão claro e informações verificáveis de entrega ou troca.",
  ],
  pixel: [
    "Medição",
    "Confira os eventos de conversão no Gerenciador de Eventos. O código pode carregar só após consentimento.",
  ],
};
function summary(s: StoreAdScanResult) {
  return {
    domain: s.domain,
    title: s.title.slice(0, 110),
    price: s.priceLabel,
    score: s.readinessScore,
    checks: s.pillars.map((p) => ({
      label: advice[p.id]?.[0] || p.label,
      score: p.score,
      max: p.maxScore,
      fix: p.status === "pass" ? "" : advice[p.id]?.[1],
    })),
  };
}
const requests = new Map<string, number>();
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response(null, { status: 401 });
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site" ||
    (req.headers.has("origin") && req.headers.get("origin") !== novaOrigin(req))
  )
    return new Response(null, { status: 403 });
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { error: "Confira a pergunta, o orçamento e os endereços HTTPS." },
      { status: 400 },
    );
  const now = Date.now();
  for (const [id, t] of requests) if (now - t > 3000) requests.delete(id);
  if (requests.has(userId))
    return Response.json(
      { error: "Aguarde alguns segundos para perguntar novamente." },
      { status: 429 },
    );
  requests.set(userId, now);
  const { account, urls, ...params } = parsed.data;
  let report = null;
  if (account) {
    await setup();
    const [row] = await rows(
      "SELECT data,checked FROM nova_reports WHERE owner=? AND account=?",
      userId,
      account,
    );
    if (row) {
      const { data, currency } = JSON.parse(String(row.data)) as {
        data: Metric[];
        currency: string;
      };
      const totals = data.reduce(
        (a, m) => ({
          spend: a.spend + m.spend,
          revenue: a.revenue + m.revenue,
          orders: a.orders + m.orders,
          clicks: a.clicks + m.clicks,
        }),
        { spend: 0, revenue: 0, orders: 0, clicks: 0 },
      );
      report = {
        ...totals,
        currency,
        checked: row.checked,
        roas: totals.spend
          ? Number((totals.revenue / totals.spend).toFixed(2))
          : null,
      };
    }
  }
  const sites = await Promise.all(
    urls.map(async (url) => {
      try {
        return summary(await scanStoreForMotionAds(url, "pt"));
      } catch {
        return null;
      }
    }),
  );
  const own = sites[0];
  const priorities =
    own?.checks
      .filter((c) => c.fix)
      .sort((a, b) => b.max - b.score - (a.max - a.score)) || [];
  const comparison = sites
    .slice(1)
    .map((site) =>
      site && own
        ? site.checks
            .filter((c, i) => c.score > own.checks[i]?.score)
            .map((c) => c.label)
        : [],
    );
  const ai = await mediaAdvice({ ...params, report, sites, comparison });
  const goal = {
    sale: "custo por compra e ROAS",
    traffic: "custo por clique",
    lead: "custo por cadastro",
    booking: "cliques e agendamentos confirmados",
    whatsapp: "cliques e conversas qualificadas",
  }[params.goal];
  const fallback = [
    report
      ? "Última consulta à Meta em " +
        report.checked +
        " UTC. Gasto de " +
        report.currency +
        " " +
        report.spend.toFixed(2) +
        ", " +
        report.orders +
        " compras e ROAS " +
        (report.roas ?? "indisponível") +
        "."
      : "Ainda não há relatório sincronizado para esta conta.",
    priorities[0]?.fix,
    "Compare dois títulos para o mesmo público, mantendo a mesma imagem e um orçamento total de " +
      params.currency +
      " " +
      params.daily +
      " por dia. Avalie " +
      goal +
      ".",
  ]
    .filter(Boolean)
    .join(" ");
  return Response.json(
    {
      sites,
      comparison,
      answer: ai || fallback,
      provider: ai ? "IA" : "Regras",
      report,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
