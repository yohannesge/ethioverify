import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getUserFromToken,
  listBackendSubmissions,
  SESSION_COOKIE_NAME,
} from "@/lib/serverStore";

function tokenize(text: string): string[] {
  const m = text.toLowerCase().match(/[\p{L}\p{N}\u1200-\u137F]+/gu);
  return m ?? [];
}

function extractShingles(words: string[], size = 4): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i <= words.length - size; i += 1) {
    set.add(words.slice(i, i + size).join(" "));
  }
  return set;
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const user = await getUserFromToken(
    cookieStore.get(SESSION_COOKIE_NAME)?.value
  );
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to run deep span plagiarism scan." },
      { status: 401 }
    );
  }

  const body = (await request.json().catch(() => ({}))) as { text?: string };
  const text = (body.text ?? "").trim();
  const words = tokenize(text);

  if (words.length < 10) {
    return NextResponse.json(
      { error: "Enter at least 10 words for deep plagiarism span detection." },
      { status: 400 }
    );
  }

  const draftShingles = extractShingles(words, 4);
  const saved = await listBackendSubmissions(user);

  const reports = saved
    .map((item) => {
      const targetWords = tokenize(item.draft);
      const targetShingles = extractShingles(targetWords, 4);
      const matchedPhrases: string[] = [];

      for (const shingle of draftShingles) {
        if (targetShingles.has(shingle)) {
          matchedPhrases.push(shingle);
        }
      }

      const similarity =
        draftShingles.size > 0
          ? Math.min(
              100,
              Math.round((matchedPhrases.length / draftShingles.size) * 100)
            )
          : 0;

      return {
        id: item.id,
        studentName: item.studentName,
        studentId: item.studentId,
        similarity,
        matchedSpanCount: matchedPhrases.length,
        matchedPhrases: matchedPhrases.slice(0, 6),
      };
    })
    .filter((r) => r.matchedSpanCount > 0)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5);

  return NextResponse.json({
    scannedDocuments: saved.length,
    overallPlagiarismScore: reports[0]?.similarity ?? 0,
    reports,
  });
}
