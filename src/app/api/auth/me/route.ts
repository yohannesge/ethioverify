import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getUserFromToken, SESSION_COOKIE_NAME } from "@/lib/serverStore";

export async function GET() {
  const cookieStore = await cookies();
  const user = await getUserFromToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  return NextResponse.json({ user });
}
