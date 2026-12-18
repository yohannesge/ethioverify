import { NextResponse } from "next/server";
import {
  createSessionToken,
  registerBackendUser,
  SESSION_COOKIE_NAME,
  type UserRole,
} from "@/lib/serverStore";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    fullName?: string;
    email?: string;
    password?: string;
    role?: UserRole;
    studentId?: string;
  };
  const result = await registerBackendUser({
    fullName: body.fullName ?? "",
    email: body.email ?? "",
    password: body.password ?? "",
    role: body.role === "student" ? "student" : "teacher",
    studentId: body.studentId,
  });
  if (result.error || !result.user) {
    return NextResponse.json(
      { error: result.error || "Registration failed." },
      { status: 400 }
    );
  }
  const response = NextResponse.json({ user: result.user }, { status: 201 });
  response.cookies.set(SESSION_COOKIE_NAME, createSessionToken(result.user.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
