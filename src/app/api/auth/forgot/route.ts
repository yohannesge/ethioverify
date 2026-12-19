import { NextResponse } from "next/server";
import { createPasswordResetToken } from "@/lib/serverStore";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { email?: string };
  const result = await createPasswordResetToken(body.email ?? "");
  if (result.error || !result.token) {
    return NextResponse.json(
      { error: result.error || "Could not create reset code." },
      { status: 400 }
    );
  }
  return NextResponse.json({
    ok: true,
    resetCode: result.token,
    message: "Reset code generated (expires in 30 minutes).",
  });
}
