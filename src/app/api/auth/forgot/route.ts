import { NextResponse } from "next/server";
import { createPasswordResetToken } from "@/lib/serverStore";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { email?: string };
  const email = (body.email ?? "").trim().toLowerCase();

  if (!email.includes("@")) {
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 }
    );
  }

  const result = await createPasswordResetToken(email);

  if (result.token) {
    const resendKey = process.env.RESEND_API_KEY?.trim();
    const fromEmail =
      process.env.EMAIL_FROM?.trim() || "EthioVerify <onboarding@resend.dev>";

    if (!resendKey) {
      return NextResponse.json(
        {
          error:
            "Email service is not configured on the server (set RESEND_API_KEY).",
        },
        { status: 503 }
      );
    }

    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [email],
        subject: "EthioVerify Password Reset Code",
        text: `Your EthioVerify password reset code is: ${result.token}\n\nThis code expires in 30 minutes. If you did not request it, ignore this email.`,
      }),
    });

    if (!emailRes.ok) {
      return NextResponse.json(
        { error: "Could not send reset email. Please try again later." },
        { status: 502 }
      );
    }
  }

  return NextResponse.json({
    ok: true,
    message:
      "If an account exists for that email, a reset code has been sent to your inbox.",
  });
}
