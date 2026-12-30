import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
const require = createRequire(import.meta.url);
const clerk = require.resolve("@clerk/nextjs/server");
require.cache[clerk] = {
  loaded: true,
  exports: { auth: async () => ({ userId: "one" }) },
};
Object.assign(process.env, {
  NOVA_CF_ACCOUNT_ID: "fake",
  NOVA_CF_D1_DATABASE_ID: "fake",
  NOVA_CF_API_TOKEN: "mock",
  APP_SECRET: "demo",
  GOOGLE_ADS_CLIENT_ID: "",
  GOOGLE_ADS_CLIENT_SECRET: "",
  GOOGLE_ADS_DEVELOPER_TOKEN: "",
});
const { rows, setup } = require("../src/lib/ads/storage.ts");
const { connectMeta, disconnectMeta } = require("../src/lib/ads/connect.ts");
const { outcome, renew, redistribute } = require("../src/lib/ads/optimize.ts");
const db = new DatabaseSync(":memory:");
let budgets, updates, refuse;
const account = "act_77",
  owner = "one",
  ids = [randomUUID(), randomUUID()];
const plan = {
  daily: 30,
  maximum: 50,
  minimum: 30,
  monthly: 900,
  floor: 20,
  mode: "auto",
  goal: "sale",
  account,
  currency: "BRL",
  target: 3,
  pool: true,
  renew: true,
  link: "https://example.org",
  copy: "Coleção de verão",
  title: "Camiseta",
  image: "https://example.org/demo.png",
};
const data = [0, 1].map((i) => ({
  id: "4" + i,
  set: "2" + i,
  spend: 100,
  impressions: 2500,
  clicks: 12,
  frequency: 4,
  revenue: i ? 520 : 200,
  orders: i ? 5 : 2,
}));
globalThis.fetch = async (url, init) => {
  const { hostname, pathname } = new URL(url);
  if (hostname === "api.cloudflare.com") {
    const { sql, params } = JSON.parse(init.body);
    return Response.json({
      result: [{ results: db.prepare(sql).all(...params) }],
    });
  }
  if (hostname === "googleads.googleapis.com") {
    assert.equal(init.headers.Authorization, "Bearer mock_access_123");
    assert.equal(init.headers["developer-token"], "mock_developer");
    assert.equal(init.headers["login-customer-id"], "1234567890");
    return Response.json({ results: [] });
  }
  assert.equal(hostname, "graph.facebook.com");
  if (pathname.endsWith(account))
    return Response.json({
      id: account,
      account_status: 1,
      name: "Demo",
      currency: "BRL",
    });
  if (pathname.endsWith("/insights"))
    return Response.json({ data: [{ spend: "180" }] });
  const set = pathname.split("/").pop();
  if (init.method === "POST") {
    updates.push(set);
    if (refuse) return Response.json({ success: false });
    budgets[set] = Number(init.body.get("daily_budget"));
    return Response.json({ success: true });
  }
  return Response.json({
    effective_status: "ACTIVE",
    campaign_id: "1" + set[1],
    daily_budget: String(budgets[set]),
  });
};
beforeEach(async () => {
  await setup();
  for (const table of [
    "ad_meta_accounts",
    "ad_creatives",
    "nova_ads",
    "nova_sales",
    "nova_log",
  ])
    db.exec("DELETE FROM " + table);
  budgets = { 20: 3000, 21: 3000 };
  updates = [];
  refuse = false;
  await connectMeta(owner, "77", "test_token_encrypted");
  for (const i of [0, 1])
    await rows(
      "INSERT INTO nova_ads(id,owner,account,config,state,updated) VALUES(?,?,?,?,?,CURRENT_TIMESTAMP)",
      ids[i],
      owner,
      account,
      JSON.stringify(plan),
      JSON.stringify({ campaign: "1" + i, set: "2" + i, ad: "4" + i }),
    );
});
test("Meta token stays encrypted, access is scoped and disconnect requires manual control", async () => {
  const [x] = await rows("SELECT access_token_enc FROM ad_meta_accounts");
  assert.match(x.access_token_enc, /^v1:/);
  await assert.rejects(disconnectMeta(owner, account));
  await disconnectMeta("two", account);
  assert.equal((await rows("SELECT id FROM ad_meta_accounts")).length, 1);
});
test("Google direct report with manager credentials requires no global app", async () => {
  const { POST } = require("../src/app/api/ads/google/route.ts");
  const r = await POST(
    new Request("https://www.novvideos.online/api/ads/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "report",
        customer: "1234567891",
        manager: "1234567890",
        direct: true,
        access: "mock_access_123",
        developer: "mock_developer",
      }),
    }),
  );
  assert.equal(r.status, 200);
  assert.equal((await rows("SELECT * FROM nova_channels")).length, 0);
});
test("Redistribution verifies debit first, maintains total, respects cooldown", async () => {
  await redistribute(owner, account, data);
  await redistribute(owner, account, data);
  assert.deepEqual(updates, ["20", "21"]);
  assert.deepEqual(budgets, { 20: 2700, 21: 3300 });
});
test("No increase if reduction is unconfirmed", async () => {
  refuse = true;
  await assert.rejects(redistribute(owner, account, data));
  assert.deepEqual(updates, ["20"]);
  assert.equal(budgets[21], 3000);
});
test("No allocation for a different owner, missing sales or unapproved plan", async () => {
  await assert.rejects(redistribute("two", account, data), /Reconecte/);
  await redistribute(owner, account, []);
  await rows(
    "UPDATE nova_ads SET config=? WHERE id=?",
    JSON.stringify({ ...plan, pool: false }),
    ids[0],
  );
  await redistribute(owner, account, data);
  assert.deepEqual(updates, []);
});
test("External revenue uses one source, currency and campaign, no Meta addition", async () => {
  const measure = () =>
    outcome(
      owner,
      ids[0],
      { ...plan, source: "novamail" },
      { ad: "40", set: "20" },
      data,
    );
  assert.deepEqual(await measure(), []);
  for (const [source, currency, value] of [
    ["novamail", "BRL", 87],
    ["novamail", "USD", 50],
    ["flownexa", "BRL", 140],
  ])
    await rows(
      "INSERT INTO nova_sales(source,event,id,amount,currency) VALUES(?,?,?,?,?)",
      source,
      randomUUID(),
      ids[0],
      value,
      currency,
    );
  assert.equal((await measure())[0].revenue, 87);
  assert.equal((await measure())[0].orders, 1);
});
test("Fatigue creates one reviewable paused draft per campaign within seven days", async () => {
  await renew(owner, account, data);
  await renew(owner, account, data);
  const drafts = await rows(
    "SELECT * FROM ad_creatives WHERE status='draft' AND meta_status='PAUSED'",
  );
  assert.equal(drafts.length, 2);
  for (const draft of drafts) {
    const payload = JSON.parse(draft.payload_json);
    assert.match(payload.hookHeadline, /^(Meet |Take a closer look at |Discover |In the spotlight )/);
    assert.match(payload.ctaText, /^(View product|Learn more)$/);
  }
  assert.equal(JSON.parse(drafts[0].payload_json).imageUrl, plan.image);
  assert.equal(updates.length, 0);
});
test("Advisor compares store evidence, uses only owner metrics and never writes to Meta", async () => {
  const scanner = require.resolve("../src/lib/ad-engine/scanner.ts");
  require.cache[scanner] = {
    loaded: true,
    exports: {
      scanStoreForMotionAds: async (url, language) => ({
        language: assert.equal(language, "en"),
        domain: new URL(url).host,
        title: "Produto",
        priceLabel: "",
        readinessScore: 70,
        pillars: [
          {
            id: "pixel",
            score: url.endsWith("one") ? 4 : 10,
            maxScore: 10,
            status: "warn",
          },
        ],
      }),
    },
  };
  await rows(
    "INSERT OR REPLACE INTO nova_reports VALUES('other',?,?,CURRENT_TIMESTAMP)",
    account,
    JSON.stringify({ data, currency: "USD" }),
  );
  const { POST } = require("../src/app/api/ads/advisor/route.ts");
  const response = await POST(
    new Request("https://www.novvideos.online/api/ads/advisor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        account,
        goal: "sale",
        currency: "BRL",
        daily: 50,
        urls: ["https://example.org/one", "https://example.org/two"],
        question: "Qual teste iniciar?",
        history: [],
      }),
    }),
  );
  const j = await response.json();
  assert.equal(j.report, null);
  assert.deepEqual(j.comparison, [["Tracking"]]);
  assert.match(j.answer, /Test two headlines/);
  assert.equal(updates.length, 0);
});
test("NovaMail validates signed orders and counts only the linked broadcast once", async () => {
  const { createHmac } = require("node:crypto");
  const handler = require("../src/app/api/webhooks/nova-orders/route.ts");
  const ads = require("../src/app/api/ads/route.ts");
  const post = (data) =>
    ads.POST(
      new Request("https://www.novvideos.online/api/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    );
  const key = Buffer.from("test-only-novamail-secret");
  const id = ids[0],
    broadcast = "bc_example";
  const connected = await post({
    action: "mailLink",
    id,
    key: "whsec_" + key.toString("base64"),
    broadcast,
  });
  assert.equal(connected.status, 200);
  async function send(campaign, valid) {
    const ts = Math.floor(Date.now() / 1000),
      mid = "msg_1";
    const raw = JSON.stringify({
      type: "order.created",
      created_at: new Date().toISOString(),
      data: {
        attributed_campaign: campaign,
        order_id: "134",
        store_id: "s1",
        currency: "brl",
        total: 85.5,
      },
    });
    const sig = createHmac("sha256", key)
      .update(mid + "." + ts + "." + raw)
      .digest("base64");
    return handler.POST(
      new Request(
        "https://www.novvideos.online/api/webhooks/nova-orders?campaign=" + id,
        {
          method: "POST",
          body: raw,
          headers: {
            "webhook-id": mid,
            "webhook-timestamp": String(ts),
            "webhook-signature": valid ? "v1," + sig : "incorrect",
          },
        },
      ),
    );
  }
  assert.equal((await send(broadcast, false)).status, 401);
  assert.equal((await (await send("bc_unrelated", true)).json()).ignored, true);
  assert.equal((await (await send(broadcast, true)).json()).registered, true);
  assert.equal((await (await send(broadcast, true)).json()).registered, false);
  const flow = { action: "recordSale", id, event: "order_1", amount: 12.5 };
  assert.equal((await post(flow)).status, 200);
  assert.equal((await post(flow)).status, 400);
  assert.equal((await rows("SELECT * FROM nova_sales")).length, 2);
  await post({ action: "unlinkMail", id });
  assert.equal((await send(broadcast, true)).status, 401);
});
