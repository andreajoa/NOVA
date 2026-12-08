// NOVA owner panel (/painel): password, session cookie, schema and visit classification.
// Privacy: no IP address is stored; Do Not Track / Global Privacy Control are respected;
// visitors can opt out at /painel/off. The owner's own browser is never counted (nova_ign cookie).
import crypto from "node:crypto"
import { queryD1, d1Rows } from "@/lib/db"

export const SESSION_COOKIE = "nova_painel"
export const IGNORE_COOKIE = "nova_ign"
export const OPTOUT_COOKIE = "nova_optout"
const SESSION_DAYS = 365

// ---------- password + session ----------

/** Hash format: pbkdf2$<iterations>$<salt hex>$<hash hex>. Stored in env NOVA_PAINEL_SENHA_HASH. */
function storedHash(): string {
  return String(process.env.NOVA_PAINEL_SENHA_HASH || "").trim()
}

export function panelConfigured(): boolean {
  return /^pbkdf2\$\d+\$[0-9a-f]+\$[0-9a-f]+$/.test(storedHash())
}

export function checkPassword(password: string): boolean {
  const stored = storedHash()
  const m = stored.match(/^pbkdf2\$(\d+)\$([0-9a-f]+)\$([0-9a-f]+)$/)
  if (!m || !password) return false
  const iterations = Number(m[1])
  const expected = Buffer.from(m[3], "hex")
  const got = crypto.pbkdf2Sync(password, Buffer.from(m[2], "hex"), iterations, expected.length, "sha256")
  return got.length === expected.length && crypto.timingSafeEqual(got, expected)
}

function sessionKey(): Buffer {
  // Derived from the stored hash: changing the password logs every browser out.
  return crypto.createHash("sha256").update("nova-painel-session|" + storedHash()).digest()
}

export function newSessionValue(): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400
  const sig = crypto.createHmac("sha256", sessionKey()).update("painel|" + exp).digest("hex")
  return `${exp}.${sig}`
}

export function readCookie(req: Request, name: string): string {
  const raw = req.headers.get("cookie") || ""
  for (const part of raw.split(";")) {
    const i = part.indexOf("=")
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim())
  }
  return ""
}

export function isOwner(req: Request): boolean {
  if (!panelConfigured()) return false
  const v = readCookie(req, SESSION_COOKIE)
  const m = v.match(/^(\d+)\.([0-9a-f]{64})$/)
  if (!m || Number(m[1]) < Date.now() / 1000) return false
  const sig = crypto.createHmac("sha256", sessionKey()).update("painel|" + m[1]).digest()
  const got = Buffer.from(m[2], "hex")
  return got.length === sig.length && crypto.timingSafeEqual(got, sig)
}

export function sessionCookies(value: string, maxAge: number): string[] {
  return [
    `${SESSION_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`,
    // Read by the tracker so the owner's own visits never enter the numbers.
    `${IGNORE_COOKIE}=1; Path=/; Max-Age=${SESSION_DAYS * 86400}; Secure; SameSite=Lax`,
  ]
}

// Login attempts: 8 per 15 minutes per network address (kept in memory only, never stored).
const attempts = new Map<string, { n: number; until: number }>()
export function loginAllowed(req: Request): boolean {
  const key = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for") || "x"
  const now = Date.now()
  const a = attempts.get(key)
  if (!a || a.until < now) {
    attempts.set(key, { n: 1, until: now + 15 * 60_000 })
    return true
  }
  a.n += 1
  return a.n <= 8
}

// ---------- schema ----------

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS painel_events (
    id TEXT PRIMARY KEY, ts INTEGER NOT NULL, vid TEXT NOT NULL, sid TEXT NOT NULL, uid TEXT NOT NULL DEFAULT '',
    ev TEXT NOT NULL, path TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '',
    ref TEXT NOT NULL DEFAULT '', src TEXT NOT NULL DEFAULT '', med TEXT NOT NULL DEFAULT '', cmp TEXT NOT NULL DEFAULT '',
    country TEXT NOT NULL DEFAULT '', region TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '',
    dev TEXT NOT NULL DEFAULT '', os TEXT NOT NULL DEFAULT '', br TEXT NOT NULL DEFAULT '', lang TEXT NOT NULL DEFAULT '',
    dur INTEGER NOT NULL DEFAULT 0, sc INTEGER NOT NULL DEFAULT 0, label TEXT NOT NULL DEFAULT '', newses INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS painel_events_ts ON painel_events(ts)`,
  `CREATE INDEX IF NOT EXISTS painel_events_vid ON painel_events(vid, ts)`,
  `CREATE TABLE IF NOT EXISTS painel_visitors (
    vid TEXT PRIMARY KEY, first_ts INTEGER NOT NULL, last_ts INTEGER NOT NULL, uid TEXT NOT NULL DEFAULT '',
    src TEXT NOT NULL DEFAULT '', med TEXT NOT NULL DEFAULT '', cmp TEXT NOT NULL DEFAULT '', ref TEXT NOT NULL DEFAULT '',
    landing TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '', region TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '',
    dev TEXT NOT NULL DEFAULT '', os TEXT NOT NULL DEFAULT '', br TEXT NOT NULL DEFAULT '', lang TEXT NOT NULL DEFAULT '',
    pv INTEGER NOT NULL DEFAULT 0, sessions INTEGER NOT NULL DEFAULT 0, dur INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS painel_visitors_uid ON painel_visitors(uid)`,
  `CREATE INDEX IF NOT EXISTS painel_visitors_last ON painel_visitors(last_ts)`,
]

let schemaReady: Promise<void> | null = null
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      for (const sql of SCHEMA) await queryD1(sql)
    })().catch((err) => {
      schemaReady = null
      throw err
    })
  }
  return schemaReady
}

export async function rows(sql: string, params: unknown[] = []) {
  return d1Rows(await queryD1(sql, params))
}

// ---------- visit classification ----------

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "")

export function deviceOf(ua: string) {
  const dev = /ipad|tablet|kindle|silk/i.test(ua) ? "Tablet" : /mobi|iphone|android/i.test(ua) ? "Celular" : "Computador"
  const os = /iphone|ipad|ios/i.test(ua) ? "iOS" : /android/i.test(ua) ? "Android" : /windows/i.test(ua) ? "Windows"
    : /mac os x|macintosh/i.test(ua) ? "macOS" : /cros/i.test(ua) ? "ChromeOS" : /linux/i.test(ua) ? "Linux" : "Outro"
  const br = /edg\//i.test(ua) ? "Edge" : /opr\/|opera/i.test(ua) ? "Opera" : /samsungbrowser/i.test(ua) ? "Samsung"
    : /instagram/i.test(ua) ? "Instagram (app)" : /fban|fbav/i.test(ua) ? "Facebook (app)" : /tiktok|musical_ly/i.test(ua) ? "TikTok (app)"
    : /firefox|fxios/i.test(ua) ? "Firefox" : /chrome|crios/i.test(ua) ? "Chrome" : /safari/i.test(ua) ? "Safari" : "Outro"
  return { dev, os, br }
}

export function isBot(ua: string): boolean {
  return !ua || /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|monitor|uptime|python|curl|wget|axios|node-fetch|go-http|java\//i.test(ua)
}

const REF_NAMES: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"], [/(^|\.)bing\.com$/, "Bing"], [/duckduckgo\.com$/, "DuckDuckGo"], [/(^|\.)yahoo\./, "Yahoo"],
  [/(^|\.)yandex\./, "Yandex"], [/(^|\.)ecosia\.org$/, "Ecosia"], [/(^|\.)brave\.com$/, "Brave Search"],
  [/chatgpt\.com$|chat\.openai\.com$/, "ChatGPT"], [/perplexity\.ai$/, "Perplexity"], [/claude\.ai$/, "Claude"],
  [/gemini\.google\.com$/, "Gemini"], [/copilot\.microsoft\.com$/, "Copilot"],
  [/instagram\.com$/, "Instagram"], [/facebook\.com$|fb\.me$/, "Facebook"], [/(^|\.)t\.co$|twitter\.com$|(^|\.)x\.com$/, "X / Twitter"],
  [/linkedin\.com$|lnkd\.in$/, "LinkedIn"], [/youtube\.com$|youtu\.be$/, "YouTube"], [/tiktok\.com$/, "TikTok"],
  [/reddit\.com$/, "Reddit"], [/whatsapp\.com$|wa\.me$/, "WhatsApp"], [/pinterest\./, "Pinterest"], [/threads\.net$/, "Threads"],
  [/producthunt\.com$/, "Product Hunt"], [/github\.com$/, "GitHub"], [/mail\.google\.com$|outlook\.|mail\.yahoo/, "E-mail"],
  [/novaemail\.online$|novamail/, "NovaMail (e-mail)"],
]

export function refHost(ref: string): string {
  try {
    return new URL(ref).hostname.replace(/^www\./, "").toLowerCase()
  } catch {
    return ""
  }
}

/** Human source name. utm_source wins; then ad click ids; then the referring site; else "Direto". */
export function classifySource(input: { ref: string; utm_source?: string; utm_medium?: string; gclid?: boolean; fbclid?: boolean; ownHost: string }) {
  const host = refHost(input.ref)
  const internal = host && (host === input.ownHost || host.endsWith("novvideos.online") || host.endsWith("nexaclouds.online"))
  const utm = (input.utm_source || "").trim().toLowerCase()
  if (utm) {
    const named = REF_NAMES.find(([re]) => re.test(utm + ".com"))
    return { src: named ? named[1] : utm.slice(0, 60), med: (input.utm_medium || "").slice(0, 40), ref: internal ? "" : host }
  }
  if (input.gclid) return { src: "Google Ads", med: "cpc", ref: host }
  if (input.fbclid && !host) return { src: "Facebook / Instagram", med: "social", ref: "" }
  if (!host || internal) return { src: "Direto", med: "", ref: "" }
  const named = REF_NAMES.find(([re]) => re.test(host))
  const src = named ? named[1] : host
  const med = /Google|Bing|DuckDuckGo|Yahoo|Yandex|Ecosia|Brave/.test(src) ? "busca"
    : /ChatGPT|Perplexity|Claude|Gemini|Copilot/.test(src) ? "IA"
    : /Instagram|Facebook|Twitter|LinkedIn|YouTube|TikTok|Reddit|WhatsApp|Pinterest|Threads/.test(src) ? "social"
    : /E-mail|NovaMail/.test(src) ? "email" : "site"
  return { src, med, ref: host }
}

export function geoOf(req: Request) {
  const dec = (v: string | null) => {
    try {
      return decodeURIComponent(v || "")
    } catch {
      return v || ""
    }
  }
  const country = (req.headers.get("x-vercel-ip-country") || req.headers.get("cf-ipcountry") || "").toUpperCase().slice(0, 2)
  const region = clip(dec(req.headers.get("x-vercel-ip-country-region") || req.headers.get("cf-region-code")), 40)
  const city = clip(dec(req.headers.get("x-vercel-ip-city") || req.headers.get("cf-ipcity")), 60)
  return { country: /^[A-Z]{2}$/.test(country) && country !== "XX" && country !== "T1" ? country : "", region, city }
}

export { clip }
