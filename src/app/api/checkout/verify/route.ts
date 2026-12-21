import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { periodEnd } from "@/lib/plan";

// Stripe sends the buyer back here. We ask Stripe directly whether this checkout
// was really paid (the browser can't fake that), then add credits or turn on Unlimited.
// purchases.stripe_session_id is UNIQUE, so refreshing can't apply it twice.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const sessionId = url.searchParams.get("session_id");
  const back = (q: string) => NextResponse.redirect(`${url.origin}/dashboard?checkout=${q}`);

  const { user } = await getUser();
  if (!user || !sessionId) return back("error");

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  const checkout = await stripe.checkout.sessions.retrieve(sessionId);
  if (checkout.payment_status !== "paid" || checkout.metadata?.user_id !== user.id) return back("error");

  const admin = createAdminClient();
  const credits = Number(checkout.metadata?.credits ?? 0);
  const { error } = await admin.from("purchases").insert({
    user_id: user.id, stripe_session_id: checkout.id, amount_cents: checkout.amount_total ?? 0, credits,
  });
  if (error) return back("success"); // already recorded

  if (checkout.mode === "subscription" && typeof checkout.subscription === "string") {
    const until = (await periodEnd(checkout.subscription)) ?? new Date(Date.now() + 31 * 864e5);
    await admin.from("profiles").update({
      stripe_subscription_id: checkout.subscription, unlimited_until: until.toISOString(), unlimited_cancelling: false,
    }).eq("id", user.id);
    return back("unlimited");
  }

  const { data: profile } = await admin.from("profiles").select("credits").eq("id", user.id).single();
  await admin.from("profiles").update({ credits: (profile?.credits ?? 0) + credits }).eq("id", user.id);
  return back("success");
}
