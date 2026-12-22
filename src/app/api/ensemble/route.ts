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

export function computePerplexityProxy(words: string[]): number {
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
  return Math.max(5, Math.min(98, Math.round(normalized * 100)));
}

export function computeStylometryScore(text: string, words: string[]): number {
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

async function queryExternalClassifier(text: string): Promise<{
  score: number | null;
  provider: string;
}> {
  const customUrl = process.env.PYTHON_CLASSIFIER_URL?.trim();
  if (customUrl) {
    try {
      const res = await fetch(customUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(process.env.PYTHON_CLASSIFIER_KEY?.trim()
            ? { Authorization: `Bearer ${process.env.PYTHON_CLASSIFIER_KEY.trim()}` }
            : {}),
        },
        body: JSON.stringify({ text: text.slice(0, 4000) }),
      });
      if (res.ok) {
        const data = (await res.json()) as { aiScore?: number; score?: number };
        const val = data.aiScore ?? data.score;
        if (typeof val === "number" && Number.isFinite(val)) {
          return {
            score: Math.max(0, Math.min(100, Math.round(val))),
            provider: "Python FastAPI Classifier",
          };
        }
      }
    } catch {
      // Fallback to HuggingFace or local engines
    }
  }

  const hfToken = process.env.HF_API_TOKEN?.trim();
  const hfModel =
    process.env.HF_MODEL_ID?.trim() || "roberta-base-openai-detector";
  if (hfToken) {
    try {
      const hfEndpoint = new URL(
        `/models/${encodeURIComponent(hfModel)}`,
        "https://huggingface.co"
      );
      const res = await fetch(hfEndpoint.toString(), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${hfToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ inputs: text.slice(0, 2000) }),
      });
      if (res.ok) {
        const raw = (await res.json()) as Array<
          Array<{ label?: string; score?: number }>
        >;
        const items = Array.isArray(raw?.[0]) ? raw[0] : [];
        const fakeItem = items.find((i) =>
          /fake|ai|generated|label_1/i.test(i.label ?? "")
        );
        if (fakeItem && typeof fakeItem.score === "number") {
          return {
            score: Math.round(fakeItem.score * 100),
            provider: `HuggingFace (${hfModel})`,
          };
        }
      }
    } catch {
      // Fallback to local engines
    }
  }

  return { score: null, provider: "Built-in Statistical Engines" };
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
  const external = await queryExternalClassifier(text);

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

  const ensembleAiScore =
    external.score !== null
      ? Math.round(
          external.score * 0.5 +
            perplexityScore * 0.3 +
            stylometryScore * 0.2
        )
      : Math.round(perplexityScore * 0.55 + stylometryScore * 0.45);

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
      neuralClassifierScore: external.score,
      neuralProvider: external.provider,
    },
    wordCount: words.length,
    disclaimer:
      "Multi-engine statistical indicator across entropy, stylometry, neural classifier, and character-trigram vector similarity.",
  });
}
