import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createRequire } from "node:module";
const {eligible,paidPath,adsOnly} = createRequire(import.meta.url)("../src/lib/ads/access.ts");
test("Paid access requires a current invoice for this account and subscription",()=>{
  const db=new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE users(clerk_id,role,plan,subscription_status,stripe_subscription_id);
    CREATE TABLE video_subscription_cycles(user_id,stripe_subscription_id,stripe_invoice_id,active,period_start,period_end);
    INSERT INTO users VALUES('u','user','nova_ads','active','sub_a');`);
  const allowed=()=>!!db.prepare("SELECT 1 FROM users u WHERE "+eligible).get();
  assert.equal(allowed(),false);
  db.exec("INSERT INTO video_subscription_cycles VALUES('u','sub_a','in_a',1,unixepoch()-100,unixepoch()+100)");
  assert.equal(allowed(),true);
  for (const sql of ["UPDATE users SET plan='trial'","UPDATE users SET subscription_status='past_due'","UPDATE video_subscription_cycles SET active=0","UPDATE video_subscription_cycles SET period_end=unixepoch()","UPDATE video_subscription_cycles SET stripe_subscription_id='sub_b'","UPDATE video_subscription_cycles SET stripe_invoice_id=''"]) {
    db.exec("BEGIN;"+sql); assert.equal(allowed(),false); db.exec("ROLLBACK");
  }
  for(const path of ["/api/ad-engine/scan","/api/product-ad","/api/ads","/dashboard/ads","/api/free-video-generate"]) assert.equal(paidPath(path),true);
  assert.equal(adsOnly("/api/ad-engine/meta/connect"),true);
  assert.equal(paidPath("/pricing"),false);
});

test("Account switch never shows another account's latest action",()=>{
  const {latestActivity}=createRequire(import.meta.url)("../src/lib/ads/activity.ts");
  const plans=["a","b"].map(account=>({account,id:account,config:JSON.stringify({name:account})}));
  const logs=[{id:"b",msg:"reduced"},{id:"a",msg:"paused"},{id:"a",msg:"created"}];
  assert.equal(latestActivity("a",plans,logs).msg,"paused");
  assert.equal(latestActivity("b",plans,logs).name,"b");
  assert.equal(latestActivity("c",plans,logs),undefined);
});

test("Public pricing in both languages hides checkout until enabled", async()=>{
  const require=createRequire(import.meta.url);
  const id=require.resolve("next/headers");
  let lang="pt-BR";
  require.cache[id]={id,filename:id,loaded:true,exports:{headers:async()=>new Headers({"accept-language":lang})}};
  const {OfferPage}=require("../src/components/AdsOffer.tsx");
  const {renderToStaticMarkup}=require("react-dom/server");
  assert.match(renderToStaticMarkup(await OfferPage()), /You run the store/);
  for(const pt of [true,false]){
    delete process.env.NOVA_ADS_CHECKOUT;
    const closed=renderToStaticMarkup(await OfferPage({pt}));
    assert.match(closed,pt?/Escolha o período inicial/:/Choose your initial term/);
    assert.doesNotMatch(closed,/checkout\/plan|Starter|\$99|\$7\/mo|Start Free/);
    assert.match(closed,/79[.,]95/);
    assert.match(closed,/Meta/);
    process.env.NOVA_ADS_CHECKOUT="enabled";
    const open=renderToStaticMarkup(await OfferPage({pricing:true,pt}));
    assert.equal(open.match(/checkout\/plan/g)?.length,3);
    for(const amount of [19,29,49]) assert.match(open,new RegExp(amount+"[.,]95"));
    for(const days of [14,28,56]) assert.match(open,new RegExp(days+"\\s+(?:days|dias)"));
  }
  delete process.env.NOVA_ADS_CHECKOUT;
});

test("Crush-style /start visitor funnel is public, bilingual and keeps checkout gated", async()=>{
  const require=createRequire(import.meta.url);
  const {cleanPublicUrl,extractDomain,guardrailNumbers,perDayCents}=require("../src/lib/ads/blueprint.ts");
  assert.equal(paidPath("/start"),false);
  assert.equal(cleanPublicUrl("mystore.com/item"),"https://mystore.com/item");
  assert.equal(cleanPublicUrl("javascript:alert(1)"),"");
  assert.equal(extractDomain("https://www.mystore.com/p/1"),"mystore.com");
  assert.deepEqual(guardrailNumbers(30),{daily:30,dailyMax:45,monthlyRef:900,minSpend:90});
  assert.equal(perDayCents(1995,2),143);
  assert.equal(perDayCents(2995,4),107);
  assert.equal(perDayCents(4995,8),89);
  const StartFunnel=require("../src/components/StartFunnel.tsx").default;
  const React=require("react");
  const {renderToStaticMarkup}=require("react-dom/server");
  const enHtml=renderToStaticMarkup(React.createElement(StartFunnel,{pt:false,live:false,initialUrl:""}));
  assert.match(enHtml,/What do you want Meta ads to bring you/);
  assert.doesNotMatch(enHtml,/checkout\/plan/);
  const ptHtml=renderToStaticMarkup(React.createElement(StartFunnel,{pt:true,live:false,initialUrl:""}));
  assert.match(ptHtml,/O que você quer que os anúncios na Meta tragam/);
});

test("Server distinguishes visitors, unpaid, legacy, paid, admin and database outage",async()=>{
  const require=createRequire(import.meta.url);
  const id=require.resolve("@clerk/nextjs/server");
  let userId=null,sessionClaims=null,results=[];
  require.cache[id]={id,filename:id,loaded:true,exports:{
    createRouteMatcher:(patterns)=>(req)=>patterns.some(p=>new RegExp("^"+p+"$").test(req.nextUrl.pathname)),
    clerkMiddleware:fn=>req=>fn(async()=>({userId,sessionClaims}),req)
  }};
  const middleware=require("../src/middleware.ts").default;
  const {NextRequest}=require("next/server");
  const check=path=>middleware(new NextRequest("https://www.novvideos.online"+path),{});
  const original=globalThis.fetch;
  globalThis.fetch=async()=>Response.json({result:[{results}]});
  const savedAdminIds=process.env.NOVA_ADMIN_USER_IDS;
  const savedOwner=process.env.OWNER_EMAIL;
  try {
    delete process.env.NOVA_ADMIN_USER_IDS;
    delete process.env.OWNER_EMAIL;
    assert.equal(await check("/sign-in"),undefined);
    assert.equal(await check("/sign-in/sso-callback"),undefined);
    assert.equal(await check("/sign-up"),undefined);
    assert.equal(await check("/start"),undefined);
    assert.equal((await check("/api/ads")).status,401);
    userId="u";
    for(const path of ["/api/ads","/api/ad-engine/scan","/api/product-ad","/api/ad-engine/meta/connect","/api/generate"])
      assert.equal((await check(path)).status,402);
    const unpaidRedirect=new URL((await check("/dashboard/ads")).headers.get("location"));
    assert.equal(unpaidRedirect.pathname,"/pricing");
    assert.equal(unpaidRedirect.searchParams.get("reason"),"subscription");
    // Admin recognized via OWNER_EMAIL in sessionClaims even if D1 users.role is missing
    process.env.OWNER_EMAIL="owner@example.com";
    sessionClaims={email:"owner@example.com"};
    assert.equal(await check("/dashboard/ads"),undefined);
    assert.equal(await check("/api/ads"),undefined);
    sessionClaims=null;
    delete process.env.OWNER_EMAIL;
    // Admin recognized via plan='admin' in D1 even if role column is not set
    results=[{role:"user",plan:"admin"}];
    assert.equal(await check("/dashboard/ads"),undefined);
    // Admin recognized via D1 email matching OWNER_EMAIL even if role/plan are trial
    process.env.OWNER_EMAIL="founder@example.com";
    let callCount=0;
    globalThis.fetch=async()=>{
      callCount++;
      return Response.json({result:[{results:callCount===1?[]:[{email:"founder@example.com"}]}]});
    };
    assert.equal(await check("/dashboard/ads"),undefined);
    delete process.env.OWNER_EMAIL;
    globalThis.fetch=async()=>Response.json({result:[{results}]});
    results=[{role:"user",plan:"basic"}];
    assert.equal(await check("/api/generate"),undefined);
    assert.equal((await check("/api/ads")).status,402);
    results=[{role:"user",plan:"nova_ads"}];
    assert.equal(await check("/api/ads"),undefined);
    globalThis.fetch=async()=>{throw Error("offline")};
    assert.equal((await check("/api/ads")).status,503);
  } finally {
    globalThis.fetch=original;
    if(savedAdminIds===undefined) delete process.env.NOVA_ADMIN_USER_IDS; else process.env.NOVA_ADMIN_USER_IDS=savedAdminIds;
    if(savedOwner===undefined) delete process.env.OWNER_EMAIL; else process.env.OWNER_EMAIL=savedOwner;
  }
});

test("Cron only evaluates connected ad accounts with an eligible owner",()=>{
  const {managedAccounts}=createRequire(import.meta.url)("../src/lib/ads/access.ts");
  const db=new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE users(clerk_id,role,plan,subscription_status,stripe_subscription_id);
    CREATE TABLE video_subscription_cycles(user_id,stripe_subscription_id,stripe_invoice_id,active,period_start,period_end);
    CREATE TABLE ad_meta_accounts(user_id,ad_account_id,status,last_sync_at);
    INSERT INTO ad_meta_accounts VALUES('u','act_1','connected',NULL),('u','act_2','disconnected',NULL);
    INSERT INTO users VALUES('u','user','nova_ads','active','sub_a');
    INSERT INTO video_subscription_cycles VALUES('u','sub_a','in_a',1,unixepoch()-60,unixepoch()+60);`);
  const accounts=()=>db.prepare(managedAccounts).all().map(a=>a.ad_account_id);
  assert.deepEqual(accounts(),["act_1"]);
  db.exec("UPDATE users SET plan='basic'");
  assert.deepEqual(accounts(),[]);
  db.exec("UPDATE users SET plan='nova_ads'; UPDATE video_subscription_cycles SET period_end=unixepoch()");
  assert.deepEqual(accounts(),[]);
});
