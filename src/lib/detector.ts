export interface SentenceResult {
  text: string;
  aiScore: number;
  label: "Human-like" | "Mixed" | "AI-like";
}

export interface DetectionReport {
  detectedLanguage: string;
  sentenceCount: number;
  overallAiScore: number;
  burstiness: number;
  lexicalDiversity: number;
  flaggedPhrases: string[];
  sentences: SentenceResult[];
}

const SENTENCE_END_CHARS = new Set([
  ".",
  "!",
  "?",
  "።",
  "؟",
  "۔",
  "।",
  "。",
  "！",
  "？",
]);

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
  "በአጠቃላይ ሲታይ",
  "ይህንንም ተከትሎ",
  "በተጨማሪም",
  "ልዩ ትኩረት ሊሰጠው ይገባል",
  "ከፍተኛ አስተዋጽኦ ያበረክታል",
  "በዘመናዊው ዓለም",
  "ይህም የሚያሳየው",
  "በሌላ በኩል ደግሞ",
  "በጥልቀት ስንመለከተው",
  "የማይተካ ሚና",
  "ኣብዚ ሕጂ እዋን",
  "ኣገዳሲ እዩ",
  "ብሓፈሻ",
  "addunyaa saffisaa har'aa keessatti",
  "xiyyeeffannoo kennuun barbaachisaa dha",
  "xumura irratti",
  "dabalataanis",
  "dans le monde d'aujourd'hui",
  "il est important de noter",
  "en conclusion",
  "de plus",
  "en el mundo actual",
  "es importante señalar",
  "en conclusión",
  "además",
  "in der heutigen schnelllebigen welt",
  "es ist wichtig zu beachten",
  "zusammenfassend",
  "no mundo acelerado de hoje",
  "é importante notar",
  "em conclusão",
  "في عالم اليوم سريع الخطى",
  "من المهم أن نلاحظ",
  "في الختام",
  "علاوة على ذلك",
  "在当今快节奏的世界中",
  "值得注意的是",
  "总而言之",
];

function detectScriptOrLanguage(text: string): string {
  if (!text) return "Auto-detect (All Languages)";
  if (/[\u1200-\u137F]/.test(text)) return "Ethiopic (Amharic / Tigrinya)";
  if (/[\u0600-\u06FF]/.test(text)) return "Arabic / Perso-Arabic script";
  if (/[\u0400-\u04FF]/.test(text)) return "Cyrillic script";
  if (/[\u4E00-\u9FFF]/.test(text)) return "Chinese (CJK script)";
  if (/[\u3040-\u30FF]/.test(text)) return "Japanese script";
  if (/[\uAC00-\uD7AF]/.test(text)) return "Korean (Hangul script)";
  if (/[\u0900-\u097F]/.test(text)) return "Devanagari script";
  if (/[\u0590-\u05FF]/.test(text)) return "Hebrew script";
  return "Latin / Multilingual (Auto)";
}

function tokenizeWords(text: string): string[] {
  const spaced = text.toLowerCase().match(/[\p{L}\p{M}\p{N}']+/gu) ?? [];
  const tokens: string[] = [];
  for (const token of spaced) {
    if (/[\u4E00-\u9FFF\u3040-\u30FF]/.test(token) && token.length > 2) {
      for (let i = 0; i < token.length - 1; i++) {
        tokens.push(token.slice(i, i + 2));
      }
    } else {
      tokens.push(token);
    }
  }
  return tokens;
}

function splitSentences(text: string): {
  allSegments: string[];
  completedCount: number;
} {
  const allSegments: string[] = [];
  let completedCount = 0;
  let start = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (!SENTENCE_END_CHARS.has(ch)) continue;

    if (ch === ".") {
      const prev = text[i - 1] ?? "";
      const next = text[i + 1] ?? "";
      // Ignore decimal numbers such as 3.5
      if (/\d/.test(prev) && /\d/.test(next)) continue;
      // Ignore numbered list markers such as "1. " or "12.\n"
      const prefix = text.slice(start, i).trim();
      if (/^\d+$/.test(prefix)) continue;
    }

    const segment = text.slice(start, i + 1).trim();
    if (segment.length > 0) {
      allSegments.push(segment);
      completedCount++;
    }
    start = i + 1;
  }

  const remainder = text.slice(start).trim();
  if (remainder.length > 0) {
    allSegments.push(remainder);
  }

  return { allSegments, completedCount };
}

export function analyzeText(input: string): DetectionReport {
  const clean = input.trim();
  const detectedLanguage = detectScriptOrLanguage(clean);

  const { allSegments: rawSentences, completedCount: sentenceCount } =
    splitSentences(clean);

  const words = tokenizeWords(clean);
  const uniqueWords = new Set(words);
  const lexicalDiversity =
    words.length > 0 ? Math.round((uniqueWords.size / words.length) * 100) : 0;

  const lengths = rawSentences.map((s) => Math.max(1, tokenizeWords(s).length));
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
    const wordCount = tokenizeWords(text).length;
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
    detectedLanguage,
    sentenceCount,
    overallAiScore,
    burstiness,
    lexicalDiversity,
    flaggedPhrases,
    sentences,
  };
}
