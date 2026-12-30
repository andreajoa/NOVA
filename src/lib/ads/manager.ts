import {renew,outcome} from "./optimize";
import { makeId } from "@/lib/ad-engine/crypto";
import { normalizeAndValidatePublicUrl } from "@/lib/ad-engine/ssrf";
import { meta, ProviderError, type State, type Config } from "./meta";
import { rows, Notice, log } from "./storage";
import { decision, type Metric } from "./policy";

export async function sync(owner: string, account: string) {
  const api = await meta(owner, account);
  const data = await api.insights();
  const currency = api.currency;
  await rows(
    "INSERT OR REPLACE INTO nova_reports VALUES(?,?,?,CURRENT_TIMESTAMP)",
    owner,
    account,
    JSON.stringify({ data, currency }),
  );
  await renew(owner,account,data);
  return data;
}
export async function manage(
  owner: string,
  id: string,
  command: "build" | "pause" | "stop" | "evaluate" | "apply",
  metrics?: Metric[],
  expected?: string,
) {
  const lock = makeId("lock");
  const [row] = await rows(
    "UPDATE nova_ads SET busy=?,updated=CURRENT_TIMESTAMP WHERE id=? AND owner=? AND (busy IS NULL OR updated<datetime('now','-10 minutes')) RETURNING *",
    lock,
    id,
    owner,
  );
  if (!row) throw new Notice("Campanha indisponível ou em andamento");
  const p: Config = JSON.parse(String(row.config)),
    state: State = JSON.parse(String(row.state));
  const save = async () => {
    const ok = await rows(
      "UPDATE nova_ads SET state=?,config=?,updated=CURRENT_TIMESTAMP WHERE id=? AND owner=? AND busy=? RETURNING id",
      JSON.stringify(state),
      JSON.stringify(p),
      id,
      owner,
      lock,
    );
    if (!ok.length) throw new Notice("Sessão expirada");
  };
  try {
    if (command === "stop") {
      p.mode = "manual"; p.pool=false; p.renew=false;
      await save();
      return await log(owner, id, "Modo manual");
    }
    const api = await meta(owner, p.account);
    if (command === "pause" && state.campaign) {
      await api.call(state.campaign, { status: "PAUSED" }, true);
      p.mode = "manual"; p.pool=false; p.renew=false;
      await save();
      return await log(owner, id, "Pausa solicitada na Meta");
    }
    if (api.currency !== p.currency)
      throw new Notice("Confira a moeda da conta");
    if (command === "build") {
      if (state.pending)
        throw new Notice(
          "Resposta incerta na etapa " +
            state.pending +
            ". Confira os IDs na Meta antes de repetir.",
        );
      const create = async (
        key:
          | "adB"
          | "creativeB"
          | "campaign"
          | "set"
          | "video"
          | "creative"
          | "ad",
        edge: string,
        fields: Record<string, unknown>,
      ) => {
        if (state[key]) return state[key];
        state.pending = key;
        await save();
        try {
          const result = await api.call<{ id: string }>(
            p.account + "/" + edge,
            fields,
            true,
          );
          if (!/^\d+$/.test(result.id)) throw new Notice("ID não confirmado");
          state[key] = result.id;
          delete state.pending;
          await save();
          return result.id;
        } catch (e) {
          if (e instanceof ProviderError) {
            delete state.pending;
            await save();
          }
          throw e;
        }
      };
      const dest = normalizeAndValidatePublicUrl(p.link);
      dest.searchParams.set("nova_id", id);
      const link = dest.toString();
      const sale = p.goal === "sale",
        lead = p.goal === "lead";
      const paused = { name: p.name, status: "PAUSED" };
      const campaign_id = await create("campaign", "campaigns", {
        ...paused,
        objective: sale
          ? "OUTCOME_SALES"
          : lead
            ? "OUTCOME_LEADS"
            : "OUTCOME_TRAFFIC",
        special_ad_categories: [],
        is_adset_budget_sharing_enabled: false,
      });
      const adset_id = await create("set", "adsets", {
        ...paused,
        campaign_id,
        daily_budget: Math.round(p.daily * 100),
        billing_event: "IMPRESSIONS",
        optimization_goal: sale || lead ? "OFFSITE_CONVERSIONS" : "LINK_CLICKS",
        destination_type: "WEBSITE",
        bid_strategy: "LOWEST_COST_WITHOUT_CAP",
        targeting: {
          geo_locations: { countries: [p.country] },
          targeting_automation: { advantage_audience: 0 },
        },
        ...(sale || lead
          ? {
              promoted_object: {
                pixel_id: p.pixel,
                custom_event_type: sale ? "PURCHASE" : "LEAD",
              },
            }
          : {}),
      });
      const call_to_action = {
        type: sale
          ? "SHOP_NOW"
          : lead
            ? "SIGN_UP"
            : p.goal === "booking"
              ? "LEARN_MORE"
              : "LEARN_MORE",
        value: { link },
      };
      let media: Record<string, unknown>;
      if (p.creative) {
        const [file] = await rows(
          "SELECT r2_mp4_url,r2_thumb_url FROM ad_creatives WHERE user_id=? AND id=? AND r2_mp4_url<>''",
          owner,
          p.creative,
        );
        if (!file) throw new Notice("MP4 indisponível");
        const video_id = await create("video", "advideos", {
          file_url: file.r2_mp4_url,
          title: p.title,
        });
        const v = await api.call<{
          status: { video_status: string };
          picture: string;
        }>(video_id, { fields: "status,picture" });
        if (v.status?.video_status !== "ready")
          throw new Notice("Vídeo em processamento. Retome depois.");
        media = {
          video_data: {
            video_id,
            title: p.title,
            message: p.copy,
            image_url: file.r2_thumb_url || v.picture,
            call_to_action,
          },
        };
      } else
        media = {
          link_data: {
            link,
            name: p.title,
            message: p.copy,
            picture: normalizeAndValidatePublicUrl(p.image).toString(),
            call_to_action,
          },
        };
      const creative_id = await create("creative", "adcreatives", {
        name: p.name,
        object_story_spec: { page_id: p.page, ...media },
      });
      await create("ad", "ads", {
        ...paused,
        adset_id,
        creative: { creative_id },
      });
      if (p.variant) {
        const variant = structuredClone(media) as Record<
          string,
          Record<string, unknown>
        >;
        if (variant.video_data) variant.video_data.title = p.variant;
        else variant.link_data.name = p.variant;
        const alt = await create("creativeB", "adcreatives", {
          name: p.name + " B",
          object_story_spec: { page_id: p.page, ...variant },
        });
        await create("adB", "ads", {
          ...paused,
          name: p.name + " B",
          adset_id,
          creative: { creative_id: alt },
        });
      }
      return await log(
        owner,
        id,
        "Anúncio criado pausado. Ative na Meta após revisão.",
      );
    }
    if (
      !metrics ||
      !state.ad ||
      (p.variant && !state.adB) ||
      !state.campaign ||
      !state.set ||
      p.mode === "manual"
    )
      return;
    const set = await api.call<{
      campaign_id: string;
      effective_status: string;
      daily_budget: string;
    }>(state.set, { fields: "campaign_id,effective_status,daily_budget" });
    if (set.campaign_id !== state.campaign || set.effective_status !== "ACTIVE")
      return;
    const month = await api.call<{ data: { spend: string }[] }>(
      state.campaign + "/insights",
      { date_preset: "this_month", fields: "spend" },
    );
    const monthSpend = Number(month.data[0]?.spend ?? 0);
    const daily = Number(set.daily_budget) / 100;
    const before = state.last;
    const items=await outcome(owner,id,p,state,metrics)
    const rec=decision(p.pool?{...p,daily:p.floor??p.daily}:p,items,monthSpend,daily)
    if(p.source&&p.source!=="meta"&&!items.length&&rec.action==="hold")rec.reason="Aguardando vendas atribuídas em "+p.currency+" • "+p.source
    if(p.pool && (rec.action==="scale"||rec.action==="reduce"))rec.reason="Aguardando redistribuição na conta"
    state.last = rec.reason + " · " + rec.action + " " + rec.amount;
    await save();
    if (
      command === "apply" &&
      (p.mode !== "assist" ||
        !expected ||
        expected !== before ||
        expected !== state.last)
    )
      throw new Notice("A recomendação mudou. Revise os dados.");
    if (p.pool && rec.action!=="pause")return;
    if (rec.action === "hold" || (command !== "apply" && p.mode !== "auto"))
      return;
    if (rec.action !== "pause") {
      const [allowed] = await rows(
        "UPDATE nova_ads SET last_action=CURRENT_TIMESTAMP WHERE id=? AND busy=? AND (last_action IS NULL OR last_action<datetime('now','-24 hours')) RETURNING id",
        id,
        lock,
      );
      if (!allowed) return;
    }
    await log(owner, id, "Solicitação • " + state.last);
    if (rec.action === "pause")
      await api.call(state.campaign, { status: "PAUSED" }, true);
    else
      await api.call(
        state.set,
        { daily_budget: Math.round(rec.amount * 100) },
        true,
      );
    await log(owner, id, "Aplicado • " + state.last);
  } catch (e) {
    await log(
      owner,
      id,
      e instanceof Notice ? e.message : "Operação não confirmada",
    );
    throw e;
  } finally {
    await rows("UPDATE nova_ads SET busy=NULL WHERE id=? AND busy=?", id, lock);
  }
}
