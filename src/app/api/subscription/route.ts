import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// POST { cancel: boolean } → cancel Unlimited at the end of the paid month (or undo that).
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const { cancel } = await req.json();
  const admin = createAdminClient();
  const { data: p } = await admin.from("profiles").select("stripe_subscription_id").eq("id", user.id).single();
  if (!p?.stripe_subscription_id) return NextResponse.json({ error: "No subscription" }, { status: 404 });

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  await stripe.subscriptions.update(p.stripe_subscription_id, { cancel_at_period_end: !!cancel });
  await admin.from("profiles").update({ unlimited_cancelling: !!cancel }).eq("id", user.id);
  return NextResponse.json({ ok: true });
}
