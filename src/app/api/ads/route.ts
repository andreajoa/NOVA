import { connectMeta, disconnectMeta } from "@/lib/ads/connect";
import { novaOrigin } from "@/lib/ads/origin";
import { auth } from "@clerk/nextjs/server";
import { z } from "zod";
import { rows, setup, Notice } from "@/lib/ads/storage";
import { accountId, config } from "@/lib/ads/meta";
import { manage, sync } from "@/lib/ads/manager";
import { makeId, encryptToken } from "@/lib/ad-engine/crypto";
import { normalizeAndValidatePublicUrl } from "@/lib/ad-engine/ssrf";
export const maxDuration = 120;
function failure(e: unknown) {
  return Response.json(
    {
      error:
        e instanceof Notice
          ? e.message
          : e instanceof z.ZodError
            ? "Check the fields, currency, limits and pixel ID."
            : "Could not confirm the operation. Check the activity log before retrying.",
    },
    { status: e instanceof Notice || e instanceof z.ZodError ? 400 : 503 },
  );
}
export async function GET() {
  const { userId: u } = await auth();
  if (!u) return new Response(null, { status: 401 });
  try {
    await setup();
    const [accounts, files, plans, reports, logs, sales, channels] =
      await Promise.all([
        rows(
          "SELECT ad_account_id,account_name,currency FROM ad_meta_accounts WHERE user_id=? AND status='connected' AND ad_account_id!='act_pending'",
          u,
        ),
        rows(
          "SELECT id,title FROM ad_creatives WHERE user_id=? AND r2_mp4_url<>'' ORDER BY updated_at DESC LIMIT 100",
          u,
        ),
        rows(
          "SELECT id,account,state,config,updated FROM nova_ads WHERE owner=? ORDER BY updated DESC",
          u,
        ),
        rows("SELECT account,data,checked FROM nova_reports WHERE owner=?", u),
        rows(
          "SELECT id,msg,created FROM nova_log WHERE owner=? ORDER BY rowid DESC LIMIT 40",
          u,
        ),
        rows(
          "SELECT s.id,s.currency,s.source,SUM(s.amount) total,COUNT(*) orders FROM nova_sales s JOIN nova_ads a ON s.id=a.id WHERE a.owner=? AND s.created>=datetime('now','-7 days') GROUP BY s.id,s.currency,s.source",
          u,
        ),
        rows("SELECT channel FROM nova_channels WHERE owner=?", u),
      ]);
    return Response.json(
      {
        accounts,
        files,
        plans,
        reports,
        logs,
        sales,
        channels,
        metaReady: Boolean(
          process.env.META_APP_ID && process.env.META_APP_SECRET,
        ),
        googleReady: Boolean(
          process.env.GOOGLE_ADS_DEVELOPER_TOKEN &&
          process.env.GOOGLE_ADS_CLIENT_ID &&
          process.env.GOOGLE_ADS_CLIENT_SECRET,
        ),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: Request) {
  const { userId: u } = await auth();
  if (!u) return new Response(null, { status: 401 });
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site" || (req.headers.has("origin") && req.headers.get("origin") !== novaOrigin(req))
  )
    return new Response(null, { status: 403 });
  try {
    const b = await req.json();
    await setup();
    if (b.action === "connectMeta") return Response.json({account:await connectMeta(u,b.account,b.token)})
    if (b.action === "disconnectMeta"){await disconnectMeta(u,b.account);return Response.json({ok:true})}
    if(["mailLink","unlinkMail","recordSale"].includes(b.action)){
      const id=z.uuid().parse(b.id)
      const [plan]=await rows("SELECT config FROM nova_ads WHERE id=? AND owner=?",id,u)
      if(!plan)throw new Notice("Campaign not found.")
      if(b.action==="recordSale"){
        const event=z.string().regex(/^[A-Za-z0-9_-]{1,100}$/).parse(b.event)
        const amount=z.number().positive().max(1e8).multipleOf(0.01).parse(b.amount)
        const inserted=await rows("INSERT OR IGNORE INTO nova_sales(source,event,id,amount,currency) VALUES('flownexa',?,?,?,?) RETURNING event",event,id,amount,JSON.parse(String(plan.config)).currency)
        if(!inserted.length)throw new Notice("This order has already been recorded.")
      }else if(b.action==="unlinkMail"){
        await rows("DELETE FROM nova_channels WHERE owner=? AND channel=?",u,"mail:"+id)
      }else{
        const broadcast=z.string().trim().regex(/^[A-Za-z0-9_-]{1,128}$/).parse(b.broadcast)
        const key=z.string().trim().regex(/^whsec_[A-Za-z0-9+/=_-]{16,256}$/).parse(b.key)
        const enc=encryptToken(JSON.stringify({broadcast,key}))
        if(!enc)throw new Notice("Encryption key configuration unavailable.")
        await rows("INSERT OR REPLACE INTO nova_channels VALUES(?,?,?)",u,"mail:"+id,enc)
      }
      return Response.json({ok:true})
    }
    if (b.action === "key") {
      const channel = z.enum(["flownexa", "novamail"]).parse(b.channel);
      const secret = makeId("key") + makeId("ads");
      const enc = encryptToken(secret);
      if (!enc) throw new Notice("Encryption key configuration unavailable.");
      await rows(
        "INSERT OR REPLACE INTO nova_channels VALUES(?,?,?)",
        u,
        channel,
        enc,
      );
      return Response.json({ secret });
    }
    if (b.action === "sync") await sync(u, accountId.parse(b.account));
    else if (b.action === "create") {
      const p = config.parse(b.config);
      normalizeAndValidatePublicUrl(p.link);
      if (!p.creative) normalizeAndValidatePublicUrl(p.image);
      else if (
        !(
          await rows(
            "SELECT id FROM ad_creatives WHERE user_id=? AND id=? AND length(r2_mp4_url)>0",
            u,
            p.creative,
          )
        ).length
      )
        throw new Notice("Video unavailable.");
      if (p.goal === "whatsapp" && new URL(p.link).hostname !== "wa.me")
        throw new Notice("Use https://wa.me/ followed by the phone number.");
      const id = z.uuid().parse(b.id);
      if (p.mode === "auto" && b.authorized !== true)
        throw new Notice("Confirm the automation rules before continuing.");
      const inserted = await rows(
        "INSERT OR IGNORE INTO nova_ads(id,owner,account,config,state,updated) SELECT ?,?,?,?,'{}',CURRENT_TIMESTAMP WHERE EXISTS(SELECT 1 FROM ad_meta_accounts WHERE user_id=? AND ad_account_id=? AND currency=?) RETURNING id",
        id,
        u,
        p.account,
        JSON.stringify(p),
        u,
        p.account,
        p.currency,
      );
      if (!inserted.length)
        throw new Notice("Check the ad account or resume the existing draft.");
      await manage(u, id, "build");
    } else {
      const id = z.uuid().parse(b.id),
        cmd = z
          .enum(["build", "pause", "stop", "evaluate", "apply"])
          .parse(b.action);
      const [p] = await rows(
        "SELECT account FROM nova_ads WHERE owner=? AND id=?",
        u,
        id,
      );
      if (!p) throw new Notice("Campaign not found.");
      await manage(
        u,
        id,
        cmd,
        cmd === "evaluate" || cmd === "apply"
          ? await sync(u, String(p.account))
          : undefined,
        b.expected,
      );
    }
    return Response.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
