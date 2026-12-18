import { NextResponse } from "next/server";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  verifyBackendUser,
} from "@/lib/serverStore";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
  };
  const result = await verifyBackendUser({
    email: body.email ?? "",
    password: body.password ?? "",
  });
  if (result.error || !result.user) {
    return NextResponse.json(
      { error: result.error || "Sign in failed." },
      { status: 401 }
    );
  }
  const response = NextResponse.json({ user: result.user });
  response.cookies.set(SESSION_COOKIE_NAME, createSessionToken(result.user.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
