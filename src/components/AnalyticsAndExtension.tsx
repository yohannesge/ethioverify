"use client";

import React, { useState } from "react";

interface TelemetryStats {
  totalAudits: number;
  avgAiScore: number;
  avgOriginality: number;
  totalWordsAudited: number;
  activeApiKeys: number;
}

export function AnalyticsAndExtension() {
  const [stats, setStats] = useState<TelemetryStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [showExt, setShowExt] = useState(false);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/analytics");
      if (res.ok) {
        const data = (await res.json()) as TelemetryStats;
        setStats(data);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-sky-500/30 bg-slate-900/80 p-3.5 text-xs print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAnalytics()}
            className="rounded-lg bg-sky-400 px-3 py-1.5 font-bold text-slate-950 hover:bg-sky-300 disabled:opacity-50"
          >
            {loading ? "Loading Metrics..." : "Institutional Integrity Analytics"}
          </button>

          <button
            type="button"
            onClick={() => setShowExt((v) => !v)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-700"
          >
            {showExt ? "Hide Browser Quick-Scan" : "Chrome / Edge Quick-Scan Bridge"}
          </button>
        </div>

        <span className="text-[11px] text-slate-400">
          24 Production Endpoints Active
        </span>
      </div>

      {stats && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
            <p className="text-[11px] text-slate-400">Issued Certificates</p>
            <p className="mt-0.5 text-base font-extrabold text-white">
              {stats.totalAudits}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
            <p className="text-[11px] text-slate-400">Avg AI Risk</p>
            <p className="mt-0.5 text-base font-extrabold text-fuchsia-300">
              {stats.avgAiScore}%
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
            <p className="text-[11px] text-slate-400">Avg Originality</p>
            <p className="mt-0.5 text-base font-extrabold text-emerald-300">
              {stats.avgOriginality}%
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
            <p className="text-[11px] text-slate-400">Words Audited</p>
            <p className="mt-0.5 text-base font-extrabold text-cyan-300">
              {stats.totalWordsAudited.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
            <p className="text-[11px] text-slate-400">LMS API Keys</p>
            <p className="mt-0.5 text-base font-extrabold text-amber-300">
              {stats.activeApiKeys}
            </p>
          </div>
        </div>
      )}

      {showExt && (
        <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950 p-3 text-slate-300">
          <p className="font-semibold text-sky-300">
            One-Click Browser Highlight Scanner (Like GPTZero Origin)
          </p>
          <p>
            Highlight any text on Google Docs, Moodle, or any webpage and copy it, then open{" "}
            <strong className="text-white">EthioVerify Suite</strong> to run instant 4-engine audit + SHA-256 verification.
          </p>
        </div>
      )}
    </div>
  );
}
