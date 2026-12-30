"use client";
import { useState } from "react";
import s from "./panel.module.css";
export default function Advisor({
  account,
  currency,
  draft,
  prepare,
  goal,
  aim,
  go,
}) {
  const [messages, set] = useState([]),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [text, ask] = useState(
      "Como melhorar minha oferta e testar a primeira campanha?",
    );
  const latest = messages.at(-1);
  async function consult(event) {
    event.preventDefault();
    if (busy) return;
    const f = new FormData(event.currentTarget);
    if (!f.get("site") && (f.get("other") || f.get("second"))) {
      fail("Informe sua página para comparar.");
      return;
    }
    wait(true);
    fail("");
    const question = text.trim();
    try {
      const r = await fetch("/api/ads/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account,
          goal: f.get("goal"),
          currency: currency || "BRL",
          daily: Number(f.get("daily")),
          urls: ["site", "other", "second"]
            .map((k) => f.get(k).trim())
            .filter(Boolean),
          question,
          history: messages
            .slice(-3)
            .map(({ question, answer }) => ({ question, answer })),
        }),
      });
      const j = await r.json();
      if (!r.ok) throw Error(j.error || "Não foi possível analisar.");
      set([...messages.slice(-5), { ...j, question }]);
      ask("");
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section>
      <h2>Estratégia de campanha</h2>
      <p>
        Compare sua página com até duas ofertas públicas. O assistente usa o
        último relatório desta conta e não altera campanhas.
      </p>
      <p>
        A pergunta, o histórico recente, os dados públicos das páginas e os
        resultados agregados podem ser enviados ao Workers AI. Não inclua dados
        pessoais ou credenciais.
      </p>
      <form onSubmit={consult}>
        <div className={s.grid}>
          <label>
            Seu produto ou site
            <input
              type="url"
              name="site"
              defaultValue={draft.link || ""}
              placeholder="https://sualoja.com/produto"
            />
          </label>
          <label>
            Concorrente 1
            <input type="url" name="other" placeholder="https://…" />
          </label>
          <label>
            Concorrente 2
            <input type="url" name="second" placeholder="https://…" />
          </label>
        </div>
        <div className={s.grid}>
          <label>
            Objetivo
            <select name="goal" defaultValue={goal}>
              <option value="sale">Vendas</option>
              <option value="traffic">Visitas</option>
              <option value="lead">Cadastros</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="booking">Agendamentos</option>
            </select>
          </label>
          <label>
            Orçamento diário em {currency || "BRL"}
            <input
              name="daily"
              type="number"
              required
              min="1"
              max="1000000"
              step=".01"
              defaultValue={draft.daily || 30}
            />
          </label>
        </div>
        {latest && (
          <>
            <h2>Diagnóstico das páginas</h2>
            <p>
              Os pontos mostram sinais encontrados na leitura pública. Não medem
              vendas ou investimento dos concorrentes.
            </p>
            <div className={s.grid}>
              {latest.sites.map((site, i) => (
                <article key={i}>
                  <strong>{i ? "Concorrente " + i : "Sua página"}</strong>
                  {site ? (
                    <>
                      <h3>
                        {site.domain} · {site.score}/100
                      </h3>
                      <p>
                        {site.title} {site.price}
                      </p>
                      {site.checks.map((c) => (
                        <div key={c.label}>
                          {c.label} · {c.score}/{c.max}
                          {!i && c.fix && <p>{c.fix}</p>}
                        </div>
                      ))}
                      {i > 0 && latest.comparison[i - 1]?.length > 0 && (
                        <p>
                          Vantagem observada em{" "}
                          {latest.comparison[i - 1].join(", ")}.
                        </p>
                      )}
                    </>
                  ) : (
                    <p>Página indisponível para leitura.</p>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
        {messages.map((m, i) => (
          <article key={i}>
            <strong>{m.question}</strong>
            <p style={{ whiteSpace: "pre-wrap" }}>{m.answer}</p>
            <small>{m.provider} · Somente orientação</small>
          </article>
        ))}
        <label>
          Pergunte à NOVA
          <textarea
            className="w-full rounded-xl border border-white/20 p-3"
            rows={3}
            value={text}
            onChange={(e) => ask(e.target.value)}
            maxLength={600}
            required
          />
        </label>
        <output aria-live="polite">{error}</output>
        <button className={s.primary} disabled={busy}>
          {busy ? "Analisando…" : "Analisar e responder"}
        </button>
        <button
          disabled={busy}
          type="button"
          onClick={(e) => {
            const f = new FormData(e.currentTarget.form);
            prepare({
              ...draft,
              link: f.get("site"),
              daily: Number(f.get("daily")) || 30,
            });
            aim(f.get("goal"));
            go();
          }}
        >
          Preparar campanha
        </button>
      </form>
    </section>
  );
}
