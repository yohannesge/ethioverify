"use client";

import React, { useState } from "react";

interface BatchRow {
  fileName: string;
  words: number;
  aiScore: number;
  verdict: string;
  error?: string;
}

export function BatchScannerLab() {
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<BatchRow[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  const handleBatchFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const selected = Array.from(fileList).slice(0, 8);
    setBusy(true);
    setRows([]);

    const results: BatchRow[] = [];
    for (const file of selected) {
      try {
        const fd = new FormData();
        fd.append("file", file);
        const extRes = await fetch("/api/extract", { method: "POST", body: fd });
        const extJson = await extRes.json().catch(() => ({}));
        if (!extRes.ok || !extJson.text) {
          results.push({
            fileName: file.name,
            words: 0,
            aiScore: 0,
            verdict: "Error",
            error: extJson.error || "Could not read file",
          });
          continue;
        }

        const ensRes = await fetch("/api/ensemble", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: extJson.text }),
        });
        const ensJson = await ensRes.json().catch(() => ({}));
        results.push({
          fileName: file.name,
          words: ensJson.wordCount ?? extJson.wordCount ?? 0,
          aiScore: ensJson.ensembleAiScore ?? 0,
          verdict: ensJson.verdict ?? "Scanned",
        });
      } catch {
        results.push({
          fileName: file.name,
          words: 0,
          aiScore: 0,
          verdict: "Network Error",
        });
      }
    }

    results.sort((a, b) => b.aiScore - a.aiScore);
    setRows(results);
    setBusy(false);
    e.target.value = "";
  };

  return (
    <div className="space-y-3 rounded-2xl border border-amber-500/30 bg-slate-900/80 p-3.5 text-xs print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-slate-950 hover:bg-amber-300">
            {busy ? "Scanning Class Batch..." : "Batch Scan Multiple Files (Up to 8)"}
            <input
              type="file"
              multiple
              accept=".pdf,.docx,.txt"
              disabled={busy}
              onChange={(e) => void handleBatchFiles(e)}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => setShowCompare((v) => !v)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-700"
          >
            {showCompare ? "Hide Benchmark Table" : "Why EthioVerify vs Turnitin & GPTZero"}
          </button>
        </div>
        <span className="text-[11px] text-slate-400">
          Public REST Endpoint: <code>POST /api/v1/verify</code>
        </span>
      </div>

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
          <table className="w-full text-left">
            <thead className="border-b border-slate-800 text-[11px] text-slate-400">
              <tr>
                <th className="px-3 py-2">Student File</th>
                <th className="px-3 py-2">Words</th>
                <th className="px-3 py-2">AI Score</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((r, idx) => (
                <tr key={`${r.fileName}-${idx}`}>
                  <td className="px-3 py-2 font-medium text-slate-200">{r.fileName}</td>
                  <td className="px-3 py-2 text-slate-400">{r.words}</td>
                  <td className="px-3 py-2 font-bold text-amber-300">{r.aiScore}%</td>
                  <td className="px-3 py-2 text-slate-300">{r.error || r.verdict}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCompare && (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-2.5">
          <table className="w-full text-left text-[11px]">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-1.5 pr-2">Capability</th>
                <th className="py-1.5 px-2 text-cyan-300">EthioVerify Suite</th>
                <th className="py-1.5 px-2">Turnitin</th>
                <th className="py-1.5 pl-2">GPTZero</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              <tr>
                <td className="py-1.5 pr-2">Amharic &amp; Afaan Oromoo Support</td>
                <td className="py-1.5 px-2 font-bold text-emerald-300">Native + Calibrated</td>
                <td className="py-1.5 px-2 text-slate-500">Limited / None</td>
                <td className="py-1.5 pl-2 text-slate-500">Limited</td>
              </tr>
              <tr>
                <td className="py-1.5 pr-2">Live Keystroke &amp; Paste Telemetry</td>
                <td className="py-1.5 px-2 font-bold text-emerald-300">Built-in</td>
                <td className="py-1.5 px-2 text-slate-500">No</td>
                <td className="py-1.5 pl-2 text-emerald-300">Chrome Ext</td>
              </tr>
              <tr>
                <td className="py-1.5 pr-2">SHA-256 Public Audit Certificate</td>
                <td className="py-1.5 px-2 font-bold text-emerald-300">Included</td>
                <td className="py-1.5 px-2 text-slate-500">Institutional Only</td>
                <td className="py-1.5 pl-2 text-slate-500">No</td>
              </tr>
              <tr>
                <td className="py-1.5 pr-2">LMS REST API + Batch Scan</td>
                <td className="py-1.5 px-2 font-bold text-emerald-300">Included</td>
                <td className="py-1.5 px-2 text-emerald-300">Enterprise</td>
                <td className="py-1.5 pl-2 text-emerald-300">Paid Tier</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
