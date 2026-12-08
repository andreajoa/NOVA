import { isOwner } from "@/lib/painel/core"
import { panelData } from "@/lib/painel/data"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function GET(req: Request) {
  if (!isOwner(req)) return Response.json({ error: "login" }, { status: 401 })
  const url = new URL(req.url)
  const days = Math.max(0, Math.min(Number(url.searchParams.get("days") ?? 30) || 0, 3650))
  const data = await panelData({ days, fresh: url.searchParams.get("fresh") === "1" })
  return Response.json(data, { headers: { "cache-control": "no-store" } })
}
