import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
const require = createRequire(import.meta.url);
const jar = new Map();
let owner = "a";
for (const [pkg, exports] of Object.entries({
  "@clerk/nextjs/server": { auth: async () => ({ userId: owner }) },
  "next/headers": {
    cookies: async () => ({ get: (key) => ({ value: jar.get(key) }) }),
  },
})) {
  const id = require.resolve(pkg);
  require.cache[id] = { id, filename: id, loaded: true, exports };
}
Object.assign(process.env, {
  NOVA_CF_ACCOUNT_ID: "mock",
  NOVA_CF_D1_DATABASE_ID: "mock",
  NOVA_CF_API_TOKEN: "mock",
  APP_SECRET: "test",
  SHOPIFY_CLIENT_SECRET: "mock",
  SHOPIFY_CLIENT_ID: "mock",
  GOOGLE_ADS_CLIENT_ID: "mock",
  GOOGLE_ADS_CLIENT_SECRET: "mock",
  GOOGLE_ADS_DEVELOPER_TOKEN: "mock",
  META_APP_ID: "mock",
  META_APP_SECRET: "mock",
});
const db = new DatabaseSync(":memory:");
const shop = "fixture.myshopify.com",
  base = "https://www.novvideos.online",
  campaign = randomUUID();
let subscription = true,
  catalog = true,
  validation = true,
  confirmed = true;
let calls = [];
const unexpected = [];
globalThis.fetch = async (url, init) => {
  const { hostname, pathname } = new URL(url);
  if (hostname === "api.cloudflare.com") {
    const { sql, params } = JSON.parse(init.body);
    return Response.json({
      result: [{ results: db.prepare(sql).all(...params) }],
    });
  }
  if (hostname === "graph.facebook.com") {
    if (pathname.endsWith("/oauth/access_token"))
      return Response.json({ access_token: "fixture-token" });
    if (pathname.endsWith("/me/adaccounts"))
      return Response.json({
        data: [{ id: "act_123", name: "Demo", currency: "BRL" }],
      });
  }
  if (hostname === shop) {
    if (pathname.endsWith("/access_token"))
      return Response.json({
        access_token: "mock",
        scope: "read_products,read_orders",
      });
    const body = JSON.parse(init.body);
    if (
      body.query.includes("NovaCatalog") ||
      body.query.includes("NovaOrders")
    ) {
      assert.equal(init.redirect, "error");
      const token = init.headers["X-Shopify-Access-Token"];
      if (token === "invalid-fixture-token")
        return Response.json({}, { status: 401 });
      if (token === "denied-fixture-token")
        return Response.json({
          errors: [{ extensions: { code: "ACCESS_DENIED" } }],
        });
      assert.equal(token, "demo-fixture-token");
      const info = { hasNextPage: false, endCursor: null };
      if (body.query.includes("NovaOrders"))
        return Response.json({
          data: {
            orders: {
              nodes: [
                {
                  id: "gid://shopify/Order/99",
                  test: false,
                  processedAt: "2026-12-27T00:00:00Z",
                  displayFinancialStatus: "PAID",
                  totalPriceSet: {
                    shopMoney: { amount: "99", currencyCode: "BRL" },
                  },
                  customerJourneySummary: {
                    firstVisit: {
                      landingPage: "https://example.org/?nova_id=" + campaign,
                    },
                  },
                },
              ],
              pageInfo: info,
            },
          },
        });
      return Response.json({
        data: {
          shop: { myshopifyDomain: shop },
          products: {
            nodes: [
              {
                id: "gid://shopify/Product/77",
                handle: "shirt",
                title: "Camisa",
                onlineStoreUrl: "https://example.org/products/shirt",
                priceRangeV2: {
                  minVariantPrice: { amount: "49.90", currencyCode: "BRL" },
                },
              },
            ],
            pageInfo: info,
          },
        },
      });
    }
    if (body.query.includes("webhookSubscriptionCreate"))
      return Response.json({
        data: {
          webhookSubscriptionCreate: {
            userErrors: subscription ? [] : [{ message: "Unavailable" }],
            webhookSubscription: subscription ? { id: "id" } : null,
          },
        },
      });
    return Response.json(
      catalog
        ? {
            data: {
              products: {
                nodes: [
                  {
                    handle: "camiseta",
                    title: "Camiseta",
                    priceRangeV2: {
                      minVariantPrice: { amount: "79.90", currencyCode: "BRL" },
                    },
                  },
                ],
              },
            },
          }
        : { errors: [{ message: "Unavailable" }] },
    );
  }
  if (hostname === "oauth2.googleapis.com")
    return Response.json({ refresh_token: "refresh", access_token: "access" });
  if (hostname === "googleads.googleapis.com") {
    const body = JSON.parse(init.body);
    calls.push(body);
    if (pathname.endsWith(":search"))
      return Response.json({
        results: [
          {
            customer: { currencyCode: "BRL" },
            metrics: { costMicros: "2500000" },
          },
        ],
      });
    if (body.validateOnly)
      return Response.json({}, { status: validation ? 200 : 400 });
    return Response.json(
      confirmed
        ? {
            mutateOperationResponses: [
              {},
              {
                campaignResult: {
                  resourceName: "customers/1234567890/campaigns/123",
                },
              },
            ],
          }
        : {},
    );
  }
  unexpected.push(hostname + pathname);
  throw Error("Unexpected outbound request");
};
const load = (p) => require("../src/app/api/" + p + "/route.ts");
const install = load("ad-engine/shopify/install"),
  callback = load("ad-engine/shopify/callback"),
  webhooks = load("ad-engine/shopify/webhooks"),
  google = load("ads/google");
async function start(route, url, cookie) {
  const res = await route.GET(new Request(base + url));
  const location = new URL(res.headers.get("location"));
  jar.set(cookie, res.cookies.get(cookie).value);
  return location.searchParams.get("state");
}
async function connectShop(valid = true) {
  const state = await start(
    install,
    "/api/ad-engine/shopify/install?shop=" + shop,
    "nova_shopify_oauth_state",
  );
  const q = new URLSearchParams({
    code: "demo",
    shop,
    state,
    timestamp: "100",
  });
  q.set(
    "hmac",
    valid
      ? createHmac("sha256", "mock").update(q.toString()).digest("hex")
      : "bad",
  );
  const res = await callback.GET(
    new Request(base + "/api/ad-engine/shopify/callback?" + q),
  );
  return new URL(res.headers.get("location")).searchParams.get("shopify");
}
test("Shopify refuses an unverified callback", async () =>
  assert.equal(await connectShop(false), "invalid_hmac"));
test("Shopify reports a catalog API error", async () => {
  catalog = false;
  try {
    assert.equal(await connectShop(), "sync_error");
  } finally {
    catalog = true;
  }
});
test("Shopify reports missing paid order subscription", async () => {
  subscription = false;
  try {
    assert.equal(await connectShop(), "orders_unavailable");
  } finally {
    subscription = true;
  }
});
test("Shopify imports products in their actual currency", async () => {
  assert.equal(await connectShop(), "connected");
  assert.match(
    db.prepare("SELECT price_label FROM ad_products").get().price_label,
    /R\$\s*79,90/,
  );
});
test("Shopify ignores test, unsigned, repeated, unpaid and unrelated orders", async () => {
  await require("../src/lib/ads/storage.ts").setup();
  db.prepare(
    "INSERT INTO nova_ads(id,owner,account,config,state) VALUES(?,'a','act_1','{}','{}')",
  ).run(campaign);
  const send = (extra = {}, valid = true, domain = shop) => {
    const body = JSON.stringify({
      id: 10,
      financial_status: "paid",
      landing_site: "/?nova_id=" + campaign,
      total_price: "79.90",
      currency: "BRL",
      ...extra,
    });
    return webhooks.POST(
      new Request(base, {
        method: "POST",
        body,
        headers: {
          "x-shopify-shop-domain": domain,
          "x-shopify-topic": "orders/paid",
          "x-shopify-hmac-sha256": valid
            ? createHmac("sha256", "mock").update(body).digest("base64")
            : "bad",
        },
      }),
    );
  };
  assert.equal((await send({}, false)).status, 401);
  await send({ test: true, id: 12 });
  await send({ financial_status: "pending", id: 13 });
  await send({ id: 14 }, true, "other.myshopify.com");
  await send();
  await send();
  assert.deepEqual(
    {
      ...db
        .prepare("SELECT COUNT(*) n,SUM(amount) total FROM nova_sales")
        .get(),
    },
    { n: 1, total: 79.9 },
  );
});
const customer = "1234567890",
  draft = {
    action: "draft",
    customer,
    name: "Teste",
    budget: 20.45,
    keyword: "camisetas",
    country: "2076",
    url: "https://example.org",
    headlines: ["Ver coleção", "Camisetas", "Novos modelos"],
    descriptions: ["Primeira descrição", "Segunda descrição"],
  };
const post = (data) =>
  google.POST(
    new Request(base + "/api/ads/google", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
  );
test("Google OAuth checks state and stores the refresh token encrypted", async () => {
  const state = await start(google, "/api/ads/google", "nova_google");
  const visit = (s) =>
    google.GET(new Request(base + "/api/ads/google?code=mock&state=" + s));
  assert.equal((await visit("incorrect")).status, 403);
  assert.match((await visit(state)).headers.get("location"), /google=ok/);
  assert.match(
    db.prepare("SELECT secret FROM nova_channels WHERE channel='google'").get()
      .secret,
    /^v1:/,
  );
});
test("Google account scoping and reports", async () => {
  owner = "b";
  try {
    assert.equal((await post(draft)).status, 422);
  } finally {
    owner = "a";
  }
  const r = await (await post({ action: "report", customer })).json();
  assert.equal(r.rows[0].customer.currencyCode, "BRL");
  assert.match(calls.at(-1).query, /LAST_7_DAYS/);
});
test("Google failed validation never publishes", async () => {
  calls = [];
  validation = false;
  try {
    assert.equal((await post(draft)).status, 422);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].validateOnly, true);
  } finally {
    validation = true;
  }
});
test("Google status cannot claim success without a campaign ID", async () => {
  confirmed = false;
  try {
    assert.equal((await post(draft)).status, 422);
  } finally {
    confirmed = true;
  }
});
test("Google validates first and creates only paused resources in micros", async () => {
  calls = [];
  assert.match((await (await post(draft)).json()).created, /campaigns\/123$/);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].validateOnly, true);
  const ops = calls[1].mutateOperations.map((x) => Object.values(x)[0].create);
  assert.equal(ops[0].amountMicros, "20450000");
  assert.deepEqual(
    ops.filter((x) => x.status).map((x) => x.status),
    Array(4).fill("PAUSED"),
  );
  assert.deepEqual(unexpected, []);
});
test("Unavailable storage keeps the HTML draft without consuming MP4 quota", async () => {
  db.exec(
    "CREATE TABLE users (clerk_id TEXT,role TEXT); INSERT INTO users VALUES('a','admin')",
  );
  for (const key of [
    "R2_BUCKET",
    "NOVA_RENDER_GH_TOKEN",
    "GITHUB_RENDER_TOKEN",
  ])
    delete process.env[key];
  const render = load("ad-engine/render");
  const payload = {
    productTitle: "Produto",
    brandName: "Teste",
    domain: "example.org",
    hookHeadline: "Oferta de teste",
    templateId: "kinetic-hook",
    ratio: "4:5",
  };
  const result = await render.POST(
    new Request(base, { method: "POST", body: JSON.stringify({ payload }) }),
  );
  const data = await result.json();
  assert.equal(data.mode, "html_only");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM ad_render_jobs").get().n, 0);
  assert.equal(
    db
      .prepare("SELECT status FROM ad_creatives WHERE id=?")
      .get(data.creativeId).status,
    "draft",
  );
});
test("Only a matching render job can confirm an MP4, and it must include the output URL", async () => {
  process.env.RENDER_CALLBACK_SECRET = "fixture";
  const callback = load("ad-engine/render/callback");
  const creativeId = db.prepare("SELECT id FROM ad_creatives").get().id;
  const send = (args) => {
    const body = JSON.stringify({
      creativeId,
      status: "rendered",
      jobId: "job_1",
      ...args,
    });
    return callback.POST(
      new Request(base, {
        method: "POST",
        body,
        headers: {
          "x-nova-render-signature": createHmac("sha256", "fixture")
            .update(body)
            .digest("hex"),
        },
      }),
    );
  };
  const mp4Url = "https://example.org/test.mp4";
  assert.equal((await send({ mp4Url })).status, 404);
  db.prepare(
    "INSERT INTO ad_render_jobs(id,user_id,creative_id,status) VALUES('job_1','a',?,'rendering')",
  ).run(creativeId);
  assert.equal((await send({})).status, 400);
  assert.equal((await send({ mp4Url })).status, 200);
  assert.equal(
    db.prepare("SELECT r2_mp4_url FROM ad_creatives WHERE id=?").get(creativeId)
      .r2_mp4_url,
    mp4Url,
  );
});
test("Meta OAuth rejects a wrong state and persists the authorized account encrypted", async () => {
  const state = await start(
    load("ad-engine/meta/connect"),
    "/api/ad-engine/meta/connect",
    "nova_meta_oauth_state",
  );
  const visit = (s) =>
    load("ad-engine/meta/callback").GET(
      new Request(base + "/api/ad-engine/meta/callback?code=mock&state=" + s),
    );
  assert.match(
    (await visit("bad")).headers.get("location"),
    /meta=invalid_state/,
  );
  const res = await visit(state);
  assert.match(res.headers.get("location"), /meta=connected/);
  const account = db
    .prepare(
      "SELECT * FROM ad_meta_accounts WHERE user_id='a' AND ad_account_id='act_123'",
    )
    .get();
  assert.equal(account.currency, "BRL");
  assert.match(account.access_token_enc, /^v1:/);
  assert.equal(
    res.cookies.get("nova_meta_oauth_state").path,
    "/api/ad-engine/meta",
  );
});
test("Only one worker claims a queued render", async () => {
  const queue = load("cron/render-queue");
  process.env.CRON_SECRET = "mock";
  const { id } = db.prepare("SELECT id FROM ad_creatives").get();
  db.prepare(
    "INSERT INTO ad_render_jobs(id,user_id,creative_id,status,output_url) VALUES('job_2','a',?,'queued','https://example.org/test.html')",
  ).run(id);
  const poll = async () =>
    (
      await queue.POST(
        new Request(base, {
          method: "POST",
          headers: { authorization: "Bearer mock" },
        }),
      )
    ).json();
  const results = await Promise.all([poll(), poll()]);
  assert.deepEqual(
    results.flatMap((x) => x.jobs.map((j) => j.jobId)),
    ["job_2"],
  );
});
test("Preview tracker counts distinct sessions, respects DNT and ignores arbitrary labels", async () => {
  const tracker = load("painel/t");
  const send = (label, dnt = "0") =>
    tracker.POST(
      new Request(base, {
        method: "POST",
        headers: {
          dnt,
          "user-agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130.0 Safari/537.36",
        },
        body: JSON.stringify({
          vid: "visitor01",
          sid: "session01",
          ev: "preview",
          label,
          path: "/",
        }),
      }),
    );
  await send("nova_demo");
  await send("nova_demo");
  await send("ignored");
  await send("nova_preview_ready", "1");
  const result = db
    .prepare(
      "SELECT label,COUNT(DISTINCT sid) n FROM painel_events WHERE ev='preview' GROUP BY label",
    )
    .all();
  assert.deepEqual(
    result.map((x) => ({ ...x })),
    [{ label: "nova_demo", n: 1 }],
  );
  assert.deepEqual(unexpected, []);
});

test("Retire all 14 legacy combinations and restrict NOVA Ads to three paid offers", async () => {
  const { planTotalUsd } = require("../src/lib/ad-engine/plans.ts");
  const stripe = require.resolve("stripe");
  let submitted;
  require.cache[stripe] = {
    id: stripe,
    filename: stripe,
    loaded: true,
    exports: class Stripe {
      checkout = {
        sessions: {
          create: async (data) => {
            submitted = data;
            return { client_secret: "mock" };
          },
        },
      };
    },
  };
  process.env.STRIPE_SECRET_KEY = "mock";
  process.env.NEXT_PUBLIC_APP_URL = "https://novvideos.online";
  const checkout = load("checkout/plans/session");
  const post = (plan,billing) => checkout.POST(new Request(base+"/api/checkout/plans/session",{
    method:"POST", body:JSON.stringify({plan,billing})
  }));
  for(const plan of ["basic","plus","ultra","business","ad_starter","ad_growth","ad_scale"])
    for(const billing of ["monthly","annual"]) assert.equal((await post(plan,billing)).status,410);
  delete process.env.NOVA_ADS_CHECKOUT;
  assert.equal((await post("nova_ads","2w")).status,503);
  assert.equal((await post("nova_ads","0w")).status,410);
  assert.equal(submitted,undefined);
  process.env.NOVA_ADS_CHECKOUT="enabled";
  const {paidOffer} = require("../src/lib/ads/offer.ts");
  const original = globalThis.fetch;
  globalThis.fetch = async () => Response.json({result:[{results:[]}]});
  try {
    for(const [weeks,cents] of [[2,1995],[4,2995],[8,4995]]) {
      assert.equal((await post("nova_ads",weeks+"w")).status,200);
      assert.equal(new URL(submitted.return_url).origin,base);
      assert.equal(submitted.subscription_data.trial_period_days,weeks*7);
      assert.equal(submitted.line_items[0].price_data.unit_amount,cents);
      assert.match(submitted.line_items[0].price_data.product_data.name,new RegExp(`^NOVA Ads · ${weeks} weeks paid access$`));
      assert.equal(submitted.line_items[1].price_data.unit_amount,7995);
      assert.equal(submitted.line_items[1].price_data.product_data.name,"NOVA Ads · monthly renewal");
      assert.equal(submitted.line_items[1].price_data.recurring.interval,"month");
      const sub = {status:"trialing",metadata:submitted.metadata,latest_invoice:{id:"in_a",currency:"usd",status:"paid",amount_paid:0}};
      assert.equal(paidOffer(sub),false);
      sub.latest_invoice.amount_paid=cents;
      assert.equal(paidOffer(sub),true);
      sub.status="active";
      assert.equal(paidOffer(sub),false);
      sub.latest_invoice.amount_paid=7995;
      assert.equal(paidOffer(sub),true);
    }
  } finally { globalThis.fetch=original; delete process.env.NOVA_ADS_CHECKOUT; }
  assert.equal(planTotalUsd("invalid", "monthly"), undefined);
});

test("Shopify direct Admin token works without platform keys and stays private", async () => {
  const route = load("ad-engine/shopify/token");
  delete process.env.SHOPIFY_CLIENT_ID;
  delete process.env.SHOPIFY_CLIENT_SECRET;
  const token = "demo-fixture-token";
  const post = async (action, store = shop, key = undefined) => {
    const r = await route.POST(
      new Request(base + "/api/ad-engine/shopify/token", {
        method: "POST",
        headers: { "content-type": "application/json", origin: base },
        body: JSON.stringify({ action, shop: store, token: key }),
      }),
    );
    const json = await r.json();
    assert(!JSON.stringify(json).includes(token));
    return [r.status, json];
  };
  for (const url of [
    "https://example.org",
    "https://fixture.myshopify.com.bad.net",
    "https://admin.shopify.com/no-store",
    "http://fixture.myshopify.com",
    "https://user@fixture.myshopify.com",
  ]) {
    assert.equal((await post("connect", url, token))[0], 400);
  }
  assert.equal((await post("connect", shop, "invalid-fixture-token"))[0], 401);
  assert.equal((await post("connect", shop, "denied-fixture-token"))[0], 403);
  assert.equal(
    (
      await post(
        "connect",
        "https://admin.shopify.com/store/fixture/products",
        token,
      )
    )[1].count,
    1,
  );
  const saved = db
    .prepare("SELECT * FROM ad_stores WHERE provider='shopify_token'")
    .get();
  assert.match(saved.access_token_enc, /^v1:/);
  assert.equal(saved.shop_domain, shop);
  assert.equal(
    (
      await post(
        "connect",
        "https://fixture.myshopify.com/admin",
        "invalid-fixture-token",
      )
    )[0],
    401,
  );
  assert.equal((await post("sync"))[1].count, 1);
  assert.equal(
    db
      .prepare("SELECT COUNT(*) n FROM ad_products WHERE store_id=?")
      .get(saved.id).n,
    1,
  );
  assert.equal((await post("orders"))[1].count, 1);
  assert.equal((await post("orders"))[1].count, 0);
  owner = "b";
  try {
    for (const cmd of ["disconnect", "sync", "orders"])
      assert.equal((await post(cmd))[0], 404);
  } finally {
    owner = "a";
  }
  assert.equal((await post("disconnect"))[0], 200);
  assert.equal((await post("sync"))[0], 404);
  assert.equal(
    db
      .prepare(
        "SELECT COUNT(*) n FROM ad_stores WHERE provider='shopify_token'",
      )
      .get().n,
    0,
  );
  assert.deepEqual(unexpected, []);
});

test("Meta Business Login uses only the server configuration for permissions", async (t) => {
  const saved = process.env.META_LOGIN_CONFIG_ID;
  t.after(() => {
    if (saved === undefined) delete process.env.META_LOGIN_CONFIG_ID;
    else process.env.META_LOGIN_CONFIG_ID = saved;
  });
  const connect = async () => {
    const req = new Request(base + "/api/ad-engine/meta/connect?config_id=123");
    const res = await load("ad-engine/meta/connect").GET(req);
    return new URL(res.headers.get("location"));
  };
  process.env.META_LOGIN_CONFIG_ID = "456";
  const oauth = await connect();
  assert.equal(oauth.searchParams.get("config_id"), "456");
  assert.equal(oauth.searchParams.has("scope"), false);
  assert.equal(oauth.searchParams.get("redirect_uri"), base + "/api/ad-engine/meta/callback");
  process.env.META_LOGIN_CONFIG_ID = "invalid";
  assert.equal((await connect()).searchParams.get("meta"), "not_configured");
});
