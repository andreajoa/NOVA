import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { makeId } from "@/lib/ad-engine/crypto";
import { evaluateAdFatigue, parseMetaAdsCsv } from "@/lib/ad-engine/fatigue";
import { ensureAdEngineSchema, isD1Configured } from "@/lib/ad-engine/schema";
import { queryD1 } from "@/lib/db";

export const runtime = "nodejs";

const importSchema = z.object({
  csvText: z.string().trim().min(10).max(500_000),
});

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = importSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Paste a valid Meta Ads Manager CSV export." },
      { status: 400 },
    );
  }

  const rows = parseMetaAdsCsv(parsed.data.csvText);
  if (rows.length === 0) {
    return NextResponse.json(
      {
        error:
          "No ad rows detected. Include a header row with columns such as Ad Name, Campaign Name, Amount Spent, Impressions, CTR, Frequency, and Purchase ROAS.",
      },
      { status: 400 },
    );
  }

  const scored = rows.map((r) => {
    const evalRes = evaluateAdFatigue({
      spendUsd: r.spendUsd,
      impressions: r.impressions,
      ctrPct: r.ctrPct,
      prevCtrPct: r.prevCtrPct,
      frequency: r.frequency,
      roas: r.roas,
      prevRoas: r.prevRoas,
    });
    return {
      id: makeId("met"),
      user_id: userId,
      ad_external_id: r.adExternalId,
      ad_name: r.adName,
      campaign_name: r.campaignName,
      spend_usd: r.spendUsd,
      impressions: r.impressions,
      clicks: r.clicks,
      ctr_pct: r.ctrPct,
      prev_ctr_pct: r.prevCtrPct,
      frequency: r.frequency,
      roas: r.roas,
      prev_roas: r.prevRoas,
      cpa_usd: r.cpaUsd,
      fatigue_score: evalRes.score,
      fatigue_level: evalRes.level,
      recommendation: evalRes.recommendation,
      recorded_at: new Date().toISOString(),
    };
  });

  if (isD1Configured()) {
    try {
      await ensureAdEngineSchema();
      for (const m of scored) {
        await queryD1(
          `DELETE FROM ad_metrics WHERE user_id = ? AND ad_external_id = ?`,
          [userId, m.ad_external_id],
        );
        await queryD1(
          `INSERT INTO ad_metrics
            (id, user_id, ad_external_id, ad_name, campaign_name, spend_usd, impressions, clicks,
             ctr_pct, prev_ctr_pct, frequency, roas, prev_roas, cpa_usd, fatigue_score, fatigue_level, recommendation)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            m.id,
            userId,
            m.ad_external_id,
            m.ad_name,
            m.campaign_name,
            m.spend_usd,
            m.impressions,
            m.clicks,
            m.ctr_pct,
            m.prev_ctr_pct,
            m.frequency,
            m.roas,
            m.prev_roas,
            m.cpa_usd,
            m.fatigue_score,
            m.fatigue_level,
            m.recommendation,
          ],
        );
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to persist imported metrics.";
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }

  return NextResponse.json({
    imported: scored.length,
    critical: scored.filter((s) => s.fatigue_level === "critical").length,
    fatigued: scored.filter((s) => s.fatigue_level === "fatigued").length,
    watch: scored.filter((s) => s.fatigue_level === "watch").length,
    healthy: scored.filter((s) => s.fatigue_level === "healthy").length,
    metrics: scored,
  });
}
