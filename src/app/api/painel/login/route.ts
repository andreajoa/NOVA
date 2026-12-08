import { checkPassword, loginAllowed, newSessionValue, panelConfigured, sessionCookies } from "@/lib/painel/core"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(req: Request) {
  if (!panelConfigured()) return Response.json({ error: "Painel sem senha configurada." }, { status: 503 })
  if (!loginAllowed(req)) return Response.json({ error: "Muitas tentativas. Espere 15 minutos." }, { status: 429 })
  let password = ""
  try {
    const body = (await req.json()) as { password?: unknown }
    password = typeof body.password === "string" ? body.password : ""
  } catch {
    password = ""
  }
  if (!checkPassword(password)) {
    await new Promise((r) => setTimeout(r, 600))
    return Response.json({ error: "Senha incorreta." }, { status: 401 })
  }
  const headers = new Headers({ "cache-control": "no-store" })
  for (const c of sessionCookies(newSessionValue(), 365 * 86400)) headers.append("set-cookie", c)
  return Response.json({ ok: true }, { headers })
}
