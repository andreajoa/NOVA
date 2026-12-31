"use client";
import { productScanBody } from "@/lib/ads/product-scan";
import { latestActivity } from "@/lib/ads/activity";
import { BLUEPRINT_STORAGE_KEY } from "@/lib/ads/blueprint";
import SaleLinks from "./SaleLinks";
import Advisor from "./Advisor";
import MetaAccess from "./MetaAccess";
import GoogleAds from "./GoogleAds";
import Link from "next/link";
import ShopifyToken from "@/components/ad-engine/ShopifyToken";
import { useEffect, useState } from "react";
import s from "./panel.module.css";
export default function Ads() {
  const [data, set] = useState({}),
    [account, pick] = useState(""),
    [msg, notify] = useState(""),
    [busy, wait] = useState(false),
    [margin, setMargin] = useState(""),
    [mode, choose] = useState("manual"),
    [pool, group] = useState(false),
    [goal, aim] = useState("traffic"),
    [key, reveal] = useState(""),
    [draft, prepare] = useState({}),
    [tab, open] = useState("Create");
  const accounts = data.accounts || [],
    current = accounts.find((a) => a.ad_account_id === account) || accounts[0],
    id = current?.ad_account_id;
  const report = data.reports?.find((r) => r.account === id),
    metrics = JSON.parse(report?.data || "{}").data || [];
  const total = (field) => metrics.reduce((a, b) => a + b[field], 0),
    money = (n) =>
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: current?.currency || "USD",
      }).format(n);
  const latest = latestActivity(id, data.plans, data.logs);
  function downloadPlan(form) {
    const c = Object.fromEntries(new FormData(form));
    const summary = [
      "NOVA Ads • Campaign plan",
      c.name || "Draft",
      "Objective — " + form.querySelector("select").selectedOptions[0].text,
      "Destination — " + c.link,
      "Headline — " + c.title,
      "Variant — " + c.variant,
      "Copy — " + c.copy,
      "Image — " + c.image,
      "Video — " + (data.files?.find((v) => v.id === c.creative)?.title || ""),
      "Country — " + c.country,
      "Currency — " + (current?.currency || c.currency || "USD"),
      "Daily budget — " + c.daily,
      "Daily maximum — " + c.maximum,
      "Monthly reference budget — " + c.monthly,
      "Target ROAS — " + c.target,
      "Minimum spend before evaluation — " + c.minimum,
      "Mode — " + mode,
      "This file does not publish ads.",
    ];
    const url = URL.createObjectURL(
      new Blob([summary.join("\n")], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "NOVA-campaign-plan.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    window.gtag?.("event", "nova_plan_download");
  }
  async function refresh() {
    const r = await fetch("/api/ads", { cache: "no-store" });
    if (!r.ok) throw Error("Could not load the dashboard.");
    set(await r.json());
  }
  useEffect(() => {
    const restore = setTimeout(() => {
      try {
        const saved = window.sessionStorage.getItem(BLUEPRINT_STORAGE_KEY);
        if (saved) {
          const bp = JSON.parse(saved);
          if (["sale", "lead", "whatsapp", "booking", "traffic"].includes(bp.goal))
            aim(bp.goal);
          if (bp.goal === "sale" && ["manual", "assist", "auto"].includes(bp.mode))
            choose(bp.mode);
          if (bp.url || bp.daily) {
            prepare((prev) => ({
              ...prev,
              ...(typeof bp.url === "string" && bp.url ? { link: bp.url } : {}),
              ...(Number.isFinite(Number(bp.daily)) && Number(bp.daily) > 0
                ? { daily: Number(bp.daily) }
                : {}),
            }));
          }
          window.sessionStorage.removeItem(BLUEPRINT_STORAGE_KEY);
        }
      } catch {
        // Ignore storage errors.
      }
    }, 0);
    Promise.resolve()
      .then(refresh)
      .catch((e) => notify(e.message));
    return () => clearTimeout(restore);
  }, []);
  async function act(action, body = {}) {
    if (busy) return;
    wait(true);
    notify("Processing…");
    try {
      const r = await fetch("/api/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, account: id, ...body }),
      });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      if (j.secret) reveal(j.secret);
      if(action==="connectMeta")pick(j.account)
      if(action==="disconnectMeta")pick("")
      notify(
        action === "create"
          ? "Ad submitted in paused mode. Review it on Meta."
          : "Done. Check the activity log.",
      );
      return j;
    } catch (e) {
      notify(e.message);
    } finally {
      try {
        await refresh();
      } catch {
        notify("Refresh the dashboard before retrying.");
      }
      wait(false);
      if (action === "create") open("Campaigns");
    }
  }
  async function scan() {
    wait(true);
    notify("Reading product page…");
    try {
      const r = await fetch("/api/ad-engine/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: productScanBody(draft.link),
      });
      const j = await r.json();
      if (!r.ok) throw Error();
      prepare({
        ...draft,
        name: j.title.slice(0, 90),
        title: j.samplePayload.hookHeadline,
        copy: j.samplePayload.subheadline,
        image: j.imageUrl,
        hooks: j.hooks,
      });
      notify("Review the offer and destination.");
    } catch {
      notify("Enter the details manually or try another link.");
    } finally {
      wait(false);
    }
  }
  const field = (label, name, type = "text") => (
    <label>
      {label}
      <input
        type={type}
        required={name !== "image"}
        name={name}
        value={draft[name] || ""}
        onChange={(e) => prepare({ ...draft, [name]: e.target.value })}
      />
    </label>
  );
  return (
    <div className={s.panel}>
      <div className={s.head}>
        <div>
          <h1>NOVA Ads</h1>
          <p>Instagram and Facebook</p>
        </div>
        <Link href="/dashboard/ad-engine?tab=studio">Open editor ↗</Link>
      </div>
      {id && <article>
        <strong>{current.account_name} · Meta · last 7 days</strong>
        {report ? <>
          <div className={s.grid}>
            <p>Spend<br/><strong>{money(total("spend"))}</strong></p>
            <p>Attributed purchases<br/><strong>{total("orders")}</strong></p>
            <p>Attributed revenue<br/><strong>{money(total("revenue"))}</strong></p>
            <p>ROAS<br/><strong>{total("spend") ? (total("revenue")/total("spend")).toFixed(2)+"×" : "—"}</strong></p>
          </div>
          <small>Ads in this report · {report.checked} UTC · Do not add these to orders imported from your store.</small>
        </> : <p>Refresh to retrieve Meta results.</p>}
        {latest && <p>Latest NOVA activity · {latest.created} UTC<br/>{latest.name} · {latest.msg}</p>}
        <button disabled={busy} onClick={()=>act("sync")}>Refresh results</button>
        <button onClick={()=>open("Campaigns")}>View activity</button>
      </article>}
      <p>Campaigns start paused. Before activating, check your account and set up billing or add funds on <a href="https://adsmanager.facebook.com/" target="_blank" rel="noreferrer">Meta ↗</a>. Ad spend is separate. Pause the campaign to stop spending.</p>
      <div className={s.bar}>
        {["Create", "Strategy", "Campaigns", "Results", "Connections"].map((x) => (
          <button key={x} onClick={() => open(x)} aria-pressed={tab === x}>
            {x}
          </button>
        ))}
      </div>
      {accounts.length > 0 ? (
        <label>
          Ad account
          <select value={id} onChange={(e) => pick(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.ad_account_id} value={a.ad_account_id}>
                {a.account_name} · {a.currency} · {a.ad_account_id}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p>
          {data.metaReady ? (
            <a href="/api/ad-engine/meta/connect">
              Connect Meta to submit campaigns ↗
            </a>
          ) : (
            <button onClick={()=>open("Connections")}>Connect Meta with your own token →</button>
          )}
        </p>
      )}
      <output aria-live="polite">{msg}</output>
      {tab==="Strategy"&&<Advisor key={id} account={id} currency={current?.currency} draft={draft} prepare={prepare} goal={goal} aim={aim} go={()=>{choose("manual");group(false);open("Create")}}/>}
      {tab === "Create" && (
        <form
          key={id}
          onSubmit={(e) => {
            e.preventDefault();
            if (!id) return downloadPlan(e.currentTarget);
            const c = Object.fromEntries(new FormData(e.currentTarget));
            for (const n of [
              "daily",
              "monthly",
              "maximum",
              "minimum",
              "target",
            ])
              c[n] = Number(c[n]);
            act("create", {
              id: crypto.randomUUID(),
              config: {
                ...c,
                account: id,
                currency: current.currency,
                pixel: c.pixel || "",
                renew: c.renew==="on",
                pool:mode==="auto"&&c.pool==="on",
                floor:c.floor?Number(c.floor):undefined,
                mode,
                goal,
              },
              authorized: !!c.authorized,
            });
          }}
        >
          <h2>1. What are you advertising?</h2>
          <a
            href="https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=ALL"
            target="_blank"
            rel="noreferrer"
          >
            Research competitors in the Meta Ad Library ↗
          </a>
          <div className={s.grid}>
            <label>
              Objective
              <select
                value={goal}
                onChange={(e) => {
                  aim(e.target.value);
                  choose("manual"); group(false);
                }}
              >
                <option value="traffic">Website visits</option>
                <option value="sale">Website purchases</option>
                <option value="lead">Website leads</option>
                <option value="whatsapp">WhatsApp link clicks</option>
                <option value="booking">Booking page visits</option>
              </select>
            </label>
            {field("Destination URL (https://)", "link", "url")}
          </div>
          <button type="button" disabled={busy || !draft.link} onClick={scan}>
            Import product and suggest ad copy
          </button>
          {draft.link&&<Link href={"/dashboard/ad-engine?tab=products&url="+encodeURIComponent(draft.link)}>Create a product video, UGC ad or commercial →</Link>}
          {draft.hooks?.map((h, i) => (
            <button
              type="button"
              key={i}
              onClick={() =>
                prepare({ ...draft, title: h.headline, copy: h.subheadline })
              }
            >
              {h.headline}
            </button>
          ))}
          <div className={s.grid}>
            {field("Campaign name", "name")}
            {field("Ad headline", "title")}
            <label>
              Second headline for an A/B test (optional)
              <input
                name="variant"
                maxLength={100}
                placeholder="Meta splits the same budget"
              />
            </label>
            {field("Primary text", "copy")}
            {field("Image URL (if not using video)", "image", "url")}
            <label>
              Studio video
              <select name="creative">
                <option value="">Use image</option>
                {data.files?.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <h2>2. Audience and budget</h2>
          <p>
            Broad targeting in the selected country. Only campaigns outside
            Meta’s special ad categories are supported. Campaign amounts in{" "}
            {current?.currency || "the selected currency"}.
          </p>
          <div className={s.grid}>
            {id ? (
              field("Facebook Page ID", "page")
            ) : (
              <label>
                Currency
                <select name="currency">
                  {["USD", "EUR", "GBP", "CAD", "AUD", "BRL"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Country (two-letter code)
              <input
                name="country"
                defaultValue="US"
                pattern="[A-Z]{2}"
                required
              />
            </label>
            {id &&
              ["sale", "lead"].includes(goal) &&
              field("Pixel ID", "pixel")}
            {[
              ["daily", "Daily budget", 30],
              ["maximum", "Daily maximum", 45],
              ["monthly", "Monthly reference budget", 900],
              ["target", "Target ROAS", 3],
              ["minimum", "Minimum spend before evaluation", 100],
            ].map(([n, l, v]) => (
              <label key={n}>
                {l}
                <input
                  name={n}
                  type="number"
                  min="0.1"
                  step=".01"
                  defaultValue={draft.daily ? ({daily:draft.daily,maximum:Math.max(v,draft.daily),monthly:Math.max(v,Math.round(draft.daily*3000)/100)}[n]??v):v}
                  required
                />
              </label>
            ))}
            <label>
              Management
              <select value={mode} onChange={(e) => {choose(e.target.value);group(false)}}>
                <option value="manual">Manual</option>
                {goal === "sale" && (
                  <>
                    <option value="assist">Recommendations for approval</option>
                    <option value="auto">Autopilot</option>
                  </>
                )}
              </select>
            </label>
          </div>
          <p>
            Your campaign starts paused. Activate it on Meta. The monthly
            budget guides automation but does not guarantee a spending cap.
            Manual mode makes no automatic changes.
          </p>
          {id&&<label><input type="checkbox" name="renew"/> Create a weekly draft after at least 1,000 impressions, frequency of 3 or more and CTR below 1%. Review before publishing.</label>}
          {id&&mode!=="manual"&&<>
          <label>Sales source for ROAS<select name="source">
          <option value="meta">Meta</option><option value="shopify">Shopify</option><option value="flownexa">FlowNexa</option><option value="novamail">NovaMail</option></select></label>
          <p>Select one up-to-date source. Performance adjustments wait for attributed external sales in the campaign currency. Budget limits still apply.</p>
          </>}
          {id&&mode==="auto"&&<div>
          <label><input type="checkbox" name="pool" checked={pool} onChange={e=>group(e.target.checked)}/> Reallocate spend between authorized campaigns in this account</label>
          {pool&&<><p>NOVA increases a budget only after confirming an equal reduction in another campaign with the same sales source. Adjustments are limited to 10% every 24 hours. If the increase fails, the reduction remains.</p><label>Daily minimum after reallocation<input type="number" name="floor" required min="1" step=".01" placeholder="Below the daily budget"/></label></>}
          </div>}
          {id && mode === "auto" && (
            <label>
              <input type="checkbox" name="authorized" required /> I authorize
              pauses and budget changes of up to 10% per day after activation.
              NOVA uses purchases and ROAS from the last seven days.
            </label>
          )}
          <button
            type="button"
            className={!id ? s.primary : ""}
            onClick={(e) => downloadPlan(e.currentTarget.form)}
          >
            Download campaign plan
          </button>
          {id && (
            <button className={s.primary} disabled={busy}>
              Create paused campaign →
            </button>
          )}
        </form>
      )}
      {tab === "Campaigns" && (
        <>
          <h2>Campaigns created here</h2>
          {!data.plans?.some((x) => x.account === id) && (
            <p>No campaigns in this account.</p>
          )}
          {data.plans
            ?.filter((x) => x.account === id)
            .map((x) => {
              const p = JSON.parse(x.config),
                a = JSON.parse(x.state);
              return (
                <article key={x.id}>
                  <strong>
                    {p.name} · {p.mode} · {p.source||"meta"} {p.pool?"· Reallocation":""}
                  </strong>
                  <p>
                    {a.ad ? "Ad " + a.ad : "Setup incomplete"} ·{" "}
                    {a.last || "Check current status on Meta"}
                  </p>
                  {(!a.ad || (p.variant && !a.adB)) && (
                    <button
                      disabled={busy || !!a.pending}
                      onClick={() => act("build", { id: x.id })}
                    >
                      Resume setup
                    </button>
                  )}
                  {p.renew&&<Link href="/dashboard/ad-engine?tab=drafts">Review versions in the studio →</Link>}
                  {a.adB && <p>Variant B · {a.adB}</p>}
                  {a.campaign && (
                    <button
                      disabled={busy}
                      onClick={() => act("pause", { id: x.id })}
                    >
                      Pause on Meta
                    </button>
                  )}
                  {p.mode !== "manual" && (
                    <>
                      <button
                        disabled={busy}
                        onClick={() => act("stop", { id: x.id })}
                      >
                        Switch to manual
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => act("evaluate", { id: x.id })}
                      >
                        Evaluate rules
                      </button>
                    </>
                  )}
                  {p.mode === "assist" && a.last && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        act("apply", { id: x.id, expected: a.last })
                      }
                    >
                      Apply recommendation
                    </button>
                  )}
                  <SaleLinks id={x.id} act={act} busy={busy} currency={p.currency} connected={data.channels?.some(c=>c.channel==="mail:"+x.id)}/>
                  {data.sales
                    .filter((y) => y.id === x.id)
                    .map((y) => (
                      <p key={y.source + y.currency}>
                        {y.source} · {y.orders} sales · {y.currency} {y.total}
                      </p>
                    ))}
                  {data.logs
                    .filter((y) => y.id === x.id)
                    .map((l, i) => (
                      <p key={i}>
                        {l.created} UTC · {l.msg}
                      </p>
                    ))}
                </article>
              );
            })}
          <a
            href="https://adsmanager.facebook.com/"
            target="_blank"
            rel="noreferrer"
          >
            Open Meta Ads Manager ↗
          </a>
        </>
      )}
      {tab === "Results" && (
        <>
          <h2>Last 7 days · Meta</h2>
          <button disabled={busy || !id} onClick={() => act("sync")}>
            Sync now
          </button>
          {report && (
            <>
              <p>Retrieved at {report.checked} UTC</p>
              <label>
                Contribution margin before ads (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={margin}
                  onChange={(e) => setMargin(e.target.value)}
                />
              </label>
              {margin !== "" && +margin >= 0 && +margin <= 100 && (
                <p>
                  Estimated profit after ads, before fixed costs ·{" "}
                  {money(
                    (total("revenue") * Number(margin)) / 100 - total("spend"),
                  )}
                </p>
              )}
              <div className={s.grid}>
                {Object.entries({
                  Spend: money(total("spend")),
                  "Attributed revenue": money(total("revenue")),
                  ROAS: total("spend")
                    ? (total("revenue") / total("spend")).toFixed(2)
                    : "—",
                  "Cost per purchase": total("orders")
                    ? money(total("spend") / total("orders"))
                    : "—",
                }).map(([k, v]) => (
                  <article key={k}>
                    {k}
                    <h2>{v}</h2>
                  </article>
                ))}
              </div>
              {metrics.map((m) => (
                <article key={m.id}>
                  {m.name} · {m.campaign}
                  <p>
                    ROAS {m.spend ? (m.revenue / m.spend).toFixed(2) : "—"} ·
                    Frequency {m.frequency.toFixed(2)} · CTR{" "}
                    {m.impressions
                      ? ((100 * m.clicks) / m.impressions).toFixed(2) + "%"
                      : "—"}
                  </p>
                  <p>
                    {money(m.spend)} · {m.clicks} clicks · {m.orders} purchases ·{" "}
                    {money(m.revenue)} in revenue
                  </p>
                </article>
              ))}
            </>
          )}
        </>
      )}
      {tab === "Connections" && (
        <>
          <h2>Accounts</h2>
          <MetaAccess accounts={accounts} act={act} busy={busy} oauth={data.metaReady}/>
          <ShopifyToken onRefresh={refresh} />
          <GoogleAds oauth={data.googleReady} connected={!!data.googleReady&&data.channels?.some(x=>x.channel==="google")}/>
          <h2>External sales</h2>
          <p>
            Send signed orders with nova_id to /api/webhooks/ads. Each new
            key replaces the previous one.
          </p>
          {["flownexa", "novamail"].map((c) => (
            <button
              disabled={busy}
              key={c}
              onClick={() => {
                if (
                  !data.channels?.some((x) => x.channel === c) ||
                  confirm("Replace the key used by " + c + "?")
                )
                  act("key", { channel: c });
              }}
            >
              Generate key · {c}
            </button>
          ))}
          {key && (
            <article>
              Copy now <code>{key}</code>
              <button onClick={() => reveal("")}>Hide</button>
            </article>
          )}
        </>
      )}
    </div>
  );
}
