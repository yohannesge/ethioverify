"use client";

import React, { useState } from "react";

interface ForensicSentence {
  index: number;
  text: string;
  wordCount: number;
  score: number;
  level: "Low" | "Medium" | "High";
  reason: string;
}

interface ForensicResponse {
  sentenceCount: number;
  averageScore: number;
  burstiness: number;
  highCount: number;
  mediumCount: number;
  note: string;
  sentences: ForensicSentence[];
}

export function ForensicHighlighter({ draft }: { draft: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ForensicResponse | null>(null);

  const runForensics = async () => {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/forensics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draft }),
      });
      const data = (await res.json().catch(() => ({}))) as ForensicResponse & {
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Could not run sentence forensics.");
        return;
      }
      setResult(data);
    } catch {
      setError("Network error while analyzing sentences.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <button
          type="button"
          disabled={busy || draft.trim().length < 20}
          onClick={() => void runForensics()}
          className="rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/15 px-3 py-1.5 font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25 disabled:opacity-50"
        >
          {busy ? "Scanning sentences..." : "Run Sentence Forensics"}
        </button>

        {result && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
            <span>Avg: {result.averageScore}%</span>
            <span>Burstiness: {result.burstiness}%</span>
            <span className="text-rose-300">High: {result.highCount}</span>
            <span className="text-amber-300">Med: {result.mediumCount}</span>
          </div>
        )}
      </div>

      {error && <p className="text-rose-300 print:hidden">{error}</p>}

      {result && (
        <div className="space-y-2 pt-1">
          <p className="text-[11px] text-slate-400">{result.note}</p>
          <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
            {result.sentences.map((s) => {
              const tone =
                s.level === "High"
                  ? "border-rose-500/40 bg-rose-500/15 text-rose-100"
                  : s.level === "Medium"
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-100"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-100";
              return (
                <div
                  key={s.index}
                  className={`rounded-lg border px-2.5 py-2 leading-relaxed ${tone}`}
                >
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
                    <span>
                      #{s.index} • {s.level} ({s.score}%)
                    </span>
                    <span className="font-normal opacity-80">{s.reason}</span>
                  </div>
                  <p>{s.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
