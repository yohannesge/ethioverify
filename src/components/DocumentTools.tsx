"use client";

import React, { useState } from "react";

interface CorpusMatch {
  id: string;
  studentName: string;
  studentId: string;
  savedAt: string;
  similarity: number;
  wordScore: number;
  phraseScore: number;
}

export function DocumentTools({
  draft,
  onLoadText,
}: {
  draft: string;
  onLoadText: (text: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [matches, setMatches] = useState<CorpusMatch[]>([]);
  const [comparedCount, setComparedCount] = useState<number | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError("");
    setNotice("");
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/extract", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as {
        text?: string;
        fileName?: string;
        characters?: number;
        error?: string;
      };
      if (!res.ok || !data.text) {
        setError(data.error || "Could not extract text from file.");
        return;
      }
      onLoadText(data.text);
      setNotice(
        `Loaded ${data.fileName || file.name} (${data.characters ?? data.text.length} chars).`
      );
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleCompare = async () => {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch("/api/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draft }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        comparedCount?: number;
        highestSimilarity?: number;
        matches?: CorpusMatch[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Comparison failed.");
        return;
      }
      setComparedCount(data.comparedCount ?? 0);
      setMatches(Array.isArray(data.matches) ? data.matches : []);
      setNotice(
        `Compared against ${data.comparedCount ?? 0} saved submissions (top match: ${data.highestSimilarity ?? 0}%).`
      );
    } catch {
      setError("Network error while comparing.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs print:hidden">
      <div className="flex flex-wrap items-center gap-2">
        <label className="cursor-pointer rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 font-semibold text-cyan-200 hover:bg-cyan-500/25">
          Upload .PDF / .DOCX / .TXT
          <input
            type="file"
            accept=".pdf,.docx,.txt,.md"
            disabled={busy}
            onChange={(e) => void handleFileUpload(e)}
            className="hidden"
          />
        </label>

        <button
          type="button"
          disabled={busy || !draft.trim()}
          onClick={() => void handleCompare()}
          className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
        >
          {busy ? "Working..." : "Compare Corpus"}
        </button>
      </div>

      {notice && <p className="text-emerald-300">{notice}</p>}
      {error && <p className="text-rose-300">{error}</p>}

      {comparedCount !== null && matches.length > 0 && (
        <div className="space-y-1.5 pt-1">
          {matches.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5"
            >
              <span className="text-slate-200">
                {m.studentName} ({m.studentId})
              </span>
              <span className="font-semibold text-amber-300">
                {m.similarity}% match (words {m.wordScore}% / phrases{" "}
                {m.phraseScore}%)
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
