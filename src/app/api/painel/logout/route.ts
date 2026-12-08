import { SESSION_COOKIE } from "@/lib/painel/core"

export const dynamic = "force-dynamic"

export async function POST() {
  const headers = new Headers({ "cache-control": "no-store" })
  headers.append("set-cookie", `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`)
  return Response.json({ ok: true }, { headers })
}
