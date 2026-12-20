import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getUser } from "@/lib/supabase/server";
import { PACKS, type PackKey } from "@/lib/pricing";

// POST { pack: "self" | "pro" } → creates a Stripe Checkout page (TEST mode) and returns its URL.
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const key: PackKey = body.pack === "pro" ? "pro" : "self";
  const PACK = PACKS[key];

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
          description: "AI haircut checks: fade, dark spots, box-up, line-up, scissor work and symmetry.",
        },
      },
    }],
    metadata: { user_id: user.id, credits: String(PACK.credits), pack: key },
    success_url: `${origin}/api/checkout/verify?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/dashboard?checkout=cancelled`,
  });

  return NextResponse.json({ url: checkout.url });
}
