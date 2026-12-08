import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/ad-engine/crypto";
import { evaluateAdFatigue } from "@/lib/ad-engine/fatigue";
import { ensureAdEngineSchema, isD1Configured } from "@/lib/ad-engine/schema";
import { d1Rows, queryD1 } from "@/lib/db";

export const runtime = "nodejs";
export const maxDuration = 30;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isAuthorized(req: Request): boolean {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret) return false;
  const authHeader = (req.headers.get("authorization") || "").trim();
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) return false;
  return safeEqual(match[1].trim(), secret);
}

async function runSweep(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isD1Configured()) {
    return NextResponse.json({
      ok: true,
      scanned: 0,
      flagged: 0,
      critical: 0,
      alertSent: false,
      note: "D1 database not configured in this environment.",
    });
  }

  try {
    await ensureAdEngineSchema();
    const res = await queryD1(
      `SELECT id, user_id, ad_name, campaign_name, spend_usd, impressions, ctr_pct,
              prev_ctr_pct, frequency, roas, prev_roas, fatigue_score, fatigue_level
       FROM ad_metrics ORDER BY spend_usd DESC LIMIT 500`,
      [],
    );
    const rows = d1Rows(res);

    const flaggedRows: Array<{
      adName: string;
      campaign: string;
      score: number;
      level: string;
      frequency: number;
      ctrPct: number;
      roas: number;
      recommendation: string;
    }> = [];

    for (const row of rows) {
      const evaluation = evaluateAdFatigue({
        spendUsd: Number(row.spend_usd ?? 0),
        impressions: Number(row.impressions ?? 0),
        ctrPct: Number(row.ctr_pct ?? 0),
        prevCtrPct: Number(row.prev_ctr_pct ?? 0),
        frequency: Number(row.frequency ?? 0),
        roas: Number(row.roas ?? 0),
        prevRoas: Number(row.prev_roas ?? 0),
      });

      if (
        evaluation.score !== Number(row.fatigue_score ?? 0) ||
        evaluation.level !== String(row.fatigue_level ?? "")
      ) {
        await queryD1(
          `UPDATE ad_metrics
           SET fatigue_score = ?, fatigue_level = ?, recommendation = ?
           WHERE id = ?`,
          [evaluation.score, evaluation.level, evaluation.recommendation, String(row.id)],
        );
      }

      if (evaluation.level === "fatigued" || evaluation.level === "critical") {
        flaggedRows.push({
          adName: String(row.ad_name ?? "Unnamed Ad"),
          campaign: String(row.campaign_name ?? ""),
          score: evaluation.score,
          level: evaluation.level,
          frequency: Number(row.frequency ?? 0),
          ctrPct: Number(row.ctr_pct ?? 0),
          roas: Number(row.roas ?? 0),
          recommendation: evaluation.recommendation,
        });
      }
    }

    const criticalCount = flaggedRows.filter((r) => r.level === "critical").length;
    let alertSent = false;

    const novaMailKey = (process.env.NOVAMAIL_API_KEY || "").trim();
    const alertTo = (process.env.AD_ENGINE_ALERT_TO || "").trim();
    const alertFrom = (
      process.env.AD_ENGINE_EMAIL_FROM || "NOVA Radar <hello@novaemail.online>"
    ).trim();

    if (flaggedRows.length > 0 && novaMailKey && alertTo) {
      const topLines = flaggedRows
        .sort((a, b) => b.score - a.score)
        .slice(0, 10)
        .map(
          (r) =>
            `<tr><td style="padding:8px 12px;border-bottom:1px solid #222;color:#F5F5F0;">${escapeHtml(r.adName)}</td>` +
            `<td style="padding:8px 12px;border-bottom:1px solid #222;color:${r.level === "critical" ? "#EF4444" : "#F59E0B"};font-weight:700;">${r.score}/100 (${r.level.toUpperCase()})</td>` +
            `<td style="padding:8px 12px;border-bottom:1px solid #222;color:#A3A8A2;">${r.frequency.toFixed(1)}x · ${r.ctrPct.toFixed(2)}% CTR · ${r.roas.toFixed(2)}x ROAS</td></tr>`,
        )
        .join("");

      const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#050505;color:#F5F5F0;font-family:Inter,Arial,sans-serif;">
        <div style="max-width:640px;margin:0 auto;border:1px solid #222;border-radius:16px;padding:28px;background:#0B0C0B;">
          <div style="display:inline-block;padding:6px 12px;border-radius:999px;background:#D7FF00;color:#050505;font-size:11px;font-weight:900;letter-spacing:0.12em;">NOVA FATIGUE RADAR</div>
          <h1 style="margin:16px 0 8px;font-size:24px;">${flaggedRows.length} Meta ad(s) need fresh motion hooks</h1>
          <p style="margin:0 0 20px;color:#A3A8A2;font-size:14px;">${criticalCount} critical &middot; ${flaggedRows.length - criticalCount} fatigued. Open NOVA Motion Studio to render replacement PAUSED drafts.</p>
          <table style="width:100%;border-collapse:collapse;font-size:13px;">${topLines}</table>
          <div style="margin-top:24px;"><a href="https://www.novvideos.online/dashboard/ad-engine" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#D7FF00;color:#050505;font-weight:900;text-decoration:none;">Open Motion Studio &rarr;</a></div>
        </div></body></html>`;

      try {
        const mailRes = await fetch("https://api.novamail.nexaclouds.online/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${novaMailKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: alertFrom,
            to: [alertTo],
            subject: `[NOVA] ${flaggedRows.length} fatigued Meta ads (${criticalCount} critical)`,
            html,
          }),
          signal: AbortSignal.timeout(10_000),
        });
        alertSent = mailRes.ok;
      } catch {
        alertSent = false;
      }
    }

    return NextResponse.json({
      ok: true,
      scanned: rows.length,
      flagged: flaggedRows.length,
      critical: criticalCount,
      alertSent,
      checkedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Fatigue sweep failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  return runSweep(req);
}

export async function GET(req: Request) {
  return runSweep(req);
}
