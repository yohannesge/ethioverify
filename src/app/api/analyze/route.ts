import { NextResponse } from "next/server";
import { analyzeText } from "@/lib/detector";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { text?: string };
  const text = (body.text ?? "").trim();
  const baseline = analyzeText(text);

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim() || "gpt-4o-mini";

  if (!apiKey || text.length < 30) {
    return NextResponse.json({
      engine: "heuristic",
      report: baseline,
    });
  }

  try {
    const res = await fetch("https://openai.com", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'Return JSON {"aiScore": 0-100 integer, "reason": "short sentence"} estimating likelihood of templated/AI-generated prose. Treat as estimate only.',
          },
          { role: "user", content: text.slice(0, 4000) },
        ],
      }),
    });

    if (!res.ok) {
      return NextResponse.json({ engine: "heuristic", report: baseline });
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const parsed = JSON.parse(
      payload.choices?.[0]?.message?.content || "{}"
    ) as { aiScore?: number; reason?: string };

    const blendedScore =
      typeof parsed.aiScore === "number"
        ? Math.max(0, Math.min(100, Math.round(parsed.aiScore)))
        : baseline.overallAiScore;

    return NextResponse.json({
      engine: `llm:${model}`,
      reason: parsed.reason || "",
      report: { ...baseline, overallAiScore: blendedScore },
    });
  } catch {
    return NextResponse.json({ engine: "heuristic", report: baseline });
  }
}
