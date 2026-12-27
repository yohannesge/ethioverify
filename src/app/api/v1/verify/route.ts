import crypto from "crypto";
import { NextResponse } from "next/server";
import { Pool } from "pg";
import {
  computePerplexityProxy,
  computeStylometryScore,
} from "@/app/api/ensemble/route";

const DATABASE_URL = process.env.DATABASE_URL?.trim() || "";
const globalForV1 = globalThis as unknown as { ethioverifyV1Pool?: Pool };

function getPool(): Pool | null {
  if (!DATABASE_URL) return null;
  if (!globalForV1.ethioverifyV1Pool) {
    globalForV1.ethioverifyV1Pool = new Pool({
      connectionString: DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
  }
  return globalForV1.ethioverifyV1Pool;
}

export async function POST(request: Request) {
  const apiKey = (request.headers.get("x-api-key") ?? "").trim();
  if (!apiKey.startsWith("ev_live_")) {
    return NextResponse.json(
      { error: "Missing or invalid x-api-key header." },
      { status: 401 }
    );
  }

  const pool = getPool();
  if (!pool) {
    return NextResponse.json(
      { error: "Database unavailable." },
      { status: 500 }
    );
  }

  const keyHash = crypto.createHash("sha256").update(apiKey).digest("hex");
  const keyCheck = await pool.query(
    `SELECT id, label FROM ethioverify_api_keys WHERE key_hash = $1 LIMIT 1`,
    [keyHash]
  );

  if (keyCheck.rowCount === 0) {
    return NextResponse.json({ error: "API key not recognized." }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as { text?: string };
  const text = (body.text ?? "").trim();
  const words = text.toLowerCase().match(/[\p{L}\p{N}\u1200-\u137F]+/gu) ?? [];

  if (words.length < 15) {
    return NextResponse.json(
      { error: "Provide at least 15 words in JSON body { text }." },
      { status: 400 }
    );
  }

  const perplexity = computePerplexityProxy(words);
  const stylometry = computeStylometryScore(text, words);
  const aiProbability = Math.round(perplexity * 0.55 + stylometry * 0.45);

  return NextResponse.json({
    ok: true,
    client: keyCheck.rows[0].label,
    wordCount: words.length,
    aiProbability,
    verdict:
      aiProbability >= 68
        ? "High Synthetic Pattern"
        : aiProbability >= 42
        ? "Mixed / Review Recommended"
        : "Likely Human-Drafted",
    engines: { perplexity, stylometry },
  });
}
