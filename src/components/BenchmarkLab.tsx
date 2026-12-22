"use client";

import React, { useState } from "react";

interface BenchmarkReport {
  threshold: number;
  totalSamples: number;
  accuracy: number;
  falsePositiveRate: number;
  falseNegativeRate: number;
  byLanguage: Record<
    string,
    { total: number; correct: number; falsePositives: number }
  >;
}

export function BenchmarkLab() {
  const [open, setOpen] = useState(false);
  const [threshold, setThreshold] = useState(60);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<BenchmarkReport | null>(null);

  const runBenchmark = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/benchmark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threshold }),
      });
      if (res.ok) {
        const json = (await res.json()) as BenchmarkReport;
        setReport(json);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 rounded-xl border border-teal-500/30 bg-slate-900/70 p-3 text-xs print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg border border-teal-500/40 bg-teal-500/15 px-3 py-1.5 font-semibold text-teal-200 hover:bg-teal-500/25"
        >
          {open
            ? "Hide Accuracy & Calibration Lab"
            : "Accuracy & Calibration Lab (AM / OM / EN)"}
        </button>

        {open && (
          <div className="flex items-center gap-2">
            <label className="text-slate-300">
              Threshold: {threshold}%
              <input
                type="range"
                min={35}
                max={85}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="ml-2 align-middle"
              />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runBenchmark()}
              className="rounded-lg bg-teal-400 px-3 py-1.5 font-semibold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
            >
              {busy ? "Testing..." : "Run Calibration"}
            </button>
          </div>
        )}
      </div>

      {open && report && (
        <div className="space-y-2 pt-1">
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <p className="text-[11px] text-slate-400">Overall Accuracy</p>
              <p className="text-sm font-bold text-emerald-300">
                {report.accuracy}% ({report.totalSamples} samples)
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <p className="text-[11px] text-slate-400">False Positive Rate</p>
              <p className="text-sm font-bold text-amber-300">
                {report.falsePositiveRate}%
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <p className="text-[11px] text-slate-400">False Negative Rate</p>
              <p className="text-sm font-bold text-rose-300">
                {report.falseNegativeRate}%
              </p>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            {Object.entries(report.byLanguage).map(([lang, stats]) => (
              <div
                key={lang}
                className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-slate-300"
              >
                <span className="font-semibold text-white">{lang}:</span>{" "}
                {stats.correct}/{stats.total} correct (FP: {stats.falsePositives})
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
