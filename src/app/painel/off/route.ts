// Visitor opt-out of the first-party visit counter.
export const dynamic = "force-dynamic"

export async function GET() {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>NOVA — estatísticas desligadas</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#050505;color:#F5F5F0;font:16px/1.5 system-ui,sans-serif;padding:16px}main{max-width:460px}a{color:#c8ff4d}</style></head>
<body><main><h1>Pronto.</h1><p>Este navegador não será mais contado nas estatísticas de visita do NOVA. / This browser will no longer be counted in NOVA's visit statistics.</p><p><a href="/">Voltar / Back</a></p></main></body></html>`
  const headers = new Headers({ "content-type": "text/html; charset=utf-8", "cache-control": "no-store" })
  headers.append("set-cookie", "nova_optout=1; Path=/; Max-Age=157680000; Secure; SameSite=Lax")
  return new Response(html, { headers })
}
