import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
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
    const gmailUser = process.env.GMAIL_USER?.trim();
    const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");

    if (!gmailUser || !gmailPass) {
      return NextResponse.json(
        {
          error:
            "Email service is not configured (set GMAIL_USER and GMAIL_APP_PASSWORD).",
        },
        { status: 503 }
      );
    }

    try {
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: gmailUser,
          pass: gmailPass,
        },
      });

      await transporter.sendMail({
        from: `EthioVerify <${gmailUser}>`,
        to: email,
        subject: "EthioVerify Password Reset Code",
        text: `Your EthioVerify password reset code is: ${result.token}\n\nThis code expires in 30 minutes. If you did not request it, ignore this email.`,
      });
    } catch {
      return NextResponse.json(
        { error: "Could not send reset email. Please try again later." },
        { status: 502 }
      );
    }
  }

  return NextResponse.json({
    ok: true,
    message:
      "If an account exists for that email, a 6-digit reset code has been sent to your inbox.",
  });
}
