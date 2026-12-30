"use client";
export default function SaleLinks({ id, act, busy, currency, connected }) {
  return (
    <details className="my-4">
      <summary className="cursor-pointer">Sales attribution</summary>
      <p>Ad identifier for chat support and your store</p>
      <code>{id}</code>
      <h3>FlowNexa</h3>
      <p>
        Record only paid orders closed in chat. Reuse the same order ID sent by
        the integration to avoid duplicates.
      </p>
      <form
        method="post"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form);
          if (
            !confirm(
              "Confirm paid sale of " +
                currency +
                " " +
                f.get("amount") +
                "? This may affect budget optimization.",
            )
          )
            return;
          if (
            await act("recordSale", {
              id,
              event: f.get("event"),
              amount: Number(f.get("amount")),
            })
          )
            form.reset();
        }}
      >
        <label>
          Unique order ID
          <input
            required
            name="event"
            pattern="[A-Za-z0-9_\-]+"
            maxLength={100}
          />
        </label>
        <label>
          Amount paid in {currency}
          <input
            required
            type="number"
            name="amount"
            min=".01"
            step=".01"
            max="100000000"
          />
        </label>
        <button disabled={busy}>Record paid sale</button>
      </form>
      <h3>NovaMail</h3>
      <p>
        Register this URL for the order.created event in NovaMail. Link the
        email campaign ID that recovers sales for this ad. Use one dedicated
        campaign per ad.
      </p>
      <code>
        https://www.novvideos.online/api/webhooks/nova-orders?campaign={id}
      </code>
      <form
        method="post"
        autoComplete="off"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            secret = form.querySelector("input[type=password]");
          const key = secret.value;
          secret.value = "";
          await act("mailLink", {
            id,
            broadcast: form.elements.broadcast.value,
            key,
          });
        }}
      >
        <label>
          NovaMail campaign ID
          <input required name="broadcast" />
        </label>
        <label>
          NovaMail webhook secret
          <input
            type="password"
            autoComplete="new-password"
            placeholder="whsec_…"
            required
          />
        </label>
        <button disabled={busy}>
          {connected ? "Update link" : "Link campaign"}
        </button>
        {connected && (
          <button
            type="button"
            disabled={busy}
            onClick={() => act("unlinkMail", { id })}
          >
            Remove link
          </button>
        )}
      </form>
    </details>
  );
}
