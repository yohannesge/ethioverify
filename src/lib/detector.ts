export interface SentenceResult {
  text: string;
  aiScore: number;
  label: "Human-like" | "Mixed" | "AI-like";
}

export interface DetectionReport {
  overallAiScore: number;
  burstiness: number;
  lexicalDiversity: number;
  flaggedPhrases: string[];
  sentences: SentenceResult[];
}

const COMMON_AI_PHRASES = [
  "delve into",
  "in today's fast-paced world",
  "it is important to note",
  "furthermore",
  "moreover",
  "in conclusion",
  "tapestry",
  "testament to",
  "crucial role",
  "በዛሬው ፈጣን ዓለም",
  "ማስተዋል አስፈላጊ ነው",
  "በማጠቃለያ",
  "ከዚህም በላይ",
  "ወሳኝ ሚና ይጫወታል",
];

export function analyzeText(input: string): DetectionReport {
  const clean = input.trim();
  const rawSentences = clean
    .split(/(?<=[.!?።])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const words = clean.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
  const uniqueWords = new Set(words);
  const lexicalDiversity =
    words.length > 0 ? Math.round((uniqueWords.size / words.length) * 100) : 0;

  const lengths = rawSentences.map((s) => s.split(/\s+/).length);
  const mean =
    lengths.length > 0
      ? lengths.reduce((sum, n) => sum + n, 0) / lengths.length
      : 0;
  const variance =
    lengths.length > 0
      ? lengths.reduce((sum, n) => sum + (n - mean) ** 2, 0) / lengths.length
      : 0;
  const burstiness = Math.min(100, Math.round(Math.sqrt(variance) * 10));

  const lower = clean.toLowerCase();
  const flaggedPhrases = COMMON_AI_PHRASES.filter((phrase) =>
    lower.includes(phrase.toLowerCase())
  );

  const sentences: SentenceResult[] = rawSentences.map((text) => {
    const sLower = text.toLowerCase();
    const wordCount = text.split(/\s+/).length;
    let score = 40;

    if (wordCount >= 16 && wordCount <= 26) score += 18;
    if (burstiness < 35) score += 15;
    if (lexicalDiversity < 55) score += 12;
    if (COMMON_AI_PHRASES.some((p) => sLower.includes(p.toLowerCase()))) {
      score += 25;
    }

    const aiScore = Math.max(5, Math.min(95, score));
    const label =
      aiScore >= 65 ? "AI-like" : aiScore >= 45 ? "Mixed" : "Human-like";

    return { text, aiScore, label };
  });

  const overallAiScore =
    sentences.length > 0
      ? Math.round(
          sentences.reduce((sum, s) => sum + s.aiScore, 0) / sentences.length
        )
      : 0;

  return {
    overallAiScore,
    burstiness,
    lexicalDiversity,
    flaggedPhrases,
    sentences,
  };
}
