import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getUserFromToken,
  SESSION_COOKIE_NAME,
  updateUserPlan,
} from "@/lib/serverStore";

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const user = await getUserFromToken(
    cookieStore.get(SESSION_COOKIE_NAME)?.value
  );
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    paymentRef?: string;
  };
  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
  const priceId = process.env.STRIPE_PRICE_ID?.trim();
  const origin =
    request.headers.get("origin") || "https://onrender.com";

  if (stripeKey && priceId) {
    const form = new URLSearchParams({
      mode: "subscription",
      "line_items[0][price]": priceId,
      "line_items[0][quantity]": "1",
      success_url: `${origin}/?billing=success`,
      cancel_url: `${origin}/?billing=cancelled`,
      customer_email: user.email,
    });
    const stripeRes = await fetch(
      "https://stripe.com",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      }
    );
    const data = (await stripeRes.json().catch(() => ({}))) as {
      url?: string;
      error?: { message?: string };
    };
    if (stripeRes.ok && data.url) {
      return NextResponse.json({ checkoutUrl: data.url });
    }
    return NextResponse.json(
      { error: data.error?.message || "Stripe checkout error." },
      { status: 502 }
    );
  }

  const ref = (body.paymentRef ?? "").trim();
  if (ref.length < 4) {
    return NextResponse.json(
      { error: "Enter a payment reference (Telebirr / Bank receipt ID)." },
      { status: 400 }
    );
  }

  await updateUserPlan({ userId: user.id, plan: "pro" });
  return NextResponse.json({
    ok: true,
    plan: "pro",
    reference: ref,
  });
}
