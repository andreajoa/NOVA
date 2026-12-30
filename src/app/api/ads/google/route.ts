import { novaOrigin } from "@/lib/ads/origin";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { rows, setup } from "@/lib/ads/storage";
import {
  encryptToken,
  decryptToken,
  makeId,
  signHmacHex,
  safeEqual,
} from "@/lib/ad-engine/crypto";
const client_id = process.env.GOOGLE_ADS_CLIENT_ID || "",
  client_secret = process.env.GOOGLE_ADS_CLIENT_SECRET || "",
  developer = process.env.GOOGLE_ADS_DEVELOPER_TOKEN || "";
async function token(data: Record<string, string>) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id, client_secret, ...data }),
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Error();
  return r.json();
}
export async function GET(req: Request) {
  const origin = novaOrigin(req);
  const redirect_uri = origin + "/api/ads/google";
  const { userId: u } = await auth();
  if (!u || !client_id || !client_secret || !developer)
    return new Response(null, { status: 403 });
  const params = new URL(req.url).searchParams;
  if (params.has("error"))
    return NextResponse.redirect(origin + "/dashboard/ads?google=error");
  if (!params.has("code")) {
    const nonce = makeId("oauth");
    const state = signHmacHex(u + nonce, client_secret);
    const res = NextResponse.redirect(
      "https://accounts.google.com/o/oauth2/v2/auth?" +
        new URLSearchParams({
          scope: "https://www.googleapis.com/auth/adwords",
          client_id,
          redirect_uri,
          response_type: "code",
          access_type: "offline",
          prompt: "consent",
          state,
        }),
    );
    res.cookies.set("nova_google", nonce, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 600,
      path: "/api/ads/google",
    });
    return res;
  }
  const jar = await cookies(),
    nonce = jar.get("nova_google")?.value;
  if (
    !nonce ||
    !safeEqual(signHmacHex(u + nonce, client_secret), params.get("state") || "")
  )
    return new Response(null, { status: 403 });
  try {
    await setup();
    const data = await token({
      grant_type: "authorization_code",
      redirect_uri,
      code: params.get("code") || "",
    });
    const secret = encryptToken(data.refresh_token);
    if (!secret) throw Error();
    await rows(
      "INSERT OR REPLACE INTO nova_channels VALUES(?,'google',?)",
      u,
      secret,
    );
    const res = NextResponse.redirect(origin + "/dashboard/ads?google=ok");
    res.cookies.set("nova_google", "", { path: "/api/ads/google", maxAge: 0 });
    return res;
  } catch {
    return NextResponse.redirect(origin + "/dashboard/ads?google=error");
  }
}
export async function POST(req: Request) {
  const { userId: u } = await auth();
  if (
    !u ||
    (req.headers.has("origin") && req.headers.get("origin")!==novaOrigin(req)) ||
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return new Response(null, { status: 403 });
  try {
    const data = await req.json();
    const customer = z
      .string()
      .regex(/^\d{10}$/)
      .parse(data.customer);
    const direct=data.direct===true;
    const credential=z.string().trim().min(10).max(4096).regex(/^[!-~]+$/)
    const dev=direct?credential.parse(data.developer):developer
    let access:string
    if(direct) access=credential.parse(data.access)
    else {
      if(!client_id||!client_secret||!developer)throw Error()
      await setup()
      const [row]=await rows("SELECT secret FROM nova_channels WHERE owner=? AND channel='google'",u)
      const refresh_token=decryptToken(String(row?.secret||"")); if(!refresh_token)throw Error()
      const result=await token({grant_type:"refresh_token",refresh_token})
      access=z.string().min(1).parse(result.access_token)
    }
    const manager=data.manager?z.string().regex(/^\d{10}$/).parse(data.manager):null
    const path = "customers/" + customer;
    const post = async (method: string, body: object) => {
      const r = await fetch(
        "https://googleads.googleapis.com/" +
          (process.env.GOOGLE_ADS_VERSION || "v24") +
          "/" +
          path +
          "/googleAds:" +
          method,
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + access,
            "developer-token": dev,
            ...(manager?{"login-customer-id":manager}:{}),
            "Content-Type": "application/json",
          },
          redirect:"error",body: JSON.stringify(body),
          signal: AbortSignal.timeout(20000),
        },
      );
      if (!r.ok) throw Error();
      return r.json();
    };
    if (data.action === "report") {
      const report = await post("search", {
        query:
          "SELECT customer.currency_code, campaign.id, campaign.name, campaign.status, metrics.cost_micros, metrics.clicks, metrics.conversions, metrics.conversions_value FROM campaign WHERE segments.date DURING LAST_7_DAYS LIMIT 500",
      });
      return Response.json({ rows: report.results || [] });
    }
    const line = z.string().trim().min(2).max(30);
    const p = z
      .object({
        action: z.literal("draft"),
        name: line,
        keyword: line,
        url: z.url().regex(/^https:\/\//),
        budget: z.number().positive().max(100000),
        headlines: z.array(line).length(3),
        descriptions: z.array(z.string().min(2).max(90)).length(2),
        country: z.enum(["2076", "2840", "2620"]),
      })
      .parse(data);
    const campaign = path + "/campaigns/-2",
      adGroup = path + "/adGroups/-3",
      budget = path + "/campaignBudgets/-1";
    const status = "PAUSED";
    const operations = [
      {
        campaignBudgetOperation: {
          create: {
            name: p.name + " " + makeId("budget"),
            resourceName: budget,
            amountMicros: String(Math.round(p.budget * 1e6)),
            deliveryMethod: "STANDARD",
            explicitlyShared: false,
          },
        },
      },
      {
        campaignOperation: {
          create: {
            name: p.name,
            resourceName: campaign,
            campaignBudget: budget,
            status,
            advertisingChannelType: "SEARCH",
            targetSpend: {},
            containsEuPoliticalAdvertising:
              "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING",
            networkSettings: {
              targetGoogleSearch: true,
              targetSearchNetwork: false,
              targetContentNetwork: false,
              targetPartnerSearchNetwork: false,
            },
          },
        },
      },
      {
        campaignCriterionOperation: {
          create: {
            campaign,
            location: { geoTargetConstant: "geoTargetConstants/" + p.country },
          },
        },
      },
      {
        adGroupOperation: {
          create: {
            name: p.name,
            campaign,
            resourceName: adGroup,
            status,
            type: "SEARCH_STANDARD",
          },
        },
      },
      {
        adGroupCriterionOperation: {
          create: {
            adGroup,
            status,
            keyword: { text: p.keyword, matchType: "PHRASE" },
          },
        },
      },
      {
        adGroupAdOperation: {
          create: {
            adGroup,
            status,
            ad: {
              finalUrls: [p.url],
              responsiveSearchAd: {
                headlines: p.headlines.map((text) => ({ text })),
                descriptions: p.descriptions.map((text) => ({ text })),
              },
            },
          },
        },
      },
    ];
    await post("mutate", { mutateOperations: operations, validateOnly: true });
    const response = await post("mutate", { mutateOperations: operations });
    const created =
      response.mutateOperationResponses?.[1]?.campaignResult?.resourceName;
    if (
      typeof created !== "string" ||
      !created.startsWith(path + "/campaigns/") ||
      !/^customers\/\d+\/campaigns\/\d+$/.test(created)
    )
      throw Error();
    return Response.json({ created });
  } catch {
    return Response.json(
      {
        error:
          "Google Ads did not confirm the request. Check the account, fields and permissions before retrying.",
      },
      { status: 422 },
    );
  }
}
