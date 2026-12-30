"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Store = { shop_domain: string; last_sync_at: string };
type Action = "connect" | "sync" | "orders" | "disconnect";
const endpoint = "/api/ad-engine/shopify/token";
const input =
  "mt-2 block h-12 w-full min-w-0 rounded-xl border border-white/20 bg-black/30 px-3 text-base text-white outline-none focus:border-[#d6fa56]";
const button =
  "cursor-pointer rounded-xl border border-white/20 px-4 py-2 text-sm font-medium disabled:opacity-50";
async function list() {
  const response = await fetch(endpoint, { cache: "no-store" });
  if (!response.ok) throw Error();
  return (await response.json()).stores as Store[];
}
export default function ShopifyToken({
  onRefresh,
}: {
  onRefresh?: () => Promise<void>;
}) {
  const [stores, setStores] = useState<Store[]>([]);
  const [next, setNext] = useState<{
    shop: string;
    action: Action;
    cursor: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [shop, setShop] = useState("");
  const token = useRef<HTMLInputElement>(null);
  const [message, notify] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    list()
      .then((items) => {
        if (active) setStores(items);
      })
      .catch(() => {
        if (active) {
          setFailed(true);
          notify("Could not load stores. Refresh the page.");
        }
      });
    return () => {
      active = false;
    };
  }, []);
  async function send(action: Action, domain: string, cursor?: string) {
    if (busy) return;
    if (
      action === "disconnect" &&
      !confirm(
        "Disconnect " +
          domain +
          "? NOVA will remove the token and keep imported products and sales.",
      )
    )
      return;
    setBusy(true);
    setFailed(false);
    notify(
      action === "disconnect" ? "Disconnecting…" : "Contacting Shopify…",
    );
    const secret =
      action === "connect" ? token.current?.value.trim() : undefined;
    if (token.current) token.current.value = "";
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, shop: domain, token: secret, cursor }),
      });
      const json = await response.json();
      if (!response.ok) {
        setFailed(true);
        notify(json.error || "Could not complete the connection.");
        return;
      }
      setNext(
        json.cursor
          ? {
              shop: json.shop,
              action: action === "orders" ? "orders" : "sync",
              cursor: json.cursor,
            }
          : null,
      );
      const result =
        action === "disconnect"
          ? "Store disconnected."
          : action === "orders"
            ? "New sales attributed to NOVA — " + json.count
            : (action === "connect" ? "Store connected. " : "") +
              "Products synced — " +
              json.count;
      notify(result + (json.more ? ". Partial import." : ""));
      setShop("");
      try {
        setStores(await list());
        await onRefresh?.();
      } catch {
        notify(result + ". Refresh the page to view updated data.");
      }
    } catch {
      setFailed(true);
      notify(
        "Check your connection and sign in to NOVA again if your session expired.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="min-w-0 rounded-3xl border border-white/15 bg-[#101410] p-5 text-white md:p-6">
      <h2 className="text-xl font-bold">Connect Shopify store</h2>
      <p className="my-2 text-sm leading-6 text-zinc-300">
        Use your original Shopify store address and the Admin API token from the
        app installed on your store. Use the Shopify address even if you have a
        custom domain.
      </p>
      <form
        method="post"
        autoComplete="off"
        className="mt-4 grid min-w-0 gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void send("connect", shop);
        }}
      >
        <label className="min-w-0 text-sm">
          Shopify store URL
          <input
            required
            type="text"
            autoCapitalize="none"
            spellCheck={false}
            className={input}
            placeholder="mystore.myshopify.com"
            value={shop}
            onChange={(e) => setShop(e.target.value)}
            maxLength={1024}
          />
          <span className="mt-1 block break-all text-xs text-zinc-400">
            Also accepts admin.shopify.com/store/mystore
          </span>
        </label>
        <label className="min-w-0 text-sm">
          Admin API access token
          <input
            ref={token}
            required
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            minLength={10}
            maxLength={1024}
            placeholder="Paste your store token"
            className={input}
          />
        </label>
        <details className="text-sm text-zinc-300">
          <summary className="cursor-pointer text-[#d6fa56]">
            Which token should I use?
          </summary>
          <p className="my-2">
            Use an Admin API access token with read_products permission. The
            Storefront API token, app ID and app secret will not work here.
          </p>
          <p>
            To import paid orders, also grant read_orders and customer journey
            access. NOVA uses the nova_id parameter from the visit to attribute
            sales to the campaign.
          </p>
          <p className="mt-2">
            Client-credentials tokens expire after 24 hours. To renew the
            connection, submit the same store address with a new token.
          </p>
          <a
            className="mt-2 inline-block underline"
            href="https://shopify.dev/docs/apps/build/authentication-authorization/client-credentials-grant"
            target="_blank"
            rel="noreferrer"
          >
            Shopify instructions ↗
          </a>
        </details>
        <p className="text-xs text-zinc-400">
          The token is stored encrypted. This connection supports manual imports
          of up to 500 active products or 500 paid orders per batch.
        </p>
        <button
          type="submit"
          className="cursor-pointer rounded-xl bg-[#d6fa56] px-5 py-3 font-semibold text-black disabled:opacity-50"
          disabled={busy}
        >
          Connect and import products
        </button>
      </form>
      <div
        aria-live="polite"
        className={
          "mt-3 text-sm " + (failed ? "text-red-300" : "text-[#d6fa56]")
        }
      >
        {message}
      </div>
      {next && (
        <button
          className={button}
          type="button"
          disabled={busy}
          onClick={() => void send(next.action, next.shop, next.cursor)}
        >
          Continue importing {next.shop}
        </button>
      )}
      {stores.map((store) => (
        <div
          key={store.shop_domain}
          className="mt-4 min-w-0 border-t border-white/15 pt-4"
        >
          <strong className="break-all">{store.shop_domain}</strong>
          <div className="my-2 flex flex-wrap gap-2">
            {(
              [
                ["sync", "Refresh catalog"],
                ["orders", "Import sales"],
                ["disconnect", "Disconnect"],
              ] as const
            ).map(([action, text]) => (
              <button
                key={action}
                type="button"
                disabled={busy}
                className={button}
                onClick={() => void send(action, store.shop_domain)}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
      ))}
      {stores.length > 0 && (
        <Link
          className="inline-block py-2 text-sm text-[#d6fa56] underline"
          href="/dashboard/ad-engine?tab=products"
        >
          View products in studio →
        </Link>
      )}
    </section>
  );
}
