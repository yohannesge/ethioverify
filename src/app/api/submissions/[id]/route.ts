import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getUserFromToken,
  removeBackendSubmission,
  SESSION_COOKIE_NAME,
} from "@/lib/serverStore";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const user = await getUserFromToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const { id } = await context.params;
  const removed = await removeBackendSubmission(user, id);
  if (!removed) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
