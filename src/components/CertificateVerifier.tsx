"use client";

import React, { useState } from "react";

interface VerifiedRecord {
  audit_id: string;
  doc_hash: string;
  ai_score: number;
  plagiarism_score: number;
  originality_score: number;
  word_count: number;
  created_at: string;
}

export function CertificateVerifier({ draft }: { draft: string }) {
  const [certId, setCertId] = useState("");
  const [record, setRecord] = useState<VerifiedRecord | null>(null);
  const [coachTips, setCoachTips] = useState<string[]>([]);
  const [improved, setImproved] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const verifyCert = async () => {
    if (!certId.trim()) return;
    setBusy(true);
    setMsg("");
    setRecord(null);
    try {
      const res = await fetch(
        `/api/audit?id=${encodeURIComponent(certId.trim())}`
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.record) {
        setMsg(data.error || "Certificate ID not found.");
        return;
      }
      setRecord(data.record);
    } finally {
      setBusy(false);
    }
  };

  const runCoach = async () => {
    if (draft.trim().length < 30) {
      setMsg("Enter at least 30 characters in the draft to run Writing Coach.");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draft }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(data.error || "Coach unavailable.");
        return;
      }
      setCoachTips(Array.isArray(data.tips) ? data.tips : []);
      setImproved(data.improvedText || "");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-slate-900/80 p-3.5 text-xs print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          disabled={busy || draft.trim().length < 30}
          onClick={() => void runCoach()}
          className="rounded-lg bg-emerald-400 px-3 py-1.5 font-bold text-slate-950 hover:bg-emerald-300 disabled:opacity-50"
        >
          AI Tone &amp; Revision Coach
        </button>

        <div className="flex flex-1 items-center justify-end gap-2 min-w-[240px]">
          <input
            type="text"
            value={certId}
            onChange={(e) => setCertId(e.target.value)}
            placeholder="Verify Certificate ID (e.g., EV-2026-A1B2C3)"
            className="w-full max-w-[240px] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100"
          />
          <button
            type="button"
            disabled={busy || !certId.trim()}
            onClick={() => void verifyCert()}
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
          >
            Verify ID
          </button>
        </div>
      </div>

      {msg && <p className="text-rose-300">{msg}</p>}

      {record && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-emerald-100">
          <p className="font-bold text-emerald-300">
            ✓ Verified Official Audit Record: {record.audit_id}
          </p>
          <p className="mt-1">
            AI: <strong>{record.ai_score}%</strong> • Plagiarism:{" "}
            <strong>{record.plagiarism_score}%</strong> • Originality:{" "}
            <strong>{record.originality_score}%</strong> • Words:{" "}
            <strong>{record.word_count}</strong> • SHA-256:{" "}
            <code className="text-cyan-300">{record.doc_hash}</code>
          </p>
        </div>
      )}

      {coachTips.length > 0 && (
        <div className="space-y-2 rounded-xl border border-slate-700 bg-slate-950 p-3">
          <p className="font-semibold text-emerald-300">
            Revision Recommendations ({coachTips.length})
          </p>
          <ul className="list-disc space-y-1 pl-4 text-slate-300">
            {coachTips.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
          {improved && (
            <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-slate-200">
              <p className="mb-1 text-[11px] font-semibold text-cyan-300">
                Suggested Natural Revision:
              </p>
              <p>{improved}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
