"use client";
import { useState } from "react";
export default function MetaAccess({ accounts, act, busy, oauth }) {
  const [message, set] = useState("");
  return (
    <section>
      <h2>Meta Ads</h2>
      {oauth && <a href="/api/ad-engine/meta/connect">Entrar com Facebook ↗</a>}
      <details open={!accounts.length}>
        <summary className="cursor-pointer">
          Conectar com acesso próprio à API de Marketing
        </summary>
        <p>
          Para contas que você administra. Use um token de usuário ou de sistema
          autorizado na conta e na página. A leitura exige ads_read e a
          publicação pausada exige ads_management e permissões da página.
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
            set("Verificando na Meta…");
            const result = await act("connectMeta", {
              account: f.get("account"),
              token,
            });
            set(
              result?.account
                ? "Conta verificada. Sincronize os resultados para testar a leitura."
                : "Confira o aviso acima.",
            );
          }}
        >
          <label>
            ID da conta de anúncios
            <input
              required
              name="account"
              pattern="(act_)?[0-9]+"
              placeholder="act_123456789"
            />
          </label>
          <label>
            Token de acesso Meta
            <input
              required
              minLength={12}
              type="password"
              autoComplete="new-password"
              maxLength={4096}
            />
          </label>
          <p>
            O token fica criptografado. Quando expirar, informe um novo para a
            mesma conta.
          </p>
          <button disabled={busy}>Verificar e conectar</button>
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
                  "Apagar o acesso da NOVA? Campanhas ativas continuam rodando na Meta.",
                )
              )
                act("disconnectMeta", { account: a.ad_account_id });
            }}
          >
            Desconectar
          </button>
        </div>
      ))}
    </section>
  );
}
