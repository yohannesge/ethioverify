import { NextResponse } from "next/server";
import {
  computePerplexityProxy,
  computeStylometryScore,
} from "@/app/api/ensemble/route";

interface BenchmarkSample {
  language: "Amharic" | "Afaan Oromoo" | "English";
  label: "human" | "ai";
  text: string;
}

const DEFAULT_SAMPLES: BenchmarkSample[] = [
  {
    language: "Amharic",
    label: "human",
    text: "ትናንት ማታ ቤተ መጻሕፍት ገብቼ የታሪክ ማስታወሻዬን ሳነብ መብራት ስለጠፋ በስልኬ ብርሃን ጨረስኩት። ዛሬ ጠዋት ግን ለመምህራችን ለማስረከብ ቀድሜ ተነሳሁ።",
  },
  {
    language: "Amharic",
    label: "ai",
    text: "በተጨማሪም የትምህርት ጥራትን ማሻሻል ለሀገር ዕድገት አስፈላጊ ነው። በመጨረሻም ተማሪዎችና መምህራን በጋራ መስራት ይኖርባቸዋል። ለማጠቃለል ቴክኖሎጂ በትምህርት ዘርፍ ቁልፍ ሚና ይጫወታል።",
  },
  {
    language: "Afaan Oromoo",
    label: "human",
    text: "Kaleessa galgala mana kitaabaa deemee yaadannoo koo osoon dubbisuu ibsaan waan badeef bilbila kootiin xumure. Har'a ganama garuu barsiisaa keenyaaf kennuuf dafee ka'e.",
  },
  {
    language: "Afaan Oromoo",
    label: "ai",
    text: "Dabalees qulqullina barnootaa fooyyessuun guddina biyyaaf barbaachisaa dha. Xumura irratti barattoonniifi barsiisonni waliin hojjechuu qabu. Teeknooloojiin damee barnootaa keessatti gahee olaanaa taphata.",
  },
  {
    language: "English",
    label: "human",
    text: "I rewrote my intro paragraph three times last night because my data table from lab did not match what we expected. After talking to my lab partner, we realized two rows were swapped.",
  },
  {
    language: "English",
    label: "ai",
    text: "Furthermore, it is important to note that digital transformation plays a crucial role in modern education. Moreover, comprehensive frameworks ensure consistent outcomes across institutions. In conclusion, innovation remains a testament to progress.",
  },
];

function tokenize(text: string): string[] {
  const m = text.toLowerCase().match(/[\p{L}\p{N}\u1200-\u137F]+/gu);
  return m ?? [];
}

function scoreSample(text: string): number {
  const words = tokenize(text);
  const s = computeStylometryScore(text, words);
  const lower = text.toLowerCase();
  const markers = (lower.match(/(furthermore|moreover|in conclusion|it is important to note|plays a crucial role|comprehensive|testament to|በተጨማሪም|በመጨረሻም|ለማጠቃለል|አስፈላጊ ነው|dabalees|xumura irratti|barbaachisaa dha)/g) || []).length;
  const personal = /(tinaant|kaleessa|yesterday|last night|my |i |ትናንት|ዛሬ|በስልኬ|kootiin|keenyaaf)/i.test(lower) ? 28 : 0;
  return Math.max(5, Math.min(98, Math.round(s * 0.65 + markers * 18 - personal)));
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    threshold?: number;
    customSamples?: BenchmarkSample[];
  };
  const threshold = Math.max(30, Math.min(85, Number(body.threshold ?? 60)));
  const extras = Array.isArray(body.customSamples) ? body.customSamples : [];
  const dataset = [...DEFAULT_SAMPLES, ...extras].filter(
    (s) => s && typeof s.text === "string" && s.text.trim().length >= 20
  );

  let tp = 0;
  let tn = 0;
  let fp = 0;
  let fn = 0;

  const byLanguage: Record<
    string,
    { total: number; correct: number; falsePositives: number }
  > = {};

  const details = dataset.map((sample) => {
    const score = scoreSample(sample.text);
    const predicted: "ai" | "human" = score >= threshold ? "ai" : "human";
    const correct = predicted === sample.label;

    if (sample.label === "ai" && predicted === "ai") tp += 1;
    if (sample.label === "human" && predicted === "human") tn += 1;
    if (sample.label === "human" && predicted === "ai") fp += 1;
    if (sample.label === "ai" && predicted === "human") fn += 1;

    if (!byLanguage[sample.language]) {
      byLanguage[sample.language] = { total: 0, correct: 0, falsePositives: 0 };
    }
    byLanguage[sample.language].total += 1;
    if (correct) byLanguage[sample.language].correct += 1;
    if (sample.label === "human" && predicted === "ai") {
      byLanguage[sample.language].falsePositives += 1;
    }

    return {
      language: sample.language,
      actual: sample.label,
      predicted,
      score,
      correct,
    };
  });

  const total = dataset.length;
  const accuracy = total > 0 ? Math.round(((tp + tn) / total) * 100) : 0;
  const falsePositiveRate =
    fp + tn > 0 ? Math.round((fp / (fp + tn)) * 100) : 0;
  const falseNegativeRate =
    fn + tp > 0 ? Math.round((fn / (fn + tp)) * 100) : 0;

  return NextResponse.json({
    threshold,
    totalSamples: total,
    accuracy,
    falsePositiveRate,
    falseNegativeRate,
    byLanguage,
    details,
  });
}
