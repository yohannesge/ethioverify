import crypto from "crypto";
import { NextResponse } from "next/server";
import { Pool } from "pg";

const DATABASE_URL = process.env.DATABASE_URL?.trim() || "";
const globalForAudit = globalThis as unknown as { ethioverifyAuditPool?: Pool };

function getPool(): Pool | null {
  if (!DATABASE_URL) return null;
  if (!globalForAudit.ethioverifyAuditPool) {
    globalForAudit.ethioverifyAuditPool = new Pool({
      connectionString: DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
  }
  return globalForAudit.ethioverifyAuditPool;
}

async function ensureTable(pool: Pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ethioverify_audit_certs (
      audit_id TEXT PRIMARY KEY,
      doc_hash TEXT NOT NULL,
      ai_score INTEGER NOT NULL,
      plagiarism_score INTEGER NOT NULL,
      originality_score INTEGER NOT NULL,
      word_count INTEGER NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = (searchParams.get("id") ?? "").trim().toUpperCase();
  if (!id) {
    return NextResponse.json({ error: "Enter a Certificate ID." }, { status: 400 });
  }
  const pool = getPool();
  if (!pool) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 500 });
  }
  await ensureTable(pool);
  const res = await pool.query(
    `SELECT audit_id, doc_hash, ai_score, plagiarism_score, originality_score, word_count, created_at
     FROM ethioverify_audit_certs WHERE audit_id = $1 LIMIT 1`,
    [id]
  );
  if (res.rowCount === 0) {
    return NextResponse.json(
      { error: "No official audit record found for that ID." },
      { status: 404 }
    );
  }
  return NextResponse.json({ verified: true, record: res.rows[0] });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    auditId?: string;
    text?: string;
    aiScore?: number;
    plagiarismScore?: number;
    originalityScore?: number;
  };
  const auditId = (body.auditId ?? "").trim().toUpperCase();
  const text = (body.text ?? "").trim();
  if (!auditId || text.length < 20) {
    return NextResponse.json({ error: "Invalid audit payload." }, { status: 400 });
  }

  const pool = getPool();
  if (!pool) return NextResponse.json({ ok: false });

  await ensureTable(pool);
  const docHash = crypto.createHash("sha256").update(text).digest("hex").slice(0, 16);
  const wordCount = text.split(/\s+/).filter(Boolean).length;

  await pool.query(
    `INSERT INTO ethioverify_audit_certs (audit_id, doc_hash, ai_score, plagiarism_score, originality_score, word_count)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (audit_id) DO NOTHING`,
    [
      auditId,
      docHash,
      Math.round(Number(body.aiScore ?? 0)),
      Math.round(Number(body.plagiarismScore ?? 0)),
      Math.round(Number(body.originalityScore ?? 0)),
      wordCount,
    ]
  );

  return NextResponse.json({ ok: true, auditId, docHash });
}
