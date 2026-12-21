import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getUser } from "@/lib/supabase/server";
import { PACK, UNLIMITED } from "@/lib/pricing";

// POST { plan: "pack" | "unlimited" } → creates a Stripe Checkout page (TEST mode) and returns its URL.
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const unlimited = body.plan === "unlimited";

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;

  const checkout = await stripe.checkout.sessions.create({
    mode: unlimited ? "subscription" : "payment",
    customer_email: user.email ?? undefined,
    line_items: [{
      quantity: 1,
      price_data: unlimited
        ? {
            currency: "usd", unit_amount: UNLIMITED.amount_cents, recurring: { interval: "month" },
            product_data: { name: UNLIMITED.name, description: "Unlimited AI haircut checks. Cancel anytime." },
          }
        : {
            currency: "usd", unit_amount: PACK.amount_cents,
            product_data: { name: PACK.name, description: "Fade, dark spots, box-up, line-up, scissor work and symmetry." },
          },
    }],
    metadata: { user_id: user.id, plan: unlimited ? "unlimited" : "pack", credits: unlimited ? "0" : String(PACK.credits) },
    success_url: `${origin}/api/checkout/verify?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/dashboard?checkout=cancelled`,
  });

  return NextResponse.json({ url: checkout.url });
}
