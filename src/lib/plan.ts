import "server-only";
import Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";

// Unlimited is active while unlimited_until is in the future. When it lapses we
// ask Stripe once whether the subscription renewed (no webhook needed) and extend it.
export async function hasUnlimited(admin: SupabaseClient, userId: string) {
  const { data: p } = await admin.from("profiles")
    .select("unlimited_until, stripe_subscription_id").eq("id", userId).single();
  if (!p) return false;
  if (p.unlimited_until && new Date(p.unlimited_until) > new Date()) return true;
  if (!p.stripe_subscription_id) return false;
  const until = await periodEnd(p.stripe_subscription_id);
  if (until && until > new Date()) {
    await admin.from("profiles").update({ unlimited_until: until.toISOString() }).eq("id", userId);
    return true;
  }
  return false;
}

// End of the paid period for an active subscription, or null.
export async function periodEnd(subscriptionId: string) {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  if (!["active", "trialing"].includes(sub.status)) return null;
  // Newer Stripe API versions keep the period on the subscription item.
  const s = sub as unknown as { current_period_end?: number; items: { data: { current_period_end?: number }[] } };
  const end = s.current_period_end ?? s.items.data[0]?.current_period_end;
  return end ? new Date(end * 1000) : null;
}
