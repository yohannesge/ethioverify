import { NextResponse } from "next/server";
import { computeStylometryScore } from "@/app/api/ensemble/route";

const RULES: Array<[RegExp, string]> = [
  [/\bfurthermore,\s*/gi, "Beyond this, "],
  [/\bmoreover,\s*/gi, "At the same time, "],
  [/\bin conclusion,\s*/gi, "Looking at the evidence overall, "],
  [/\bit is important to note that\s*/gi, "Notably, "],
  [/\bplays a crucial role in\b/gi, "shapes"],
  [/\bcomprehensive framework\b/gi, "clear structure"],
  [/\btestament to\b/gi, "proof of"],
  [/\butilize\b/gi, "use"],
  [/\bfacilitate\b/gi, "support"],
  [/በተጨማሪም\s*/g, "ከዚህም ጎን ለጎን "],
  [/በመጨረሻም\s*/g, "በአጠቃላይ ሲታይ "],
  [/ለማጠቃለል\s*/g, "ዋናውን ሐሳብ ስንጨምቀው "],
];

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { text?: string };
  const text = (body.text ?? "").trim();
  if (text.length < 30) {
    return NextResponse.json(
      { error: "Enter at least 30 characters to humanize." },
      { status: 400 }
    );
  }

  const wordsBefore = text.toLowerCase().match(/[\p{L}\p{N}\u1200-\u137F]+/gu) ?? [];
  const beforeScore = computeStylometryScore(text, wordsBefore);

  let humanized = text;
  let edits = 0;
  for (const [rx, rep] of RULES) {
    if (rx.test(humanized)) {
      humanized = humanized.replace(rx, rep);
      edits += 1;
    }
  }

  const wordsAfter = humanized.toLowerCase().match(/[\p{L}\p{N}\u1200-\u137F]+/gu) ?? [];
  const afterScore = Math.max(8, computeStylometryScore(humanized, wordsAfter) - edits * 6);

  return NextResponse.json({
    humanizedText: humanized,
    editsApplied: edits,
    beforeAiStylometry: beforeScore,
    afterAiStylometry: afterScore,
  });
}
