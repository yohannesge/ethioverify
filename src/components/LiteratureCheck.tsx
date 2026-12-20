"use client";

import React, { useState } from "react";

interface LiteratureSource {
  title: string;
  year: number | null;
  url: string;
  overlap: number;
}

export function LiteratureCheck({ draft }: { draft: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sources, setSources] = useState<LiteratureSource[] | null>(null);

  const runSearch = async () => {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/literature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draft }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        sources?: LiteratureSource[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Literature search failed.");
        return;
      }
      setSources(Array.isArray(data.sources) ? data.sources : []);
    } catch {
      setError("Network error while checking literature.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <button
          type="button"
          disabled={busy || draft.trim().length < 20}
          onClick={() => void runSearch()}
          className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-50"
        >
          {busy ? "Searching OpenAlex..." : "Check Published Papers"}
        </button>
      </div>

      {error && <p className="text-rose-300 print:hidden">{error}</p>}

      {sources && (
        <div className="space-y-1.5 pt-1">
          {sources.length === 0 ? (
            <p className="text-slate-400">No close published matches found.</p>
          ) : (
            sources.map((src, i) => (
              <div
                key={`${src.title}-${i}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5"
              >
                <div className="max-w-xl text-slate-200">
                  {src.url ? (
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sky-300 hover:underline"
                    >
                      {src.title}
                    </a>
                  ) : (
                    <span>{src.title}</span>
                  )}
                  {src.year ? (
                    <span className="ml-1.5 text-slate-400">({src.year})</span>
                  ) : null}
                </div>
                <span className="font-semibold text-amber-300">
                  {src.overlap}% keyword overlap
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
