import { NextResponse } from "next/server";

interface CrossrefItem {
  DOI?: string;
  URL?: string;
  title?: string[];
  abstract?: string;
  published?: { "date-parts"?: number[][] };
  created?: { "date-parts"?: number[][] };
}

function tokenize(text: string): string[] {
  const m = text.toLowerCase().match(/[\p{L}\p{N}\u1200-\u137F]+/gu);
  return m ? m.filter((w) => w.length >= 3) : [];
}

function stripXml(raw?: string): string {
  if (!raw) return "";
  return raw.replace(/<[^>]+>/g, " ");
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
  const endpoint = new URL("/works", "https://api.crossref.org");
  endpoint.searchParams.set("query.bibliographic", query);
  endpoint.searchParams.set("rows", "5");
  endpoint.searchParams.set("sort", "relevance");
  endpoint.searchParams.set(
    "select",
    "DOI,URL,title,abstract,published,created"
  );

  try {
    const res = await fetch(endpoint.toString(), {
      headers: {
        "User-Agent": "EthioVerify/1.0 (https://onrender.com)",
      },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `Literature search failed (HTTP ${res.status}).` },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as {
      message?: { items?: CrossrefItem[] };
    };
    const draftSet = new Set(tokens);

    const sources = (payload.message?.items ?? []).map((item) => {
      const title = item.title?.[0] || "Untitled work";
      const abstract = stripXml(item.abstract);
      const sourceWords = new Set(tokenize(`${title} ${abstract}`));
      let shared = 0;
      for (const w of sourceWords) {
        if (draftSet.has(w)) shared += 1;
      }
      const denom = Math.min(draftSet.size, sourceWords.size);
      const overlap =
        denom > 0 ? Math.min(100, Math.round((shared / denom) * 100)) : 0;
      const year =
        item.published?.["date-parts"]?.[0]?.[0] ??
        item.created?.["date-parts"]?.[0]?.[0] ??
        null;
      const url = item.DOI
        ? `https://doi.org/${item.DOI}`
        : item.URL || "";

      return { title, year, url, overlap };
    });

    sources.sort((a, b) => b.overlap - a.overlap);

    return NextResponse.json({ query, sources });
  } catch {
    return NextResponse.json(
      { error: "Could not reach Crossref literature database." },
      { status: 502 }
    );
  }
}
