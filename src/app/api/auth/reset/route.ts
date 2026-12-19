import { NextResponse } from "next/server";
import { resetPasswordWithToken } from "@/lib/serverStore";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    token?: string;
    newPassword?: string;
  };
  const result = await resetPasswordWithToken({
    token: body.token ?? "",
    newPassword: body.newPassword ?? "",
  });
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
