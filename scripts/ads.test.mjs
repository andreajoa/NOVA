import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { decision, metric } from "../src/lib/ads/policy";
import { setup, rows } from "../src/lib/ads/storage";
import { encryptToken, signHmacHex } from "../src/lib/ad-engine/crypto";
import { manage, sync } from "../src/lib/ads/manager";
import { POST } from "../src/app/api/webhooks/ads/route";
const plan = {
  mode: "auto",
  daily: 30,
  maximum: 45,
  minimum: 100,
  target: 3,
  monthly: 900,
};
const raw = {
  ad_id: "104",
  adset_id: "102",
  ad_name: "A",
  campaign_name: "C",
  spend: "120",
  clicks: "24",
  impressions: "400",
  frequency: "1.2",
  actions: [
    { action_type: "purchase", value: "4" },
    { action_type: "omni_purchase", value: "4" },
  ],
  action_values: [{ action_type: "purchase", value: "600" }],
};
const m = metric(raw);
test("no double counting; caps, manual and insufficient data", () => {
  assert.equal(m.orders, 4);
  assert.equal(decision(plan, [m], 100, 30).amount, 33);
  assert.equal(decision(plan, [m], 100, 44).amount, 45);
  assert.equal(decision(plan, [m], 880, 30).action, "pause");
  assert.equal(decision(plan, [{ ...m, revenue: 0 }], 300, 30).action, "pause");
  assert.equal(decision(plan, [], 10, 30).action, "hold");
  assert.equal(
    decision({ ...plan, mode: "manual" }, [m], 100, 30).action,
    "hold",
  );
});
test("D1, scoped access, paused campaign, retry, pagination, cooldown and signed sales", async () => {
  Object.assign(process.env, {
    NOVA_CF_ACCOUNT_ID: "example",
    NOVA_CF_D1_DATABASE_ID: "test",
    NOVA_CF_API_TOKEN: "fake",
    APP_SECRET: "testing",
  });
  const db = new DatabaseSync(":memory:");
  const calls = [];
  let fail = true;
  globalThis.fetch = async (url, init) => {
    const path = new URL(String(url));
    if (path.hostname === "api.cloudflare.com") {
      const { sql, params } = JSON.parse(String(init?.body));
      return Response.json({
        result: [{ results: db.prepare(sql).all(...params) }],
      });
    }
    assert.equal(path.hostname, "graph.facebook.com");
    if (init?.method === "POST") {
      const body = new URLSearchParams(String(init.body));
      assert.notEqual(body.get("status"), "ACTIVE");
      if (fail && path.pathname.endsWith("adsets")) {
        fail = false;
        return Response.json({ error: { code: 400 } }, { status: 400 });
      }
      calls.push(path.pathname.split("/").pop() || "");
      return Response.json({ id: String(100 + calls.length) });
    }
    if (path.pathname.endsWith("/102"))
      return Response.json({
        campaign_id: "101",
        effective_status: "ACTIVE",
        daily_budget: "3000",
      });
    if (path.pathname.endsWith("/101/insights"))
      return Response.json({ data: [{ spend: 100 }] });
    return Response.json(
      path.searchParams.has("after")
        ? { data: [raw] }
        : { data: [], paging: { next: "next", cursors: { after: "cursor" } } },
    );
  };
  await setup();
  const id = crypto.randomUUID(),
    config = {
      ...plan,
      page: "11",
      country: "BR",
      account: "act_9",
      currency: "BRL",
      name: "Demo",
      variant: "Comparação B",
      title: "Teste",
      copy: "Teste",
      image: "https://example.org/image.png",
      link: "https://example.org/",
      goal: "sale",
      pixel: "55",
    };
  await rows(
    "INSERT INTO ad_meta_accounts(id,user_id,ad_account_id,currency,access_token_enc) VALUES('x','a','act_9','BRL',?)",
    encryptToken("test"),
  );
  await rows(
    "INSERT INTO nova_ads(id,owner,account,state,config) VALUES(?,'a','act_9','{}',?)",
    id,
    JSON.stringify(config),
  );
  await assert.rejects(manage("b", id, "build"));
  await assert.rejects(manage("a", id, "build"));
  await manage("a", id, "build");
  await manage("a", id, "build");
  assert.deepEqual(calls, [
    "campaigns",
    "adsets",
    "adcreatives",
    "ads",
    "adcreatives",
    "ads",
  ]);
  const data = await sync("a", "act_9");
  assert.equal(data.length, 1);
  await manage("a", id, "evaluate", data);
  await manage("a", id, "evaluate", data);
  assert.equal(calls.filter((x) => x === "102").length, 1);
  await rows(
    "INSERT INTO nova_channels VALUES('a','flownexa',?)",
    encryptToken("sale"),
  );
  const ts = String(Math.floor(Date.now() / 1000)),
    body = JSON.stringify({
      source: "flownexa",
      event: "sale1",
      nova_id: id,
      amount: 12,
      currency: "BRL",
    });
  const sale = (key) =>
    POST(
      new Request("https://example.org", {
        method: "POST",
        body,
        headers: {
          "x-nova-time": ts,
          "x-nova-signature": signHmacHex(ts + "." + body, key),
        },
      }),
    );
  assert.equal((await sale("invalid")).status, 401);
  await sale("sale");
  await sale("sale");
  assert.equal((await rows("SELECT * FROM nova_sales")).length, 1);
  db.close();
});

test("login and OAuth preserve each NOVA host behind the production proxy", async () => {
  const { novaOrigin } = await import("../src/lib/ads/origin");
  for (const host of ["www.novvideos.online", "novvideos.online"]) {
    const req = new Request("http://localhost:3000/dashboard", {
      headers: { "x-forwarded-host": host },
    });
    assert.equal(novaOrigin(req), "https://" + host);
    const direct = new Request("https://" + host, {
      headers: { "x-forwarded-host": "unrelated.example", host },
    });
    assert.equal(novaOrigin(direct), "https://" + host);
  }
});
