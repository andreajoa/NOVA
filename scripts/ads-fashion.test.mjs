import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
const require = createRequire(import.meta.url);
let owner = "one";
const stub = (path, exports) => {
  require.cache[require.resolve(path)] = { loaded: true, exports };
};
stub("@clerk/nextjs/server", { auth: async () => ({ userId: owner }) });
stub("../src/lib/r2.ts", {
  uploadToR2: async (key) => "https://cdn.example/" + key,
});
Object.assign(process.env, {
  NOVA_CF_ACCOUNT_ID: "fake",
  NOVA_CF_D1_DATABASE_ID: "fake",
  NOVA_CF_API_TOKEN: "mock",
  FAL_KEY: "mock",
  NOVA_VIDEO_PROVIDER: "fal",
  R2_ENDPOINT: "mock",
  R2_PUBLIC_URL: "mock",
  R2_BUCKET: "mock",
  R2_ACCESS_KEY_ID: "mock",
  R2_SECRET_ACCESS_KEY: "mock",
});
const { POST, GET } = require("../src/app/api/ad-engine/fashion/route.ts");
const { drainFashion } = require("../src/lib/ad-engine/fashion-jobs.ts");
const db = new DatabaseSync(":memory:");
db.exec(
  "CREATE TABLE users(id TEXT PRIMARY KEY,clerk_id TEXT,plan TEXT,role TEXT,credits INTEGER,image_gens_used INTEGER); INSERT INTO users VALUES('w','one','plus','admin',500,0)",
);
const balance = () => db.prepare("SELECT credits FROM users").get().credits;
let submits = 0,
  status = "FAILED";
globalThis.fetch = async (url, init) => {
  const { hostname, pathname } = new URL(url);
  if (hostname === "api.cloudflare.com") {
    const { sql, params } = JSON.parse(init.body);
    return Response.json({
      result: [{ results: db.prepare(sql).all(...params) }],
    });
  }
  if (hostname === "token-plan.maas.qwencloudapi.com") {
    assert.equal(init.headers.Authorization, "Bearer sk-sp-test");
    if (init.method === "POST") {
      assert.equal(init.headers["X-DashScope-Async"], "enable");
      const body = JSON.parse(init.body);
      assert.equal(body.model, "happywan");
      assert.equal(body.input.media[0].type, "reference_image");
      assert.equal(body.parameters.duration, 10);
      assert.equal(body.parameters.resolution, "480P");
      return Response.json({
        output: { task_id: "qwen-test-id", task_status: "PENDING" },
      });
    }
    assert.equal(pathname, "/api/v1/tasks/qwen-test-id");
    return Response.json({
      output: {
        task_status: "SUCCEEDED",
        video_url: "https://test.aliyuncs.com/demo.mp4",
      },
    });
  }
  if (hostname === "test.aliyuncs.com") return new Response("0000ftypmock");
  if (hostname === "cdn.fal.media") return new Response("0000ftypmock");
  assert.equal(hostname, "queue.fal.run");
  if (init.method === "POST") {
    if (status === "NO_BALANCE")
      return Response.json(
        { detail: "User is locked. Reason: Exhausted balance. private data" },
        { status: 403 },
      );
    submits++;
    const input = JSON.parse(init.body);
    assert.equal(input.reference_image_urls.length, 2);
    assert.match(input.prompt, /handheld smartphone/);
    return Response.json({ request_id: "mock123" });
  }
  return Response.json(
    pathname.endsWith("/status")
      ? { status }
      : { video: { url: "https://cdn.fal.media/test.mp4" } },
  );
};
const body = {
  mode: "ugc",
  actor: "woman",
  seconds: 10,
  rights: true,
  scene: "Paris",
  narration: "",
  photos: ["https://8.8.8.8/1", "https://8.8.8.8/2"],
  product: {
    brandName: "Demo",
    productTitle: "Vestido",
    domain: "example.org",
    hookHeadline: "Ver vestido",
    templateId: "kinetic-hook",
    ratio: "9:16",
  },
};
const post = (id, extra = {}) =>
  POST(
    new Request("https://example.org", {
      method: "POST",
      body: JSON.stringify({ ...body, id, ...extra }),
      headers: { "Content-Type": "application/json" },
    }),
  );
const read = async () => (await GET(new Request("https://example.org"))).json();
test("fashion rejects missing rights and local images before billing", async () => {
  for (const extra of [{ rights: false }, { photos: ["http://localhost/a"] }])
    assert.equal((await post(randomUUID(), extra)).status, 400);
  assert.equal(balance(), 500);
});
test("fashion duplicate reservation, account isolation, failure and one refund", async () => {
  const id = randomUUID();
  assert.equal((await (await post(id)).json()).state, "queued");
  await post(id);
  assert.equal((await post(randomUUID())).status, 409);
  assert.equal(submits, 1);
  assert.equal(balance(), 260);
  owner = "two";
  assert.equal((await read()).state, "idle");
  owner = "one";
  await Promise.all([read(), drainFashion()]);
  assert.equal((await read()).state, "failed");
  assert.equal(balance(), 500);
});
test("fashion background completion creates one paused draft and survives reload", async () => {
  status = "COMPLETED";
  const id = randomUUID();
  await post(id);
  await Promise.all([drainFashion(), read()]);
  assert.equal(
    (await read()).url,
    "https://cdn.example/fashion/" + id + ".mp4",
  );
  assert.equal(
    db.prepare("SELECT meta_status FROM ad_creatives WHERE id=?").get(id)
      .meta_status,
    "PAUSED",
  );
  await post(id);
  assert.equal(balance(), 260);
  assert.equal(submits, 2);
});
test("Luma uses live product handling in commercial and UGC with no clothing direction", () => {
  const {
    fashionInput,
    fashionSchema,
  } = require("../src/lib/ad-engine/fashion.ts");
  const { kindFor, scenes } = require("../src/lib/ad-engine/product-scene.ts");
  for (const mode of ["commercial", "ugc"]) {
    const product = { ...body.product, productTitle: "Luma Lime" };
    const data = fashionSchema.parse({
      ...body,
      id: randomUUID(),
      mode,
      product,
      scene: scenes.can,
    });
    const input = fashionInput(data);
    assert.equal(kindFor(product.productTitle), "can");
    assert.match(input.prompt, /ring tab/);
    assert.match(input.prompt, /liquid level rises/);
    assert.doesNotMatch(input.prompt, /garment|wardrobe|wearer/);
    assert.deepEqual(input.reference_image_urls, body.photos);
    assert.equal(input.resolution, "480p");
    assert.match(
      input.prompt,
      mode === "commercial" ? /Cinematic product/ : /handheld smartphone/,
    );
  }
  assert.equal(kindFor("Vestido de verão"), "fashion");
  assert.equal(kindFor("Fone sem fio"), "product");
});

test("provider balance failure is sanitized, refunded and visible after reload", async () => {
  status = "NO_BALANCE";
  const before = balance();
  const id = randomUUID();
  const result = await (await post(id)).json();
  assert.equal(result.state, "failed");
  assert.match(result.reason, /sem saldo/);
  assert.doesNotMatch(JSON.stringify(result), /private data/);
  assert.equal((await read()).reason, result.reason);
  assert.equal(balance(), before);
});

test("Qwen plan binds to subscriber, polls original job and never falls back to fal", async () => {
  process.env.NOVA_VIDEO_PROVIDER = "qwen-plan";
  process.env.NOVA_QWEN_VIDEO_KEY = "sk-sp-test";
  process.env.NOVA_QWEN_SUBSCRIBER_ID = "other";
  const before = balance();
  const id = randomUUID();
  assert.equal((await post(id)).status, 503);
  assert.equal(balance(), before);
  process.env.NOVA_QWEN_SUBSCRIBER_ID = "one";
  const submitted = await (await post(id)).json();
  assert.equal(submitted.state, "queued");
  assert.equal((await read()).state, "done");
  assert.equal(balance(), before - 240);
  assert.equal(submits, 2);
});
