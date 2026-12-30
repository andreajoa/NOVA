import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { productScanBody } = require("../src/lib/ads/product-scan.ts");
const ssrf = require.resolve("../src/lib/ad-engine/ssrf.ts");
const html = `<html lang="en"><head><title>Trail Bottle</title>
<meta property="og:site_name" content="Trail Goods">
<meta name="description" content="A lightweight steel bottle for hiking and cycling.">
<meta property="product:price:amount" content="25.00">
<meta property="product:price:currency" content="USD">
</head><body><h1>Trail Bottle</h1><button>Shop now</button></body></html>`;
require.cache[ssrf] = { id:ssrf, filename:ssrf, loaded:true, exports:{
  normalizeAndValidatePublicUrl: url=>new URL(url),
  safeFetchPublicHtml: async finalUrl=>({html,finalUrl,status:200}),
}};
const {POST} = require("../src/app/api/ad-engine/scan/route.ts");
async function scan(){
  const response = await POST(new Request("https://www.novvideos.online/api/ad-engine/scan",{
    method:"POST",headers:{"accept-language":"pt-BR","content-type":"application/json"},
    body:productScanBody(" https://example.org/bottle ")
  }));
  const result = await response.json();
  assert.equal(response.status,200,result.error);
  assert.equal(result.title,"Trail Bottle");
  assert.equal(result.samplePayload.proofMetricLabel,"Price");
  assert.equal(result.hooks.length,5);
  assert.doesNotMatch(JSON.stringify(result),/Conheça|Confira|Descubra|Preço|Ver produto|Saiba mais/);
  return result;
}
test("English store with a Portuguese browser produces English copy without AI",async()=>{
  delete process.env.NOVA_CF_AI_API_TOKEN;
  delete process.env.CLOUDFLARE_AI_API_TOKEN;
  const result=await scan();
  assert.equal(result.hookProvider,"deterministic");
  assert.match(result.samplePayload.subheadline,/lightweight steel bottle/);
  assert.equal(result.samplePayload.ctaText,"View product");
  assert.match(result.hooks[1].headline,/^Meet /);
});
test("English campaign prompt covers all AI fields despite Portuguese browser",async()=>{
  process.env.NOVA_CF_AI_ACCOUNT_ID="mock";
  process.env.NOVA_CF_AI_API_TOKEN="mock";
  let prompt="";
  const original=globalThis.fetch;
  globalThis.fetch=async(url,options)=>{
    prompt=JSON.parse(options.body).messages[0].content;
    const hooks=["Explore the trail","Pack light today","Stay ready outdoors","Take water anywhere","Meet Trail Bottle"].map(headline=>({
      headline,subheadline:"Carry a lightweight steel bottle for hiking and cycling.",cta:"Shop now"
    }));
    return Response.json({result:{response:{hooks}}});
  };
  try {
    const result=await scan();
    assert.match(prompt,/Write all fields in English/);
    assert.equal(result.hookProvider,"workers-ai");
    assert.equal(result.samplePayload.ctaText,"Shop now");
  } finally { globalThis.fetch=original; }
});
test("Checkout, middleware and Ads dashboard stay English by default",async()=>{
  const { readFileSync } = await import("node:fs");
  const files = [
    "src/app/api/checkout/plans/session/route.ts",
    "src/middleware.ts",
    "src/app/dashboard/ads/page.jsx",
    "src/app/dashboard/ads/Advisor.jsx",
    "src/app/dashboard/ads/MetaAccess.jsx",
    "src/app/dashboard/ads/SaleLinks.jsx",
    "src/app/dashboard/ads/GoogleAds.jsx",
    "src/components/ad-engine/ShopifyToken.tsx",
  ];
  const portuguese = /semanas de acesso|renovação mensal|Vendas ainda fechadas|Entre para continuar|Assinatura NOVA Ads|Entrar com Facebook|Atribuição de vendas|NOVA-campanha|Consultar resultados|Conectar loja Shopify|country=BR|defaultValue="BR"/;
  for (const file of files) {
    const content = readFileSync(new URL("../" + file, import.meta.url), "utf8");
    assert.doesNotMatch(content, portuguese, `Portuguese leftover in ${file}`);
  }
});
