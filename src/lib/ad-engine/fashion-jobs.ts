import { qwenRequest, videoBackend, type VideoBackend } from "./qwen-video";
import { creditsPerSecond } from "./product-scene";
import { auth } from "@clerk/nextjs/server";
import { ensureUserGenerationAccount } from "@/lib/db";
import { setup, rows } from "@/lib/ads/storage";
import { endpoint, fashionInput, fashionSchema } from "@/lib/ad-engine/fashion";
import { uploadToR2 } from "@/lib/r2";
import { assertPublicHostnameDns } from "@/lib/ad-engine/ssrf";

const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
const ready = () =>
  (process.env.R2_ENDPOINT ||
    process.env.NOVA_CF_R2_ENDPOINT ||
    process.env.CLOUDFLARE_R2_ENDPOINT) &&
  process.env.R2_PUBLIC_URL &&
  process.env.R2_BUCKET &&
  process.env.R2_ACCESS_KEY_ID &&
  process.env.R2_SECRET_ACCESS_KEY;
async function initialize() {
  await setup();
  await rows(
    "CREATE TABLE IF NOT EXISTS nova_fashion(id TEXT PRIMARY KEY,owner TEXT NOT NULL,wallet TEXT NOT NULL,cost INTEGER NOT NULL,state TEXT NOT NULL,spec TEXT NOT NULL,remote TEXT,url TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP)",
  );
  await rows(`CREATE TRIGGER IF NOT EXISTS nova_fashion_save AFTER UPDATE OF state ON nova_fashion WHEN NEW.state='done' AND OLD.state='queued' BEGIN
 INSERT INTO ad_creatives(id,user_id,title,template_id,ratio,status,payload_json,r2_mp4_url,r2_thumb_url)
 VALUES(NEW.id,NEW.owner,json_extract(NEW.spec,'$.mode')||' · '||json_extract(NEW.spec,'$.product.productTitle'),json_extract(NEW.spec,'$.product.templateId'),json_extract(NEW.spec,'$.product.ratio'),'rendered',json_set(json_extract(NEW.spec,'$.product'),'$.imageUrl',json_extract(NEW.spec,'$.photos[0]')),NEW.url,json_extract(NEW.spec,'$.photos[0]'));
 END`);
  // The debit and the reservation are a single SQLite statement, including under retries.
  await rows(`CREATE TRIGGER IF NOT EXISTS nova_fashion_charge AFTER INSERT ON nova_fashion BEGIN
 UPDATE users SET credits=credits-NEW.cost WHERE id=NEW.wallet AND credits>=NEW.cost;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'fashion_balance') END;
 END`);
  await rows(`CREATE TRIGGER IF NOT EXISTS nova_fashion_refund AFTER UPDATE OF state ON nova_fashion WHEN NEW.state='failed' AND OLD.state IN ('sending','queued') BEGIN
 UPDATE users SET credits=credits+NEW.cost WHERE id=NEW.wallet;
 END`);
}
let initialized: Promise<void> | undefined;
function init() {
  return (initialized ??= initialize().catch((e) => {
    initialized = undefined;
    throw e;
  }));
}
const find = async (owner: string, id: string) =>
  (
    await rows("SELECT * FROM nova_fashion WHERE id=? AND owner=?", id, owner)
  )[0];
const reasons: Record<string, string> = {
  provider_balance:
    "O serviço de vídeo da NOVA está sem saldo. A equipe precisa regularizar o serviço.",
  provider_access: "A NOVA não conseguiu autorização do serviço de vídeo.",
  limited: "O serviço de vídeo está no limite de pedidos. Tente mais tarde.",
  reference: "Confira se as fotos abrem publicamente e se o formato é aceito.",
  moderation:
    "O serviço de vídeo recusou o conteúdo. Revise as referências e a descrição.",
  invalid: "O gerador recusou os parâmetros deste vídeo.",
  unavailable: "O serviço de vídeo está temporariamente indisponível.",
  interrupted: "A NOVA não conseguiu confirmar o envio do pedido.",
  output: "O gerador não entregou um MP4 válido.",
};
export function classifyFailure(status: number, body: string) {
  if (
    status === 402 ||
    /exhausted balance|insufficient (funds|credits|balance)|out of credits|balance is depleted|top up your balance/i.test(
      body,
    )
  )
    return "provider_balance";
  if (status === 429) return "limited";
  if (/content.policy|safety.check|moderation|sensitive.content/i.test(body))
    return "moderation";
  if (status === 401 || status === 403) return "provider_access";
  if (
    /image.*(invalid|failed|download)|failed to (fetch|download)|invalid.image/i.test(
      body,
    )
  )
    return "reference";
  if (status === 400 || status === 422) return "invalid";
  return "unavailable";
}
const view = (job: Record<string, unknown>, available?: boolean) =>
  Response.json({
    available,
    id: job.id,
    state: job.state,
    url: job.url,
    cost: job.cost,
    reason:
      job.state === "failed"
        ? reasons[JSON.parse(String(job.spec)).failure]
        : undefined,
  });
const provider = (url: string, body?: unknown) =>
  fetch(url, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Key " + (process.env.FAL_KEY || process.env.FAL_API_KEY),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
async function refund(
  owner: string,
  id: string,
  failure = "output",
  status = 0,
) {
  await rows(
    "UPDATE nova_fashion SET state='failed',spec=json_set(spec,'$.failure',?,'$.providerStatus',?) WHERE owner=? AND id=? AND state IN ('queued','sending')",
    failure,
    status,
    owner,
    id,
  );
  return view(await find(owner, id));
}
export async function submitFashion(req: Request) {
  const { userId: owner } = await auth();
  if (!owner) return error("Entre na NOVA.", 401);
  if (
    req.headers.get("sec-fetch-site") === "cross-site" ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return error("Pedido inválido.", 403);
  const backend = await videoBackend(owner);
  if (!backend || !ready())
    return error("Geração indisponível. Nenhum crédito reservado.", 503);
  const parsed = fashionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return error("Confira produto, fotos HTTPS e autorização de uso.");
  const r = parsed.data;
  if (r.product.ratio !== "9:16") return error("Use o formato vertical 9:16.");
  await init();
  const previous = await find(owner, r.id);
  if (previous) return view(previous);
  try {
    await Promise.all(
      r.photos.map((v) => assertPublicHostnameDns(new URL(v).hostname)),
    );
  } catch {
    return error("Use fotos públicas da peça.");
  }
  const wallet = await ensureUserGenerationAccount(owner);
  const cost = r.seconds * creditsPerSecond;
  if (wallet.credits < cost)
    return error(
      "Saldo insuficiente. São necessários " + cost + " créditos.",
      402,
    );
  try {
    const inserted = await rows(
      "INSERT INTO nova_fashion(id,owner,wallet,cost,state,spec) SELECT ?,?,?,?,'sending',? WHERE NOT EXISTS(SELECT 1 FROM nova_fashion WHERE owner=? AND state IN ('sending','queued')) ON CONFLICT(id) DO NOTHING RETURNING id",
      r.id,
      owner,
      wallet.id,
      cost,
      JSON.stringify({ ...r, backend }),
      owner,
    );
    if (!inserted.length)
      return error(
        "Há um vídeo em andamento. Consulte o andamento antes de gerar outro.",
        409,
      );
  } catch (e) {
    if (String(e).includes("fashion_balance"))
      return error("Saldo insuficiente.", 402);
    throw e;
  }
  try {
    const response =
      backend === "fal"
        ? await provider(endpoint, fashionInput(r))
        : await qwenRequest(backend, r);
    if (!response.ok)
      return refund(
        owner,
        r.id,
        classifyFailure(response.status, await response.text()),
        response.status,
      );
    const data = await response.json();
    const request_id =
      backend === "fal" ? data.request_id : data.output?.task_id;
    if (!/^[a-zA-Z0-9_-]{5,150}$/.test(request_id || ""))
      return refund(owner, r.id, "interrupted");
    await rows(
      "UPDATE nova_fashion SET remote=?,state='queued' WHERE id=? AND owner=? AND state='sending'",
      request_id,
      r.id,
      owner,
    );
    return view(await find(owner, r.id));
  } catch {
    return refund(owner, r.id, "interrupted");
  }
}
async function finish(job: Record<string, unknown>) {
  const owner = String(job.owner),
    id = String(job.id);
  const backend: VideoBackend = JSON.parse(String(job.spec)).backend ?? "fal";
  let file: string | undefined;
  if (backend !== "fal") {
    const response = await qwenRequest(backend, String(job.remote));
    if (!response.ok) {
      if ([400, 401, 402, 403, 404, 422].includes(response.status))
        return refund(
          owner,
          id,
          classifyFailure(response.status, await response.text()),
          response.status,
        );
      return;
    }
    const { output } = await response.json();
    if (["FAILED", "CANCELED", "UNKNOWN"].includes(output?.task_status))
      return refund(
        owner,
        id,
        classifyFailure(422, JSON.stringify(output)),
        response.status,
      );
    if (output?.task_status !== "SUCCEEDED") return;
    file = output.video_url;
  } else {
    const base =
      "https://queue.fal.run/alibaba/happy-wan/requests/" + job.remote;
    const status = await provider(base + "/status");
    if (!status.ok) return;
    const info = await status.json();
    if (info.status === "FAILED" || info.error)
      return refund(
        owner,
        id,
        classifyFailure(422, JSON.stringify(info.error ?? "")),
        status.status,
      );
    if (info.status !== "COMPLETED") return;
    const res = await provider(base);
    if ([400, 401, 402, 403, 422].includes(res.status))
      return refund(
        owner,
        id,
        classifyFailure(res.status, await res.text()),
        res.status,
      );
    if (!res.ok) return;
    file = (await res.json()).video?.url;
  }
  if (!file) return refund(owner, id);
  const url = new URL(file);
  const allowed =
    backend === "fal"
      ? /(^|\.)fal\.media$/
      : /(^|\.)(aliyuncs\.com|qwencloudapi\.com|alicdn\.com|alcasset\.com)$/;
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    !allowed.test(url.hostname)
  )
    return refund(owner, id);
  const media = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(45000),
  });
  if (!media.ok) return;
  if (Number(media.headers.get("content-length")) > 100000000)
    return refund(owner, id);
  if (!media.body) return refund(owner, id);
  const reader = media.body.getReader(),
    chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > 100000000) {
      await reader.cancel();
      return refund(owner, id);
    }
    chunks.push(value);
  }
  const buffer = Buffer.concat(chunks);
  if (buffer.toString("ascii", 4, 8) !== "ftyp") return refund(owner, id);
  const saved = await uploadToR2("fashion/" + id + ".mp4", buffer, "video/mp4");
  await rows(
    "UPDATE nova_fashion SET state='done',url=? WHERE owner=? AND id=? AND state='queued'",
    saved,
    owner,
    id,
  );
}
async function advance(job: Record<string, unknown>) {
  const owner = String(job.owner);
  if (job.state === "queued" || job.state === "sending") {
    try {
      if (job.remote) await finish(job);
    } catch {
      /* A temporary outage must not enqueue a second video. */
    }
    await rows(
      "UPDATE nova_fashion SET state='failed' WHERE owner=? AND id=? AND ((state='sending' AND created<datetime('now','-5 minutes')) OR (state='queued' AND created<datetime('now','-6 hours')))",
      owner,
      job.id,
    );
  }
}
export async function drainFashion() {
  await init();
  const pending = await rows(
    "SELECT * FROM nova_fashion WHERE state IN ('sending','queued') ORDER BY created LIMIT 3",
  );
  await Promise.allSettled(pending.map(advance));
}
export async function readFashion(req: Request) {
  const { userId: owner } = await auth();
  if (!owner) return error("Entre na NOVA.", 401);
  await init();
  const id = new URL(req.url).searchParams.get("id");
  const job = id
    ? await find(owner, id)
    : (
        await rows(
          "SELECT * FROM nova_fashion WHERE owner=? ORDER BY rowid DESC LIMIT 1",
          owner,
        )
      )[0];
  const available = Boolean(ready() && (await videoBackend(owner)));
  if (!job) return Response.json({ state: "idle", available });
  if (job.state === "queued" || job.state === "sending") {
    await advance(job);
    return view(await find(owner, String(job.id)), available);
  }
  return view(job, available);
}
