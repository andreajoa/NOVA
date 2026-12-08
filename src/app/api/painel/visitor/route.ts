import { isOwner } from "@/lib/painel/core"
import { visitorJourney } from "@/lib/painel/data"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  if (!isOwner(req)) return Response.json({ error: "login" }, { status: 401 })
  const id = new URL(req.url).searchParams.get("id") || ""
  if (!/^[A-Za-z0-9_-]{8,60}$/.test(id)) return Response.json({ error: "id" }, { status: 400 })
  return Response.json(await visitorJourney(id), { headers: { "cache-control": "no-store" } })
}
