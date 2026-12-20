import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getUser } from "@/lib/supabase/server";
import { PACK } from "@/lib/pricing";

// POST → creates a Stripe Checkout page (TEST mode) and returns its URL.
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;

  const checkout = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: user.email ?? undefined,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: PACK.amount_cents,
        product_data: {
          name: PACK.name,
          description: "360 scan reading, personalized cut map, up to 6 AI checks and a style preview per haircut.",
        },
      },
    }],
    metadata: { user_id: user.id, credits: String(PACK.credits) },
    success_url: `${origin}/api/checkout/verify?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/dashboard?checkout=cancelled`,
  });

  return NextResponse.json({ url: checkout.url });
}
