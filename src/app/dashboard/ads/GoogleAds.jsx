"use client";
import { useState } from "react";
export default function GoogleAds({ connected,oauth }) {
  const [direct,toggle]=useState(!connected),[msg, status] = useState(""),
    [results, show] = useState([]),
    [busy, wait] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const form=e.currentTarget; const f = new FormData(form),
      action = e.nativeEvent.submitter?.value||"report";
    wait(true);
    try {
      const r = await fetch("/api/ads/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(f),
          action,direct,
          headlines: f.getAll("h"),
          descriptions: f.getAll("d"),
          budget: Number(f.get("budget")),
        }),
      });
      const j = await r.json();
      status(j.error || j.created || (r.ok?"Last 7 days":"Access unavailable"));
      show(j.rows || []);
    } catch {
      status("Check Google Ads before retrying.");
    } finally {
      form.querySelectorAll('input[type="password"]').forEach(el=>{el.value=""}); wait(false);
    }
  }
  return (
    <>
      <h2>Google Ads</h2>
      {oauth&&<a href="/api/ads/google">
        {connected ? "Reconnect" : "Connect"} Google Ads ↗
      </a>}
      {connected&&<button type="button" onClick={()=>toggle(!direct)}>{direct?"Use connected account":"Use temporary credentials"}</button>}
      {(connected||direct) && (
        <form method="post" autoComplete="off" onSubmit={submit}>
          {direct&&<>
          <p>Run a report or create a paused draft using your own API credentials. Tokens are used only for this request.</p>
          <label>Google Ads OAuth access token<input type="password" autoComplete="new-password" name="access" required /></label>
          <label>Google Ads developer token<input type="password" autoComplete="new-password" name="developer" required /></label>
          </>}
          <label>Manager account ID (if applicable)<input name="manager" pattern="[0-9]{10}" /></label>
          <label>
            Google Ads customer ID
            <input name="customer" required pattern="[0-9]{10}" />
          </label>
          <button disabled={busy} value="report" formNoValidate>
            Fetch results
          </button>
          {results.map((r) => (
            <p key={r.campaign.id}>
              {r.campaign.name} · {r.campaign.status} ·{" "}
              {r.customer.currencyCode} {Number(r.metrics.costMicros) / 1e6} ·{" "}
              {r.metrics.conversions} conversions
            </p>
          ))}
          <details>
            <summary>New Search campaign</summary>
            {[
              ["name", "Name"],
              ["keyword", "Keyword"],
              ["url", "HTTPS destination"],
              ["budget", "Daily budget in account currency"],
              ["h", "Headline 1"],
              ["h", "Headline 2"],
              ["h", "Headline 3"],
              ["d", "Description 1"],
              ["d", "Description 2"],
            ].map(([name, label]) => (
              <label key={label}>
                {label}
                <input
                  name={name}
                  required
                  maxLength={name === "url" ? 1900 : name === "d" ? 90 : 30}
                />
              </label>
            ))}
            <select name="country">
              <option value="2840">United States</option>
              <option value="2076">Brazil</option>
              <option value="2620">Portugal</option>
            </select>
            <label>
              <input type="checkbox" required /> Does not contain EU political
              advertising.
            </label>
            <button disabled={busy} value="draft">
              Validate and create paused
            </button>
          </details>
          <output>{msg}</output>
        </form>
      )}
    </>
  );
}
