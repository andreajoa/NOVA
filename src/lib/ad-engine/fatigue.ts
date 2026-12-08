import type { FatigueLevel } from "./types";

export interface FatigueInput {
  spendUsd: number;
  impressions: number;
  ctrPct: number;
  prevCtrPct: number;
  frequency: number;
  roas: number;
  prevRoas: number;
}

export interface FatigueEvaluation {
  score: number; // 0 = fresh, 100 = severe creative burnout
  level: FatigueLevel;
  ctrDeltaPct: number;
  roasDeltaPct: number;
  reasons: string[];
  recommendation: string;
}

/** Deterministic Meta Ads creative fatigue engine used across both live API sync, CSV import, and the public simulator. */
export function evaluateAdFatigue(input: FatigueInput): FatigueEvaluation {
  const spend = Math.max(0, Number(input.spendUsd) || 0);
  const ctr = Math.max(0, Number(input.ctrPct) || 0);
  const prevCtr = Math.max(0, Number(input.prevCtrPct) || 0);
  const freq = Math.max(0, Number(input.frequency) || 0);
  const roas = Math.max(0, Number(input.roas) || 0);
  const prevRoas = Math.max(0, Number(input.prevRoas) || 0);

  let score = 0;
  const reasons: string[] = [];

  // 1. Frequency saturation (up to 36 pts)
  if (freq >= 4.2) {
    score += 36;
    reasons.push(`Audience saturation (${freq.toFixed(1)}x frequency)`);
  } else if (freq >= 3.2) {
    score += 26;
    reasons.push(`Rising frequency (${freq.toFixed(1)}x repeat views)`);
  } else if (freq >= 2.5) {
    score += 14;
    reasons.push(`Early frequency climb (${freq.toFixed(1)}x)`);
  }

  // 2. CTR decay vs baseline (up to 30 pts)
  const ctrDeltaPct = prevCtr > 0 ? ((ctr - prevCtr) / prevCtr) * 100 : 0;
  if (prevCtr > 0 && ctrDeltaPct <= -30) {
    score += 30;
    reasons.push(`CTR dropped ${Math.abs(ctrDeltaPct).toFixed(0)}% vs baseline`);
  } else if (prevCtr > 0 && ctrDeltaPct <= -18) {
    score += 20;
    reasons.push(`CTR down ${Math.abs(ctrDeltaPct).toFixed(0)}%`);
  } else if (ctr > 0 && ctr < 0.75) {
    score += 18;
    reasons.push(`Low absolute CTR (${ctr.toFixed(2)}%)`);
  } else if (ctr > 0 && ctr < 1.1) {
    score += 8;
  }

  // 3. ROAS decay vs baseline (up to 26 pts)
  const roasDeltaPct = prevRoas > 0 ? ((roas - prevRoas) / prevRoas) * 100 : 0;
  if (prevRoas > 0 && roasDeltaPct <= -28) {
    score += 26;
    reasons.push(`ROAS fell ${Math.abs(roasDeltaPct).toFixed(0)}% (${prevRoas.toFixed(2)}x -> ${roas.toFixed(2)}x)`);
  } else if (prevRoas > 0 && roasDeltaPct <= -15) {
    score += 16;
    reasons.push(`ROAS softened ${Math.abs(roasDeltaPct).toFixed(0)}%`);
  } else if (spend >= 200 && roas > 0 && roas < 1.4) {
    score += 16;
    reasons.push(`Sub-target ROAS (${roas.toFixed(2)}x on $${spend.toFixed(0)} spend)`);
  }

  // 4. Meaningful spend weight (up to 8 pts)
  if (spend >= 1000) score += 8;
  else if (spend >= 300) score += 4;

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  let level: FatigueLevel = "healthy";
  let recommendation = "Creative is holding strong. Keep running and bank 1 backup hook.";

  if (clamped >= 70) {
    level = "critical";
    recommendation = "Launch 3 fresh Kinetic Hook + Split Comparison PAUSED drafts immediately and rotate spend.";
  } else if (clamped >= 48) {
    level = "fatigued";
    recommendation = "Queue 2 new motion angles (Price Anchor Flash + Floating Proof Card) before CPA spikes further.";
  } else if (clamped >= 28) {
    level = "watch";
    recommendation = "Monitor over next 72h. Swap the first 2.5s visual hook if CTR slips another 10%.";
  }

  return {
    score: clamped,
    level,
    ctrDeltaPct: Number(ctrDeltaPct.toFixed(1)),
    roasDeltaPct: Number(roasDeltaPct.toFixed(1)),
    reasons: reasons.length > 0 ? reasons : ["CTR, ROAS, and frequency are within healthy range."],
    recommendation,
  };
}

export interface ParsedMetaCsvRow {
  adExternalId: string;
  adName: string;
  campaignName: string;
  spendUsd: number;
  impressions: number;
  clicks: number;
  ctrPct: number;
  prevCtrPct: number;
  frequency: number;
  roas: number;
  prevRoas: number;
  cpaUsd: number;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function num(val: string | undefined): number {
  if (!val) return 0;
  const cleaned = val.replace(/[^0-9.\-]/g, "");
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

/** Parses standard Meta Ads Manager CSV exports (flexible header matching). */
export function parseMetaAdsCsv(rawCsv: string): ParsedMetaCsvRow[] {
  const lines = rawCsv
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const col = (...needles: string[]) =>
    headers.findIndex((h) => needles.some((n) => h === n || h.includes(n)));

  const iAd = col("ad name", "ad_name", "creative", "name");
  const iId = col("ad id", "ad_id");
  const iCamp = col("campaign name", "campaign");
  const iSpend = col("amount spent", "spend");
  const iImp = col("impressions");
  const iClicks = col("link clicks", "clicks (all)", "clicks");
  const iCtr = col("ctr (link", "ctr (all)", "ctr");
  const iPrevCtr = col("prev_ctr", "baseline ctr", "previous ctr");
  const iFreq = col("frequency", "freq");
  const iRoas = col("purchase roas", "roas");
  const iPrevRoas = col("prev_roas", "baseline roas", "previous roas");
  const iRev = col("purchases conversion value", "conversion value", "revenue");
  const iCpa = col("cost per result", "cost per purchase", "cpa");

  const rows: ParsedMetaCsvRow[] = [];
  for (let r = 1; r < lines.length && rows.length < 200; r += 1) {
    const cells = splitCsvLine(lines[r]);
    const adName = (iAd >= 0 ? cells[iAd] : cells[0]) || "";
    if (!adName || adName.toLowerCase() === "total") continue;

    const spendUsd = Math.max(0, iSpend >= 0 ? num(cells[iSpend]) : 0);
    const impressions = Math.max(0, Math.round(iImp >= 0 ? num(cells[iImp]) : 0));
    const clicks = Math.max(0, Math.round(iClicks >= 0 ? num(cells[iClicks]) : 0));
    const ctrPct = iCtr >= 0 ? num(cells[iCtr]) : impressions > 0 ? (clicks / impressions) * 100 : 0;
    const prevCtrPct = iPrevCtr >= 0 ? num(cells[iPrevCtr]) : 0;
    const frequency = Math.max(0, iFreq >= 0 ? num(cells[iFreq]) : 0);
    const rev = iRev >= 0 ? num(cells[iRev]) : 0;
    const roas = iRoas >= 0 ? num(cells[iRoas]) : spendUsd > 0 && rev > 0 ? rev / spendUsd : 0;
    const prevRoas = iPrevRoas >= 0 ? num(cells[iPrevRoas]) : 0;
    const cpaUsd = Math.max(0, iCpa >= 0 ? num(cells[iCpa]) : 0);

    rows.push({
      adExternalId: (iId >= 0 ? cells[iId] : "") || `csv_${r}_${adName.slice(0, 18).replace(/\W+/g, "_")}`,
      adName: adName.slice(0, 140),
      campaignName: (iCamp >= 0 ? cells[iCamp] : "Imported Campaign").slice(0, 140),
      spendUsd: Number(spendUsd.toFixed(2)),
      impressions,
      clicks,
      ctrPct: Number(ctrPct.toFixed(2)),
      prevCtrPct: Number(prevCtrPct.toFixed(2)),
      frequency: Number(frequency.toFixed(2)),
      roas: Number(roas.toFixed(2)),
      prevRoas: Number(prevRoas.toFixed(2)),
      cpaUsd: Number(cpaUsd.toFixed(2)),
    });
  }
  return rows;
}
