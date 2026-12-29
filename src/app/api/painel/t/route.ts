// Visit collector for the owner panel. Receives beacons from /painel-t.js.
import { auth } from "@clerk/nextjs/server"
import { queryD1 } from "@/lib/db"
import {
  IGNORE_COOKIE, OPTOUT_COOKIE, classifySource, clip, deviceOf, ensureSchema, geoOf, isBot, readCookie,
} from "@/lib/painel/core"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const done = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } })
const ID = /^[A-Za-z0-9_-]{8,40}$/
const EVENTS = new Set(["pv", "end", "click", "preview"])
const PREVIEW = new Set(["nova_demo","nova_preview_start","nova_preview_ready","nova_preview_error","nova_continue_editor","nova_editor_open"])

export async function POST(req: Request) {
  try {
    if (req.headers.get("dnt") === "1" || req.headers.get("sec-gpc") === "1") return done()
    if (readCookie(req, IGNORE_COOKIE) || readCookie(req, OPTOUT_COOKIE)) return done()
    const ua = req.headers.get("user-agent") || ""
    if (isBot(ua)) return done()
    const text = await req.text()
    if (text.length > 6000) return done()
    const b = JSON.parse(text || "{}") as Record<string, unknown>
    const ev = String(b.ev || "")
    const vid = String(b.vid || "")
    const sid = String(b.sid || "")
    if (!EVENTS.has(ev) || !ID.test(vid) || !ID.test(sid)) return done()

    if (ev === "preview" && !PREVIEW.has(String(b.label))) return done()
    let uid = ""
    try {
      uid = (await auth()).userId || ""
    } catch {
      uid = ""
    }

    const path = clip(b.path, 300).replace(/[?#].*$/, "") || "/"
    const ownHost = (() => {
      try {
        return new URL(req.url).hostname.replace(/^www\./, "")
      } catch {
        return "novvideos.online"
      }
    })()
    const source = classifySource({
      ref: clip(b.ref, 500),
      utm_source: clip(b.us, 80),
      utm_medium: clip(b.um, 40),
      gclid: Boolean(b.g),
      fbclid: Boolean(b.f),
      ownHost,
    })
    const cmp = clip(b.uc, 80)
    const geo = geoOf(req)
    const { dev, os, br } = deviceOf(ua)
    const lang = clip(req.headers.get("accept-language"), 5)
    const dur = Math.max(0, Math.min(Number(b.dur) || 0, 6 * 3600))
    const sc = Math.max(0, Math.min(Number(b.sc) || 0, 100))
    const newSession = b.ns === 1 ? 1 : 0
    const now = Date.now()

    await ensureSchema()
    await queryD1(
      `INSERT INTO painel_events (id, ts, vid, sid, uid, ev, path, title, ref, src, med, cmp, country, region, city, dev, os, br, lang, dur, sc, label, newses)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [crypto.randomUUID(), now, vid, sid, uid, ev, path, clip(b.title, 140), source.ref, newSession ? source.src : "", newSession ? source.med : "",
        newSession ? cmp : "", geo.country, geo.region, geo.city, dev, os, br, lang, ev === "end" ? dur : 0, ev === "end" ? sc : 0,
        ev === "click" || ev === "preview" ? clip(b.label, 120) : "", newSession]
    )

    // Visitor row: first touch is kept forever; location/device follow the latest visit; uid sticks once known.
    await queryD1(
      `INSERT INTO painel_visitors (vid, first_ts, last_ts, uid, src, med, cmp, ref, landing, country, region, city, dev, os, br, lang, pv, sessions, dur)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(vid) DO UPDATE SET
         last_ts = excluded.last_ts,
         uid = CASE WHEN excluded.uid <> '' THEN excluded.uid ELSE painel_visitors.uid END,
         country = CASE WHEN excluded.country <> '' THEN excluded.country ELSE painel_visitors.country END,
         region = CASE WHEN excluded.city <> '' THEN excluded.region ELSE painel_visitors.region END,
         city = CASE WHEN excluded.city <> '' THEN excluded.city ELSE painel_visitors.city END,
         dev = excluded.dev, os = excluded.os, br = excluded.br,
         pv = painel_visitors.pv + excluded.pv,
         sessions = painel_visitors.sessions + excluded.sessions,
         dur = painel_visitors.dur + excluded.dur`,
      [vid, now, now, uid, source.src, source.med, cmp, source.ref, ev === "pv" ? path : "", geo.country, geo.region, geo.city, dev, os, br, lang,
        ev === "pv" ? 1 : 0, newSession, ev === "end" ? dur : 0]
    )
    return done()
  } catch (err) {
    console.error("[painel/t]", err instanceof Error ? err.message : err)
    return done()
  }
}
