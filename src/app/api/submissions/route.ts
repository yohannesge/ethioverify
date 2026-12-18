import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  addBackendSubmission,
  getUserFromToken,
  listBackendSubmissions,
  SESSION_COOKIE_NAME,
} from "@/lib/serverStore";

export async function GET() {
  const cookieStore = await cookies();
  const user = await getUserFromToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const submissions = await listBackendSubmissions(user);
  return NextResponse.json({ submissions });
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const user = await getUserFromToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    studentName?: string;
    studentId?: string;
    draft?: string;
    aiScore?: number;
    pasteRatio?: number;
    similarity?: number;
    riskLevel?: "Low" | "Medium" | "High";
  };
  if (!body.draft || !body.draft.trim()) {
    return NextResponse.json({ error: "Draft is empty." }, { status: 400 });
  }
  const saved = await addBackendSubmission(user, {
    studentName: body.studentName ?? user.fullName,
    studentId: body.studentId ?? user.studentId ?? "N/A",
    draft: body.draft,
    aiScore: Number(body.aiScore ?? 0),
    pasteRatio: Number(body.pasteRatio ?? 0),
    similarity: Number(body.similarity ?? 0),
    riskLevel:
      body.riskLevel === "High" || body.riskLevel === "Medium"
        ? body.riskLevel
        : "Low",
  });
  return NextResponse.json({ submission: saved }, { status: 201 });
}
