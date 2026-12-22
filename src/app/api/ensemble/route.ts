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

function charTrigrams(text: string): Map<string, number> {
  const clean = text.toLowerCase().replace(/\s+/g, " ").trim();
  const map = new Map<string, number>();
  for (let i = 0; i <= clean.length - 3; i += 1) {
    const tri = clean.slice(i, i + 3);
    map.set(tri, (map.get(tri) ?? 0) + 1);
  }
  return map;
}

function cosineSimilarity(
  a: Map<string, number>,
  b: Map<string, number>
): number {
  if (a.size === 0 || b.size === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, v] of a) {
    normA += v * v;
    const bv = b.get(k);
    if (bv) dot += v * bv;
  }
  for (const v of b.values()) normB += v * v;
  if (normA === 0 || normB === 0) return 0;
  return Math.round((dot / (Math.sqrt(normA) * Math.sqrt(normB))) * 100);
}

function computePerplexityProxy(words: string[]): number {
  if (words.length < 6) return 50;
  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) ?? 0) + 1);
  let entropy = 0;
  for (const count of freq.values()) {
    const p = count / words.length;
    entropy -= p * Math.log2(p);
  }
  const maxEntropy = Math.log2(words.length);
  const normalized = maxEntropy > 0 ? entropy / maxEntropy : 0.5;
  const predictabilityScore = Math.round(normalized * 100);
  return Math.max(5, Math.min(98, predictabilityScore));
}

function computeStylometryScore(text: string, words: string[]): number {
  const sentences = text
    .split(/(?<=[.!?።])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);

  const starters = new Set(
    sentences.map((s) => tokenize(s)[0]).filter(Boolean)
  );
  const starterDiversity =
    sentences.length > 0 ? starters.size / sentences.length : 1;

  const punctuationMatches = text.match(/[,;—–()፤፣]/g) ?? [];
  const punctDensity = punctuationMatches.length / Math.max(1, words.length);

  const passiveMatches =
    text.toLowerCase().match(/\b(is|are|was|were|been|being)\s+\w+ed\b/g) ??
    [];
  const passiveRatio = passiveMatches.length / Math.max(1, sentences.length);

  let score = 35;
  if (starterDiversity < 0.65) score += 22;
  if (punctDensity >= 0.08 && punctDensity <= 0.18) score += 16;
  if (passiveRatio > 0.25) score += 18;
  return Math.max(5, Math.min(98, score));
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { text?: string };
  const text = (body.text ?? "").trim();
  const words = tokenize(text);

  if (words.length < 15) {
    return NextResponse.json(
      { error: "Enter at least 15 words to run the Multi-Engine Ensemble." },
      { status: 400 }
    );
  }

  const perplexityScore = computePerplexityProxy(words);
  const stylometryScore = computeStylometryScore(text, words);

  const cookieStore = await cookies();
  const user = await getUserFromToken(
    cookieStore.get(SESSION_COOKIE_NAME)?.value
  );

  let paraphraseMax = 0;
  let paraphraseSource = "";

  if (user) {
    const saved = await listBackendSubmissions(user);
    const targetVec = charTrigrams(text);
    for (const item of saved) {
      const sim = cosineSimilarity(targetVec, charTrigrams(item.draft));
      if (sim > paraphraseMax) {
        paraphraseMax = sim;
        paraphraseSource = `${item.studentName} (${item.studentId})`;
      }
    }
  }

  const ensembleAiScore = Math.round(
    perplexityScore * 0.55 + stylometryScore * 0.45
  );

  const verdict =
    ensembleAiScore >= 68
      ? "High Synthetic Pattern"
      : ensembleAiScore >= 42
      ? "Mixed / Review Recommended"
      : "Likely Human-Drafted";

  return NextResponse.json({
    ensembleAiScore,
    verdict,
    engines: {
      perplexityEngine: perplexityScore,
      stylometryEngine: stylometryScore,
      paraphraseCosine: paraphraseMax,
      paraphraseSource,
    },
    wordCount: words.length,
    disclaimer:
      "Multi-engine statistical indicator across entropy, stylometry, and character-trigram vector similarity.",
  });
}
