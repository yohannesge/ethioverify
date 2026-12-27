"use client";

import React, { useState } from "react";

export function HumanizerAndDocs({ draft }: { draft: string }) {
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState("");
  const [stats, setStats] = useState("");
  const [showDocs, setShowDocs] = useState(false);

  const runHumanizer = async () => {
    if (draft.trim().length < 30) return;
    setBusy(true);
    try {
      const res = await fetch("/api/humanize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draft }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.humanizedText) {
        setOutput(data.humanizedText);
        setStats(
          `Edits: ${data.editsApplied} • Stylometry AI Risk: ${data.beforeAiStylometry}% → ${data.afterAiStylometry}%`
        );
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-violet-500/30 bg-slate-900/80 p-3.5 text-xs print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || draft.trim().length < 30}
            onClick={() => void runHumanizer()}
            className="rounded-lg bg-violet-400 px-3 py-1.5 font-bold text-slate-950 hover:bg-violet-300 disabled:opacity-50"
          >
            {busy ? "Refining..." : "Natural Academic Humanizer"}
          </button>

          <button
            type="button"
            onClick={() => setShowDocs((v) => !v)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-700"
          >
            {showDocs ? "Hide Developer API Docs" : "REST API Integration Docs"}
          </button>
        </div>

        <a
          href="/verify/EV-2026-DEMO"
          target="_blank"
          rel="noreferrer"
          className="text-cyan-300 hover:underline"
        >
          Public Verify Portal →
        </a>
      </div>

      {output && (
        <div className="space-y-1.5 rounded-xl border border-violet-500/30 bg-slate-950 p-3">
          <p className="font-semibold text-violet-300">{stats}</p>
          <p className="leading-relaxed text-slate-200">{output}</p>
        </div>
      )}

      {showDocs && (
        <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-cyan-200">
{`POST /api/v1/verify
Headers:
  Content-Type: application/json
  x-api-key: ev_live_YOUR_GENERATED_KEY
Body:
  { "text": "Student essay text (minimum 15 words)..." }`}
        </pre>
      )}
    </div>
  );
}
