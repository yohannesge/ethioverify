"use client";

import React, { useState } from "react";

interface EnsembleResult {
  ensembleAiScore: number;
  verdict: string;
  engines: {
    perplexityEngine: number;
    stylometryEngine: number;
    paraphraseCosine: number;
    paraphraseSource: string;
  };
  wordCount: number;
  disclaimer: string;
}

export function EnsembleLab({ draft }: { draft: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<EnsembleResult | null>(null);

  const runEnsemble = async () => {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/ensemble", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draft }),
      });
      const json = (await res.json().catch(() => ({}))) as EnsembleResult & {
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || "Ensemble scan failed.");
        return;
      }
      setData(json);
    } catch {
      setError("Network error while running multi-engine scan.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-indigo-500/30 bg-slate-900/80 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <button
          type="button"
          disabled={busy || draft.trim().length < 40}
          onClick={() => void runEnsemble()}
          className="rounded-lg bg-indigo-500 px-3 py-1.5 font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
        >
          {busy ? "Running 3 Engines..." : "Run Multi-Engine Deep Scan"}
        </button>
        {data && (
          <span className="font-semibold text-indigo-200">
            {data.verdict} ({data.ensembleAiScore}%)
          </span>
        )}
      </div>

      {error && <p className="text-rose-300 print:hidden">{error}</p>}

      {data && (
        <div className="space-y-2 pt-1">
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <p className="text-[11px] text-slate-400">Perplexity / Entropy</p>
              <p className="text-sm font-bold text-cyan-300">
                {data.engines.perplexityEngine}%
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <p className="text-[11px] text-slate-400">Stylometry Fingerprint</p>
              <p className="text-sm font-bold text-fuchsia-300">
                {data.engines.stylometryEngine}%
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <p className="text-[11px] text-slate-400">Paraphrase Cosine Vector</p>
              <p className="text-sm font-bold text-amber-300">
                {data.engines.paraphraseCosine}%
              </p>
              {data.engines.paraphraseSource && (
                <p className="truncate text-[10px] text-slate-400">
                  vs {data.engines.paraphraseSource}
                </p>
              )}
            </div>
          </div>
          <p className="text-[11px] text-slate-400">{data.disclaimer}</p>
        </div>
      )}
    </div>
  );
}
