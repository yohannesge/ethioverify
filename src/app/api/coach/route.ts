import { NextResponse } from "next/server";

const REPLACEMENTS: Array<[RegExp, string, string]> = [
  [/\bfurthermore,\s*/gi, "In addition to this, ", "Replace repetitive AI transition 'Furthermore'"],
  [/\bmoreover,\s*/gi, "Building on this point, ", "Vary transition away from 'Moreover'"],
  [/\bin conclusion,\s*/gi, "Taken together, ", "Use specific synthesis instead of 'In conclusion'"],
  [/\bit is important to note that\s*/gi, "", "Cut filler throat-clearing phrase"],
  [/\bplays a crucial role in\b/gi, "directly shapes", "Replace generic AI phrase with active verb"],
  [/\btestament to\b/gi, "clear evidence of", "Replace overused LLM idiom"],
  [/በተጨማሪም\s*/g, "ከዚህም ባሻገር ", "የተለመደውን የAI መሸጋገሪያ ቃል በተፈጥሯዊ አማርኛ መቀየር"],
  [/ለማጠቃለል\s*/g, "ከላይ የተገለጹትን ስንመለከት ", "መደምደሚያውን በራስ አገላለጽ ማቅረብ"],
];

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { text?: string };
  const original = (body.text ?? "").trim();
  if (original.length < 30) {
    return NextResponse.json(
      { error: "Enter at least 30 characters to run the Writing Coach." },
      { status: 400 }
    );
  }

  let improved = original;
  const tips: string[] = [];

  for (const [pattern, replacement, tip] of REPLACEMENTS) {
    if (pattern.test(improved)) {
      improved = improved.replace(pattern, replacement);
      tips.push(tip);
    }
  }

  if (tips.length === 0) {
    tips.push(
      "Vary sentence lengths (mix short 8-word points with detailed 20-word explanations) and include concrete local examples or citations."
    );
  }

  return NextResponse.json({
    improvedText: improved.trim(),
    tips,
    changesApplied: tips.length,
  });
}
