import { NextResponse } from "next/server";

interface OpenAlexWork {
  id?: string;
  title?: string;
  publication_year?: number;
  doi?: string;
  abstract_inverted_index?: Record<string, number[]>;
}

function rebuildAbstract(index?: Record<string, number[]>): string {
  if (!index) return "";
  const words: string[] = [];
  for (const [word, positions] of Object.entries(index)) {
    for (const pos of positions) {
      words[pos] = word;
    }
  }
  return words.filter(Boolean).join(" ");
}

function tokenize(text: string): string[] {
  const m = text.toLowerCase().match(/[\p{L}\p{N}\u1200-\u137F]+/gu);
  return m ? m.filter((w) => w.length >= 3) : [];
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { text?: string };
  const draft = (body.text ?? "").trim();
  const tokens = tokenize(draft);

  if (tokens.length < 5) {
    return NextResponse.json(
      { error: "Enter at least 5 words to search published literature." },
      { status: 400 }
    );
  }

  const query = Array.from(new Set(tokens)).slice(0, 12).join(" ");
  const endpoint = new URL("/works", "https://api.openalex.org");
  endpoint.searchParams.set("search", query);
  endpoint.searchParams.set("per-page", "5");

  try {
    const res = await fetch(endpoint.toString(), {
      headers: {
        "User-Agent": "EthioVerify/1.0 (https://onrender.com)",
      },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: "Literature search service returned an error." },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as { results?: OpenAlexWork[] };
    const draftSet = new Set(tokens);

    const sources = (payload.results ?? []).map((work) => {
      const title = work.title || "Untitled work";
      const abstract = rebuildAbstract(work.abstract_inverted_index);
      const sourceWords = new Set(tokenize(`${title} ${abstract}`));
      let shared = 0;
      for (const w of sourceWords) {
        if (draftSet.has(w)) shared += 1;
      }
      const overlap =
        sourceWords.size > 0
          ? Math.min(
              100,
              Math.round(
                (shared / Math.min(draftSet.size, sourceWords.size)) * 100
              )
            )
          : 0;
      return {
        title,
        year: work.publication_year ?? null,
        url: work.doi || work.id || "",
        overlap,
      };
    });

    sources.sort((a, b) => b.overlap - a.overlap);

    return NextResponse.json({ query, sources });
  } catch {
    return NextResponse.json(
      { error: "Could not reach OpenAlex literature database." },
      { status: 502 }
    );
  }
}
