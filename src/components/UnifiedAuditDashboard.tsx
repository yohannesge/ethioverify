"use client";

import React, { useState } from "react";

interface ForensicSentence {
  index: number;
  text: string;
  score: number;
  level: "Low" | "Medium" | "High";
  reason: string;
}

interface PlagiarismReport {
  studentName: string;
  studentId: string;
  similarity: number;
}

interface LiteratureSource {
  title: string;
  overlap: number;
}

interface AuditState {
  auditId: string;
  timestamp: string;
  aiScore: number;
  verdict: string;
  perplexity: number;
  stylometry: number;
  paraphraseCosine: number;
  burstiness: number;
  plagiarismScore: number;
  originalityScore: number;
  sentences: ForensicSentence[];
  plagiarismMatches: PlagiarismReport[];
  literatureMatches: LiteratureSource[];
}

export function UnifiedAuditDashboard({ draft }: { draft: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [audit, setAudit] = useState<AuditState | null>(null);
  const [selected, setSelected] = useState<ForensicSentence | null>(null);

  const runFullAudit = async () => {
    if (draft.trim().length < 40) {
      setError("Enter at least 40 characters to run the Full Integrity Audit.");
      return;
    }
    setError("");
    setBusy(true);
    setSelected(null);

    try {
      const [ensRes, forRes, plagRes, litRes] = await Promise.all([
        fetch("/api/ensemble", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: draft }),
        }),
        fetch("/api/forensics", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: draft }),
        }),
        fetch("/api/plagiarism", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: draft }),
        }).catch(() => null),
        fetch("/api/literature", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: draft }),
        }).catch(() => null),
      ]);

      const ens = await ensRes.json().catch(() => ({}));
      const foren = await forRes.json().catch(() => ({}));
      if (!ensRes.ok || !forRes.ok) {
        setError(ens.error || foren.error || "Full audit failed.");
        return;
      }

      const plag = plagRes && plagRes.ok ? await plagRes.json().catch(() => ({})) : {};
      const lit = litRes && litRes.ok ? await litRes.json().catch(() => ({})) : {};

      const aiScore = ens.ensembleAiScore ?? 0;
      const plagiarismScore = plag.overallPlagiarismScore ?? 0;
      const originalityScore = Math.max(0, 100 - Math.max(plagiarismScore, Math.round(aiScore * 0.6)));
      const hex = Math.random().toString(16).slice(2, 8).toUpperCase();

      void fetch("/api/audit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({auditId:`EV-${new Date().getFullYear()}-${hex}`,text:draft,aiScore,plagiarismScore,originalityScore})});
      setAudit({
        auditId: `EV-${new Date().getFullYear()}-${hex}`,
        timestamp: new Date().toLocaleString(),
        aiScore,
        verdict: ens.verdict ?? "Complete",
        perplexity: ens.engines?.perplexityEngine ?? 0,
        stylometry: ens.engines?.stylometryEngine ?? 0,
        paraphraseCosine: ens.engines?.paraphraseCosine ?? 0,
        burstiness: foren.burstiness ?? 0,
        plagiarismScore,
        originalityScore,
        sentences: Array.isArray(foren.sentences) ? foren.sentences : [],
        plagiarismMatches: Array.isArray(plag.reports) ? plag.reports : [],
        literatureMatches: Array.isArray(lit.sources) ? lit.sources : [],
      });
    } catch {
      setError("Network error while running full audit.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-3 rounded-2xl border border-cyan-500/40 bg-slate-950 p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
            Enterprise Audit Suite {audit ? `• ${audit.auditId}` : ""}
          </span>
          <h3 className="mt-1 text-sm font-bold text-white">
            Unified AI Detection, Plagiarism &amp; Originality Report
          </h3>
        </div>
        <div className="flex gap-2 print:hidden">
          {audit && (
            <button type="button" onClick={() => window.print()} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-semibold text-slate-200">
              Export Report
            </button>
          )}
          <button type="button" disabled={busy || draft.trim().length < 40} onClick={() => void runFullAudit()} className="rounded-lg bg-cyan-400 px-3.5 py-1.5 font-bold text-slate-950 disabled:opacity-50">
            {busy ? "Auditing..." : "Run Full Integrity Audit"}
          </button>
        </div>
      </div>

      {error && <p className="text-rose-300 print:hidden">{error}</p>}

      {audit && (
        <div className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
              <p className="text-slate-400">AI Probability ({audit.verdict})</p>
              <p className="mt-1 text-xl font-extrabold text-white">{audit.aiScore}%</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
              <p className="text-slate-400">Plagiarism (4-Word Spans)</p>
              <p className="mt-1 text-xl font-extrabold text-white">{audit.plagiarismScore}%</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
              <p className="text-slate-400">Originality (Burstiness {audit.burstiness}%)</p>
              <p className="mt-1 text-xl font-extrabold text-emerald-300">{audit.originalityScore}%</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-slate-300">
            <span>Perplexity: <strong className="text-cyan-300">{audit.perplexity}%</strong></span>
            <span>Stylometry: <strong className="text-fuchsia-300">{audit.stylometry}%</strong></span>
            <span>Paraphrase: <strong className="text-amber-300">{audit.paraphraseCosine}%</strong></span>
            <span className="text-slate-400">{audit.timestamp}</span>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 leading-relaxed">
            <p className="mb-2 font-semibold text-slate-300">Document Heatmap (Click a sentence to inspect)</p>
            <div>
              {audit.sentences.map((s) => {
                const bg = s.level === "High" ? "bg-rose-500/30 border-b border-rose-400 text-rose-50" : s.level === "Medium" ? "bg-amber-500/25 border-b border-amber-400 text-amber-50" : "text-slate-200";
                return (
                  <span key={s.index} onClick={() => setSelected(s)} className={`mr-1 cursor-pointer rounded px-1 py-0.5 ${bg}`}>
                    {s.text}
                  </span>
                );
              })}
            </div>
            {selected && (
              <p className="mt-2 rounded border border-slate-700 bg-slate-950 p-2 text-slate-200">
                <strong>#{selected.index} ({selected.level} • {selected.score}%):</strong> {selected.reason}
              </p>
            )}
          </div>

          {(audit.plagiarismMatches.length > 0 || audit.literatureMatches.length > 0) && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {audit.plagiarismMatches.length > 0 && (
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-2.5">
                  <p className="mb-1 font-semibold text-rose-300">Matched Submissions</p>
                  {audit.plagiarismMatches.map((m, i) => (
                    <div key={i} className="flex justify-between text-slate-300">
                      <span>{m.studentName}</span>
                      <span className="font-bold text-rose-300">{m.similarity}%</span>
                    </div>
                  ))}
                </div>
              )}
              {audit.literatureMatches.length > 0 && (
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-2.5">
                  <p className="mb-1 font-semibold text-sky-300">Closest Published Papers</p>
                  {audit.literatureMatches.slice(0, 3).map((src, i) => (
                    <div key={i} className="flex justify-between gap-2 text-slate-300">
                      <span className="truncate">{src.title}</span>
                      <span className="font-bold text-amber-300">{src.overlap}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
