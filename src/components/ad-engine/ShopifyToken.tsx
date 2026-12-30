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
          notify("Não foi possível carregar as lojas. Atualize a página.");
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
        "Desconectar " +
          domain +
          "? A NOVA apagará o token e manterá os produtos e vendas importados.",
      )
    )
      return;
    setBusy(true);
    setFailed(false);
    notify(
      action === "disconnect" ? "Desconectando…" : "Consultando a Shopify…",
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
        notify(json.error || "Não foi possível concluir a conexão.");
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
          ? "Loja desconectada."
          : action === "orders"
            ? "Novas vendas atribuídas à NOVA — " + json.count
            : (action === "connect" ? "Loja conectada. " : "") +
              "Produtos sincronizados — " +
              json.count;
      notify(result + (json.more ? ". Importação parcial." : ""));
      setShop("");
      try {
        setStores(await list());
        await onRefresh?.();
      } catch {
        notify(result + ". Atualize a página para ver os dados.");
      }
    } catch {
      setFailed(true);
      notify(
        "Confira sua conexão e entre novamente na NOVA se a sessão tiver expirado.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="min-w-0 rounded-3xl border border-white/15 bg-[#101410] p-5 text-white md:p-6">
      <h2 className="text-xl font-bold">Conectar loja Shopify</h2>
      <p className="my-2 text-sm leading-6 text-zinc-300">
        Use o endereço original da Shopify e o token da Admin API do app
        instalado na loja. Use o endereço da Shopify, mesmo que tenha um domínio
        próprio.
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
          URL da loja Shopify
          <input
            required
            type="text"
            autoCapitalize="none"
            spellCheck={false}
            className={input}
            placeholder="minhaloja.myshopify.com"
            value={shop}
            onChange={(e) => setShop(e.target.value)}
            maxLength={1024}
          />
          <span className="mt-1 block break-all text-xs text-zinc-400">
            Também aceita admin.shopify.com/store/minhaloja
          </span>
        </label>
        <label className="min-w-0 text-sm">
          Token de acesso da Admin API
          <input
            ref={token}
            required
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            minLength={10}
            maxLength={1024}
            placeholder="Cole o token da loja"
            className={input}
          />
        </label>
        <details className="text-sm text-zinc-300">
          <summary className="cursor-pointer text-[#d6fa56]">
            Qual token devo usar?
          </summary>
          <p className="my-2">
            Use um token de acesso da Admin API com a permissão read_products. O
            token da Storefront API, o ID e o segredo do app não servem neste
            campo.
          </p>
          <p>
            Para importar pedidos pagos, autorize também read_orders e o acesso
            à jornada do cliente. A NOVA usa o identificador nova_id da visita
            para atribuir a venda à campanha.
          </p>
          <p className="mt-2">
            Tokens gerados por credenciais de cliente expiram em 24 horas. Para
            renovar a conexão, informe o mesmo endereço com um novo token.
          </p>
          <a
            className="mt-2 inline-block underline"
            href="https://shopify.dev/docs/apps/build/authentication-authorization/client-credentials-grant"
            target="_blank"
            rel="noreferrer"
          >
            Instruções da Shopify ↗
          </a>
        </details>
        <p className="text-xs text-zinc-400">
          O token fica criptografado. A conexão permite leitura e importação
          manual de até 500 produtos ativos ou 500 pedidos pagos por vez.
        </p>
        <button
          type="submit"
          className="cursor-pointer rounded-xl bg-[#d6fa56] px-5 py-3 font-semibold text-black disabled:opacity-50"
          disabled={busy}
        >
          Conectar e importar produtos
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
          Continuar importação de {next.shop}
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
                ["sync", "Atualizar catálogo"],
                ["orders", "Importar vendas"],
                ["disconnect", "Desconectar"],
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
          Ver produtos no estúdio →
        </Link>
      )}
    </section>
  );
}
