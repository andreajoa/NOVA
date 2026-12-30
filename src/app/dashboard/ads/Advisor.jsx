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
      "How can I improve my offer and test my first campaign?",
    );
  const latest = messages.at(-1);
  async function consult(event) {
    event.preventDefault();
    if (busy) return;
    const f = new FormData(event.currentTarget);
    if (!f.get("site") && (f.get("other") || f.get("second"))) {
      fail("Enter your page to compare offers.");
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
      if (!r.ok) throw Error(j.error || "Could not analyze the page.");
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
      <h2>Campaign strategy</h2>
      <p>
        Compare your page with up to two public offers. The advisor uses the
        latest report for this account and cannot change campaigns.
      </p>
      <p>
        Your question, recent history, public page data and aggregate
        results may be sent to Workers AI. Do not include personal
        information or credentials.
      </p>
      <form onSubmit={consult}>
        <div className={s.grid}>
          <label>
            Your product or website
            <input
              type="url"
              name="site"
              defaultValue={draft.link || ""}
              placeholder="https://example.com/product"
            />
          </label>
          <label>
            Competitor 1
            <input type="url" name="other" placeholder="https://…" />
          </label>
          <label>
            Competitor 2
            <input type="url" name="second" placeholder="https://…" />
          </label>
        </div>
        <div className={s.grid}>
          <label>
            Objective
            <select name="goal" defaultValue={goal}>
              <option value="sale">Sales</option>
              <option value="traffic">Website visits</option>
              <option value="lead">Leads</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="booking">Bookings</option>
            </select>
          </label>
          <label>
            Daily budget in {currency || "BRL"}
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
            <h2>Page diagnostics</h2>
            <p>
              Scores reflect signals found on public pages. They do not measure
              competitor sales or ad spend.
            </p>
            <div className={s.grid}>
              {latest.sites.map((site, i) => (
                <article key={i}>
                  <strong>{i ? "Competitor " + i : "Your page"}</strong>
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
                          Stronger signals for{" "}
                          {latest.comparison[i - 1].join(", ")}.
                        </p>
                      )}
                    </>
                  ) : (
                    <p>Could not read this page.</p>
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
            <small>{m.provider} · Advice only</small>
          </article>
        ))}
        <label>
          Ask NOVA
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
          {busy ? "Analyzing…" : "Analyze and respond"}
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
          Prepare campaign
        </button>
      </form>
    </section>
  );
}
