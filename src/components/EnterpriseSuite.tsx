"use client";

import React, { useState } from "react";

interface PlagiarismReport {
  id: string;
  studentName: string;
  studentId: string;
  similarity: number;
  matchedSpanCount: number;
  matchedPhrases: string[];
}

export function EnterpriseSuite({ draft }: { draft: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [score, setScore] = useState<number | null>(null);
  const [reports, setReports] = useState<PlagiarismReport[]>([]);

  const [apiOpen, setApiOpen] = useState(false);
  const [keyLabel, setKeyLabel] = useState("");
  const [createdKey, setCreatedKey] = useState("");

  const runPlagiarism = async () => {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/plagiarism", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draft }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        overallPlagiarismScore?: number;
        reports?: PlagiarismReport[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Plagiarism scan failed.");
        return;
      }
      setScore(data.overallPlagiarismScore ?? 0);
      setReports(Array.isArray(data.reports) ? data.reports : []);
    } catch {
      setError("Network error while scanning spans.");
    } finally {
      setBusy(false);
    }
  };

  const generateApiKey = async () => {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: keyLabel || "LMS Integration" }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        apiKey?: string;
        error?: string;
      };
      if (!res.ok || !data.apiKey) {
        setError(data.error || "Could not generate API key.");
        return;
      }
      setCreatedKey(data.apiKey);
      setKeyLabel("");
    } catch {
      setError("Network error while creating API key.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-rose-500/30 bg-slate-900/70 p-3 text-xs print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || draft.trim().length < 30}
            onClick={() => void runPlagiarism()}
            className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
          >
            {busy ? "Scanning Spans..." : "Deep Plagiarism Span Scan"}
          </button>

          <button
            type="button"
            onClick={() => setApiOpen((v) => !v)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-700"
          >
            Developer / LMS API Keys
          </button>
        </div>

        {score !== null && (
          <span className="font-semibold text-rose-300">
            Exact 4-Word Overlap: {score}%
          </span>
        )}
      </div>

      {error && <p className="text-rose-300">{error}</p>}

      {reports.length > 0 && (
        <div className="space-y-2 pt-1">
          {reports.map((r) => (
            <div
              key={r.id}
              className="space-y-1 rounded-lg border border-rose-500/30 bg-slate-950 p-2.5"
            >
              <div className="flex justify-between font-semibold text-slate-200">
                <span>
                  {r.studentName} ({r.studentId})
                </span>
                <span className="text-rose-300">
                  {r.similarity}% ({r.matchedSpanCount} spans)
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {r.matchedPhrases.map((phrase, idx) => (
                  <span
                    key={`${r.id}-${idx}`}
                    className="rounded bg-rose-500/20 px-2 py-0.5 text-[11px] text-rose-200"
                  >
                    &ldquo;{phrase}&rdquo;
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {apiOpen && (
        <div className="space-y-2 rounded-lg border border-slate-700 bg-slate-950 p-2.5">
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={keyLabel}
              onChange={(e) => setKeyLabel(e.target.value)}
              placeholder="Key name (e.g., Moodle LMS Plugin)"
              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void generateApiKey()}
              className="rounded-lg bg-cyan-400 px-3 py-1.5 font-semibold text-slate-950 hover:bg-cyan-300"
            >
              Generate API Key
            </button>
          </div>
          {createdKey && (
            <p className="break-all rounded border border-emerald-500/40 bg-emerald-500/10 p-2 font-mono text-[11px] text-emerald-200">
              Save now (shown once): {createdKey}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
