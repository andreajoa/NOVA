"use client";
import { useState } from "react";
export default function GoogleAds({ connected }) {
  const [msg, status] = useState(""),
    [results, show] = useState([]),
    [busy, wait] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      action = e.nativeEvent.submitter.value;
    wait(true);
    try {
      const r = await fetch("/api/ads/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(f),
          action,
          headlines: f.getAll("h"),
          descriptions: f.getAll("d"),
          budget: Number(f.get("budget")),
        }),
      });
      const j = await r.json();
      status(j.error || j.created || "Últimos 7 dias");
      show(j.rows || []);
    } catch {
      status("Consulte o Google Ads antes de repetir.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <h2>Google Ads</h2>
      <a href="/api/ads/google">
        {connected ? "Reconectar" : "Conectar"} Google Ads ↗
      </a>
      {connected && (
        <form onSubmit={submit}>
          <label>
            Conta Google Ads
            <input name="customer" required pattern="[0-9]{10}" />
          </label>
          <button disabled={busy} value="report" formNoValidate>
            Consultar resultados
          </button>
          {results.map((r) => (
            <p key={r.campaign.id}>
              {r.campaign.name} · {r.campaign.status} ·{" "}
              {r.customer.currencyCode} {Number(r.metrics.costMicros) / 1e6} ·{" "}
              {r.metrics.conversions} conversões
            </p>
          ))}
          <details>
            <summary>Nova campanha de pesquisa</summary>
            {[
              ["name", "Nome"],
              ["keyword", "Palavra-chave"],
              ["url", "Destino HTTPS"],
              ["budget", "Valor diário na moeda da conta"],
              ["h", "Título 1"],
              ["h", "Título 2"],
              ["h", "Título 3"],
              ["d", "Descrição 1"],
              ["d", "Descrição 2"],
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
              <option value="2076">Brasil</option>
              <option value="2840">Estados Unidos</option>
              <option value="2620">Portugal</option>
            </select>
            <label>
              <input type="checkbox" required /> Não é publicidade política da
              UE.
            </label>
            <button disabled={busy} value="draft">
              Validar e criar pausada
            </button>
          </details>
          <output>{msg}</output>
        </form>
      )}
    </>
  );
}
