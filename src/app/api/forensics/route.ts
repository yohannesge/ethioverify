import { NextResponse } from "next/server";

const AI_MARKER_PHRASES = [
  "furthermore",
  "moreover",
  "in conclusion",
  "it is important to note",
  "plays a crucial role",
  "comprehensive overview",
  "delve into",
  "tapestry",
  "testament to",
  "in summary",
  "consequently",
  "nevertheless",
  "በተጨማሪም",
  "በመጨረሻም",
  "ለማጠቃለል",
  "አስፈላጊ ነው",
  "dabalees",
  "xumura irratti",
  "barbaachisaa dha",
];

function splitSentences(text: string): string[] {
  return text
    .replace(/\r\n/g, "\n")
    .split(/(?<=[.!?።])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 8)
    .slice(0, 120);
}

function tokenizeWords(text: string): string[] {
  const m = text.toLowerCase().match(/[\p{L}\p{N}\u1200-\u137F]+/gu);
  return m ?? [];
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { text?: string };
  const text = (body.text ?? "").trim();

  if (text.length < 20) {
    return NextResponse.json(
      { error: "Enter at least 20 characters for sentence-level forensics." },
      { status: 400 }
    );
  }

  const rawSentences = splitSentences(text);
  if (rawSentences.length === 0) {
    return NextResponse.json(
      { error: "No complete sentences detected." },
      { status: 400 }
    );
  }

  const lengths = rawSentences.map((s) => tokenizeWords(s).length);
  const meanLen =
    lengths.reduce((sum, n) => sum + n, 0) / Math.max(1, lengths.length);
  const variance =
    lengths.reduce((sum, n) => sum + (n - meanLen) ** 2, 0) /
    Math.max(1, lengths.length);
  const stdDev = Math.sqrt(variance);
  const burstiness = Math.min(
    100,
    Math.round((stdDev / Math.max(1, meanLen)) * 100)
  );

  const sentences = rawSentences.map((sentence, idx) => {
    const words = tokenizeWords(sentence);
    const wordCount = words.length;
    const uniqueRatio =
      wordCount > 0 ? new Set(words).size / wordCount : 1;
    const lower = sentence.toLowerCase();

    const matchedMarkers = AI_MARKER_PHRASES.filter((phrase) =>
      lower.includes(phrase)
    );

    const uniformLengthPenalty =
      wordCount >= 12 && Math.abs(wordCount - meanLen) <= 3 ? 22 : 0;
    const markerScore = Math.min(45, matchedMarkers.length * 22);
    const smoothnessScore = wordCount >= 10 && uniqueRatio > 0.85 ? 18 : 6;
    const lowBurstinessBonus = burstiness < 35 ? 16 : 0;

    const score = Math.max(
      5,
      Math.min(
        98,
        Math.round(
          10 +
            uniformLengthPenalty +
            markerScore +
            smoothnessScore +
            lowBurstinessBonus
        )
      )
    );

    const level: "Low" | "Medium" | "High" =
      score >= 65 ? "High" : score >= 40 ? "Medium" : "Low";

    const reasons: string[] = [];
    if (matchedMarkers.length > 0) {
      reasons.push(`template phrase (${matchedMarkers.slice(0, 2).join(", ")})`);
    }
    if (uniformLengthPenalty > 0) {
      reasons.push("uniform sentence length");
    }
    if (lowBurstinessBonus > 0) {
      reasons.push("low burstiness across draft");
    }
    if (reasons.length === 0) {
      reasons.push("natural variation");
    }

    return {
      index: idx + 1,
      text: sentence,
      wordCount,
      score,
      level,
      reason: reasons.join(" • "),
    };
  });

  const avgScore = Math.round(
    sentences.reduce((sum, s) => sum + s.score, 0) / sentences.length
  );
  const highCount = sentences.filter((s) => s.level === "High").length;
  const mediumCount = sentences.filter((s) => s.level === "Medium").length;

  return NextResponse.json({
    sentenceCount: sentences.length,
    averageScore: avgScore,
    burstiness,
    highCount,
    mediumCount,
    note: "Sentence scores are statistical review indicators, not proof of AI authorship.",
    sentences,
  });
}
