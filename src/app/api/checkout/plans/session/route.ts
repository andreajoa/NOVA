import { novaOrigin } from "@/lib/ads/origin";
import { intro, renewal } from "@/lib/ads/offer";
import { d1Rows, queryD1 } from "@/lib/d1";
import Stripe from "stripe";
import { auth } from "@clerk/nextjs/server";

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response(null, {status:401});
  const body = await req.json().catch(() => null);
  const offer = intro(body?.billing);
  if (body?.plan !== "nova_ads" || !offer) return Response.json({error:"Offer unavailable."},{status:410});
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret || process.env.NOVA_ADS_CHECKOUT !== "enabled")
    return Response.json({error:"Sales are not open yet."},{status:503});
  try {
    const existing = d1Rows(await queryD1(
      "SELECT stripe_subscription_id FROM users WHERE clerk_id=? AND stripe_subscription_id IS NOT NULL AND subscription_status IN ('active','trialing','past_due','unpaid') LIMIT 1",[userId]));
    if (existing.length) return Response.json({error:"An active subscription already exists."},{status:409});
    const metadata = {userId, plan:"nova_ads", billing:"monthly", intro:body.billing};
    const stripe = new Stripe(secret);
    // The one-time item is due immediately. Only the recurring item is deferred.
    const session = await stripe.checkout.sessions.create({
      ui_mode:"embedded_page", mode:"subscription", payment_method_types:["card"],
      client_reference_id:userId, metadata,
      line_items:[
        {quantity:1,price_data:{currency:"usd",unit_amount:offer.cents,product_data:{name:"NOVA Ads · "+offer.weeks+" weeks paid access"}}},
        {quantity:1,price_data:{currency:"usd",unit_amount:renewal,recurring:{interval:"month"},product_data:{name:"NOVA Ads · monthly renewal"}}},
      ],
      subscription_data:{metadata,trial_period_days:offer.weeks*7},
      return_url:novaOrigin(req)+"/dashboard/ads?subscribed=true",
    },{idempotencyKey:`nova-ads-${userId}-${body.billing}-${Math.floor(Date.now()/1800000)}`});
    return Response.json({clientSecret:session.client_secret});
  } catch {
    return Response.json({error:"Checkout unavailable."},{status:503});
  }
}
