import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getUserFromToken,
  listBackendSubmissions,
  SESSION_COOKIE_NAME,
} from "@/lib/serverStore";

function tokenize(text: string): string[] {
  const matches = text
    .toLowerCase()
    .match(/[\p{L}\p{N}\u1200-\u137F]+/gu);
  return matches ? matches.filter((w) => w.length >= 2) : [];
}

function makeBigrams(tokens: string[]): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i < tokens.length - 1; i += 1) {
    out.add(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return out;
}

function overlapPercent(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const item of a) {
    if (b.has(item)) shared += 1;
  }
  return Math.round((shared / a.size) * 100);
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const user = await getUserFromToken(
    cookieStore.get(SESSION_COOKIE_NAME)?.value
  );
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to compare against saved submissions." },
      { status: 401 }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    text?: string;
    excludeId?: string;
  };
  const draft = (body.text ?? "").trim();
  const draftTokens = tokenize(draft);

  if (draftTokens.length < 5) {
    return NextResponse.json(
      { error: "Enter at least 5 words to run corpus comparison." },
      { status: 400 }
    );
  }

  const draftWords = new Set(draftTokens);
  const draftBigrams = makeBigrams(draftTokens);
  const saved = await listBackendSubmissions(user);

  const matches = saved
    .filter((item) => item.id !== body.excludeId)
    .map((item) => {
      const targetTokens = tokenize(item.draft);
      const wordScore = overlapPercent(draftWords, new Set(targetTokens));
      const phraseScore = overlapPercent(
        draftBigrams,
        makeBigrams(targetTokens)
      );
      const similarity = Math.min(
        100,
        Math.round(wordScore * 0.4 + phraseScore * 0.6)
      );
      return {
        id: item.id,
        studentName: item.studentName,
        studentId: item.studentId,
        savedAt: item.savedAt,
        similarity,
        wordScore,
        phraseScore,
      };
    })
    .filter((m) => m.similarity > 0)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5);

  return NextResponse.json({
    comparedCount: saved.length,
    highestSimilarity: matches[0]?.similarity ?? 0,
    matches,
  });
}
