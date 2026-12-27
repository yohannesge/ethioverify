import Link from "next/link";
import { Pool } from "pg";

const DATABASE_URL = process.env.DATABASE_URL?.trim() || "";

async function getCertificate(id: string) {
  if (!DATABASE_URL) return null;
  const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  try {
    const res = await pool.query(
      `SELECT audit_id, doc_hash, ai_score, plagiarism_score, originality_score, word_count, created_at
       FROM ethioverify_audit_certs WHERE audit_id = $1 LIMIT 1`,
      [id.toUpperCase()]
    );
    return res.rows[0] ?? null;
  } catch {
    return null;
  } finally {
    await pool.end().catch(() => {});
  }
}

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cleanId = decodeURIComponent(id).trim().toUpperCase();
  const record = await getCertificate(cleanId);

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-12 text-slate-100">
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <span className="rounded-full bg-cyan-500/20 px-3 py-1 text-xs font-bold uppercase text-cyan-300">
          EthioVerify Cryptographic Audit Registry
        </span>
        <h1 className="mt-3 text-xl font-extrabold text-white">
          Certificate Verification: {cleanId}
        </h1>

        {record ? (
          <div className="mt-5 space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-4 text-sm">
            <p className="font-bold text-emerald-300">
              ✓ Authentic &amp; Tamper-Evident Audit Record
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1 text-xs text-slate-200">
              <div>
                AI Probability: <strong>{record.ai_score}%</strong>
              </div>
              <div>
                Plagiarism Spans: <strong>{record.plagiarism_score}%</strong>
              </div>
              <div>
                Originality Index: <strong>{record.originality_score}%</strong>
              </div>
              <div>
                Word Count: <strong>{record.word_count}</strong>
              </div>
            </div>
            <p className="pt-2 font-mono text-xs text-cyan-300">
              SHA-256 Fingerprint: {record.doc_hash}
            </p>
            <p className="text-[11px] text-slate-400">
              Issued: {new Date(record.created_at).toUTCString()}
            </p>
          </div>
        ) : (
          <div className="mt-5 rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
            No official audit record was found for ID <strong>{cleanId}</strong>.
          </div>
        )}

        <div className="mt-6">
          <Link
            href="/"
            className="inline-block rounded-xl bg-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-300"
          >
            Back to EthioVerify Suite
          </Link>
        </div>
      </div>
    </main>
  );
}
