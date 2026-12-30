type D1Response = {
  success?: boolean
  errors?: unknown[]
  result?: { results?: Record<string, unknown>[] }[]
  raw?: string
}

const CLOUDFLARE_BASE = `https://api.cloudflare.com/client/v4/accounts/${(process.env.NOVA_CF_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID)}/d1/database/${(process.env.NOVA_CF_D1_DATABASE_ID || process.env.CLOUDFLARE_D1_DATABASE_ID)}`

export async function queryD1(sql: string, params: unknown[] = []): Promise<D1Response> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)

  try {
    const res = await fetch(`${CLOUDFLARE_BASE}/query`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${(process.env.NOVA_CF_API_TOKEN || process.env.CLOUDFLARE_API_TOKEN)}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sql, params }),
      signal: controller.signal,
    })

    const text = await res.text()
    let json: D1Response = {}

    try {
      json = text ? JSON.parse(text) : {}
    } catch {
      json = { raw: text }
    }

    if (!res.ok) throw new Error(`D1 HTTP ${res.status}: ${text}`)

    const errors = json.errors ?? []
    if (Array.isArray(errors) && errors.length > 0) {
      throw new Error(`D1 query failed: ${JSON.stringify(errors)}`)
    }

    return json
  } finally {
    clearTimeout(timeout)
  }
}

export function d1Rows(response: D1Response): Record<string, unknown>[] {
  return response.result?.[0]?.results ?? []
}
