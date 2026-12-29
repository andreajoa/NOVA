import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { decryptToken } from "@/lib/ad-engine/crypto";
import { ensureAdEngineSchema, isD1Configured } from "@/lib/ad-engine/schema";
import { normalizeAndValidatePublicUrl } from "@/lib/ad-engine/ssrf";
import type { MotionAdPayload } from "@/lib/ad-engine/types";
import { d1Rows, queryD1 } from "@/lib/db";

export const runtime = "nodejs";
export const maxDuration = 25;

/** Hard safety lock: NOVA never activates ad spend automatically. */
const META_ENFORCED_STATUS = "PAUSED" as const;

const uploadDraftSchema = z.object({
  creativeId: z.string().trim().min(4).max(80),
  adAccountId: z.string().trim().max(64).optional(),
  adSetId: z.string().trim().max(64).optional(),
  pageId: z.string().trim().max(64).optional(),
  destinationUrl: z.string().trim().max(2048).optional(),
  callToAction: z
    .enum(["SHOP_NOW", "LEARN_MORE", "SIGN_UP", "GET_OFFER", "ORDER_NOW"])
    .optional()
    .default("LEARN_MORE"),
});

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isD1Configured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  // Strictly ignore or reject any caller attempt to pass an ACTIVE status
  if (
    body &&
    typeof body === "object" &&
    "status" in body &&
    String((body as Record<string, unknown>).status).toUpperCase() !== META_ENFORCED_STATUS
  ) {
    return NextResponse.json(
      {
        error:
          "Safety lock: NOVA only uploads Meta Ads drafts with status PAUSED. Activate manually inside Meta Ads Manager.",
      },
      { status: 400 },
    );
  }

  const parsed = uploadDraftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid Meta draft upload request." },
      { status: 400 },
    );
  }

  try {
    await ensureAdEngineSchema();

    const creativeRes = await queryD1(
      `SELECT id, title, template_id, ratio, payload_json, r2_mp4_url, r2_thumb_url
       FROM ad_creatives WHERE id = ? AND user_id = ? LIMIT 1`,
      [parsed.data.creativeId, userId],
    );
    const creative = d1Rows(creativeRes)[0];
    if (!creative) {
      return NextResponse.json({ error: "Creative not found." }, { status: 404 });
    }

    const acctRes = parsed.data.adAccountId
      ? await queryD1(
          `SELECT id, ad_account_id, account_name, access_token_enc
           FROM ad_meta_accounts WHERE user_id = ? AND ad_account_id = ? LIMIT 1`,
          [userId, parsed.data.adAccountId],
        )
      : await queryD1(
          `SELECT id, ad_account_id, account_name, access_token_enc
           FROM ad_meta_accounts WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`,
          [userId],
        );

    const account = d1Rows(acctRes)[0];
    if (!account) {
      return NextResponse.json({
        ok: false,
        requiresSetup: true,
        enforcedStatus: META_ENFORCED_STATUS,
        message:
          "Connect a Meta Ads account in the Integrations tab first, or export the standalone HyperFrames HTML / MP4 to upload manually as a PAUSED draft.",
      });
    }

    const accessToken = decryptToken(String(account.access_token_enc || ""));
    if (!accessToken) {
      return NextResponse.json(
        {
          ok: false,
          requiresSetup: true,
          enforcedStatus: META_ENFORCED_STATUS,
          message: "Meta access token needs reconnection. Re-authorize in Integrations.",
        },
        { status: 400 },
      );
    }

    const mp4Url = String(creative.r2_mp4_url || "").trim();
    if (!mp4Url) {
      return NextResponse.json({
        ok: false,
        requiresRender: true,
        enforcedStatus: META_ENFORCED_STATUS,
        message:
          "Queue and complete the 1080p MP4 cloud render first before pushing a video draft to Meta Ads Manager.",
      });
    }

    const payload = JSON.parse(String(creative.payload_json)) as MotionAdPayload;
    const rawDest = parsed.data.destinationUrl || `https://${payload.domain}`;
    const destUrl = normalizeAndValidatePublicUrl(rawDest).toString();
    const actId = String(account.ad_account_id).startsWith("act_")
      ? String(account.ad_account_id)
      : `act_${String(account.ad_account_id)}`;

    // 1. Upload rendered MP4 from R2 into Meta Ad Account video library
    const videoRes = await fetch(`https://graph.facebook.com/v25.0/${actId}/advideos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        file_url: mp4Url,
        title: String(creative.title).slice(0, 120),
        access_token: accessToken,
      }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!videoRes.ok) {
      const errTxt = await videoRes.text();
      return NextResponse.json(
        {
          ok: false,
          enforcedStatus: META_ENFORCED_STATUS,
          error: `Meta video upload failed (HTTP ${videoRes.status}): ${errTxt.slice(0, 220)}`,
        },
        { status: 502 },
      );
    }

    const videoJson = (await videoRes.json()) as { id?: string };
    const metaVideoId = videoJson.id || "";
    if (!metaVideoId) return NextResponse.json({error:"Meta did not confirm the upload."},{status:502});
    let metaAdId = "";

    // 2. If both adSetId and pageId were supplied, create the Ad Creative + Ad strictly PAUSED
    if (parsed.data.adSetId && parsed.data.pageId && metaVideoId) {
      const adCreativeRes = await fetch(`https://graph.facebook.com/v25.0/${actId}/adcreatives`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `NOVA · ${String(creative.title).slice(0, 90)}`,
          object_story_spec: {
            page_id: parsed.data.pageId,
            video_data: {
              video_id: metaVideoId,
              title: payload.hookHeadline.slice(0, 80),
              message: payload.subheadline.slice(0, 220),
              call_to_action: {
                type: parsed.data.callToAction,
                value: { link: destUrl },
              },
              ...(creative.r2_thumb_url ? { image_url: String(creative.r2_thumb_url) } : {}),
            },
          },
          access_token: accessToken,
        }),
        signal: AbortSignal.timeout(15_000),
      });

      if (adCreativeRes.ok) {
        const crJson = (await adCreativeRes.json()) as { id?: string };
        if (crJson.id) {
          const adRes = await fetch(`https://graph.facebook.com/v25.0/${actId}/ads`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: `[NOVA PAUSED] ${String(creative.title).slice(0, 90)}`,
              adset_id: parsed.data.adSetId,
              creative: { creative_id: crJson.id },
              status: META_ENFORCED_STATUS, // HARD-CODED PAUSED — NEVER ACTIVE
              access_token: accessToken,
            }),
            signal: AbortSignal.timeout(15_000),
          });
          if (adRes.ok) {
            const adJson = (await adRes.json()) as { id?: string };
            if (adJson.id) metaAdId = adJson.id;
          }
        }
      }
    }

    if (!metaAdId) {
      if (parsed.data.pageId || parsed.data.adSetId) return NextResponse.json({error:"Video uploaded, but the ad was not confirmed. Check both IDs and video processing in Meta.",metaVideoId},{status:502});
      return NextResponse.json({ok:true,metaVideoId,message:"Video uploaded to the media library only. No ad created."});
    }
    await queryD1(
      `UPDATE ad_creatives
       SET status = 'uploaded_paused', meta_ad_id = ?, meta_status = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`,
      [metaAdId, META_ENFORCED_STATUS, parsed.data.creativeId, userId],
    );

    return NextResponse.json({
      ok: true,
      metaAdId,
      metaVideoId,
      enforcedStatus: META_ENFORCED_STATUS,
      adAccountId: actId,
      message: "Draft uploaded to Meta Ads strictly with status PAUSED. Review in Ads Manager before launching.",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to upload draft to Meta Ads.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
