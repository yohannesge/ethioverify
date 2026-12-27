import { NextResponse } from "next/server";
import { Pool } from "pg";

const DATABASE_URL = process.env.DATABASE_URL?.trim() || "";
const globalForStats = globalThis as unknown as { ethioverifyStatsPool?: Pool };

function getPool(): Pool | null {
  if (!DATABASE_URL) return null;
  if (!globalForStats.ethioverifyStatsPool) {
    globalForStats.ethioverifyStatsPool = new Pool({
      connectionString: DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
  }
  return globalForStats.ethioverifyStatsPool;
}

export async function GET() {
  const pool = getPool();
  if (!pool) {
    return NextResponse.json({
      totalAudits: 0,
      avgAiScore: 0,
      avgOriginality: 100,
      totalWordsAudited: 0,
      activeApiKeys: 0,
    });
  }

  try {
    const certRes = await pool.query(`
      SELECT
        COUNT(*)::int AS total_audits,
        COALESCE(ROUND(AVG(ai_score)), 0)::int AS avg_ai,
        COALESCE(ROUND(AVG(originality_score)), 100)::int AS avg_orig,
        COALESCE(SUM(word_count), 0)::int AS total_words
      FROM ethioverify_audit_certs
    `);

    const keyRes = await pool
      .query(`SELECT COUNT(*)::int AS total_keys FROM ethioverify_api_keys`)
      .catch(() => ({ rows: [{ total_keys: 0 }] }));

    const row = certRes.rows[0] ?? {};
    return NextResponse.json({
      totalAudits: Number(row.total_audits ?? 0),
      avgAiScore: Number(row.avg_ai ?? 0),
      avgOriginality: Number(row.avg_orig ?? 100),
      totalWordsAudited: Number(row.total_words ?? 0),
      activeApiKeys: Number(keyRes.rows[0]?.total_keys ?? 0),
    });
  } catch {
    return NextResponse.json({
      totalAudits: 0,
      avgAiScore: 0,
      avgOriginality: 100,
      totalWordsAudited: 0,
      activeApiKeys: 0,
    });
  }
}
