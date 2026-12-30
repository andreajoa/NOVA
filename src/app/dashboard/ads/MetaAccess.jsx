"use client";
import { useState } from "react";
export default function MetaAccess({ accounts, act, busy, oauth }) {
  const [message, set] = useState("");
  return (
    <section>
      <h2>Meta Ads</h2>
      {oauth && <a href="/api/ad-engine/meta/connect">Sign in with Facebook ↗</a>}
      <details open={!accounts.length}>
        <summary className="cursor-pointer">
          Connect with your own Marketing API token
        </summary>
        <p>
          For ad accounts you manage. Use a user or system user token authorized
          for the ad account and Facebook Page. Reporting requires ads_read and
          paused campaign creation requires ads_management and Page permissions.
        </p>
        <form
          method="post"
          autoComplete="off"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            const token = form.querySelector("input[type=password]").value;
            form.querySelector("input[type=password]").value = "";
            set("Verifying with Meta…");
            const result = await act("connectMeta", {
              account: f.get("account"),
              token,
            });
            set(
              result?.account
                ? "Account verified. Refresh results to test reporting."
                : "Check the notice above.",
            );
          }}
        >
          <label>
            Ad account ID
            <input
              required
              name="account"
              pattern="(act_)?[0-9]+"
              placeholder="act_123456789"
            />
          </label>
          <label>
            Meta access token
            <input
              required
              minLength={12}
              type="password"
              autoComplete="new-password"
              maxLength={4096}
            />
          </label>
          <p>
            The token is stored encrypted. When it expires, enter a new one for
            the same account.
          </p>
          <button disabled={busy}>Verify and connect</button>
        </form>
      </details>
      <output aria-live="polite">{message}</output>
      {accounts.map((a) => (
        <div key={a.ad_account_id}>
          {a.account_name} · {a.currency}{" "}
          <button
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  "Remove NOVA access? Active campaigns keep running on Meta.",
                )
              )
                act("disconnectMeta", { account: a.ad_account_id });
            }}
          >
            Disconnect
          </button>
        </div>
      ))}
    </section>
  );
}
