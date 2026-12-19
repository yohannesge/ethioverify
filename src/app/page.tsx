"use client";
import { DocumentTools } from "@/components/DocumentTools";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AccountBar, type AuthUser } from "@/components/AccountBar";
import { analyzeText } from "@/lib/detector";
import { downloadIntegrityCsv } from "@/lib/exportReport";
import {
  compareAssignments,
  evaluateWritingSession,
  type TypingLog,
} from "@/lib/integrityEngine";
import {
  loadSubmissions,
  persistSubmissions,
  type SavedSubmission,
} from "@/lib/submissionHistory";
import { UI_TEXT, type UiLocale } from "@/lib/uiText";

type TabKey = "studio" | "report" | "compare";

function buildOralQuestions(text: string): string[] {
  const sentences = text
    .split(/(?<=[.!?።؟۔।。！？])\s*/u)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20);

  if (sentences.length === 0) {
    return [
      "Summarize your main argument in two sentences without looking at your draft.",
      "Which source or class example most influenced your conclusion?",
      "What was the hardest part of this assignment to explain in your own words?",
    ];
  }

  return sentences.slice(0, 3).map((sentence, index) => {
    const snippet =
      sentence.length > 90 ? `${sentence.slice(0, 90).trim()}...` : sentence;
    return `Q${index + 1}: In your draft you wrote "${snippet}" — explain why this point matters and give one concrete example.`;
  });
}

export default function IntegrityPlatformPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [locale, setLocale] = useState<UiLocale>("en");
  const [activeTab, setActiveTab] = useState<TabKey>("studio");
  const [studentName, setStudentName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [draft, setDraft] = useState("");
  const [comparisonText, setComparisonText] = useState("");
  const [history, setHistory] = useState<SavedSubmission[]>([]);
  const [log, setLog] = useState<TypingLog>({
    typedChars: 0,
    pastedChars: 0,
    pasteEvents: 0,
    backspaceCount: 0,
    activeMinutes: 0.25,
  });
  const startedAtRef = useRef<number | null>(null);
  const t = UI_TEXT[locale];

  const loadBackendOrLocalHistory = async (activeUser: AuthUser | null) => {
    if (!activeUser) {
      setHistory(loadSubmissions());
      return;
    }
    const res = await fetch("/api/submissions");
    if (res.ok) {
      const data = (await res.json()) as { submissions?: SavedSubmission[] };
      setHistory(data.submissions ?? []);
    }
  };

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data: { user?: AuthUser | null }) => {
        const current = data.user ?? null;
        setUser(current);
        if (current?.role === "student") {
          setStudentName(current.fullName);
          if (current.studentId) setStudentId(current.studentId);
        }
        return loadBackendOrLocalHistory(current);
      })
      .catch(() => {
        setHistory(loadSubmissions());
      });
  }, []);
  const touchTimer = () => {
    if (startedAtRef.current === null) {
      startedAtRef.current = Date.now();
    }
    return Math.max(0.25, (Date.now() - startedAtRef.current) / 60000);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData("text");
    const elapsed = touchTimer();
    setLog((prev) => ({
      ...prev,
      pastedChars: prev.pastedChars + pasted.length,
      pasteEvents: prev.pasteEvents + 1,
      activeMinutes: elapsed,
    }));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.key === "Process" || e.key === "Dead") {
      return;
    }
    const elapsed = touchTimer();
    if (e.key === "Backspace" || e.key === "Delete") {
      setLog((prev) => ({
        ...prev,
        backspaceCount: prev.backspaceCount + 1,
        activeMinutes: elapsed,
      }));
    }
  };

  const resetSession = () => {
    startedAtRef.current = null;
    setDraft("");
    setLog({
      typedChars: 0,
      pastedChars: 0,
      pasteEvents: 0,
      backspaceCount: 0,
      activeMinutes: 0.25,
    });
  };

  const accurateTypedChars = useMemo(
    () => Math.max(0, Array.from(draft).length - log.pastedChars),
    [draft, log.pastedChars]
  );
  const effectiveLog = useMemo<TypingLog>(
    () => ({ ...log, typedChars: accurateTypedChars }),
    [log, accurateTypedChars]
  );

  const detection = useMemo(() => analyzeText(draft), [draft]);
  const session = useMemo(
    () => evaluateWritingSession(draft, effectiveLog),
    [draft, effectiveLog]
  );
  const similarity = useMemo(
    () => compareAssignments(draft, comparisonText),
    [draft, comparisonText]
  );
  const oralQuestions = useMemo(() => buildOralQuestions(draft), [draft]);
  const liveWordCount = useMemo(
    () => draft.trim().split(/\s+/).filter(Boolean).length,
    [draft]
  );
  const saveToHistory = async () => {
    if (!draft.trim()) return;
    if (user) {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: studentName.trim() || user.fullName,
          studentId: studentId.trim() || user.studentId || "N/A",
          draft,
          aiScore: detection.overallAiScore,
          pasteRatio: session.pasteRatioPercent,
          similarity,
          riskLevel: session.riskLevel,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { submission?: SavedSubmission };
        if (data.submission) {
          setHistory((prev) => [data.submission!, ...prev]);
        }
      }
      return;
    }

    const entry: SavedSubmission = {
      id: `${Date.now()}`,
      studentName: studentName.trim() || "Unnamed Student",
      studentId: studentId.trim() || "N/A",
      savedAt: new Date().toLocaleString(),
      draft,
      aiScore: detection.overallAiScore,
      pasteRatio: session.pasteRatioPercent,
      similarity,
      riskLevel: session.riskLevel,
    };
    const next = [entry, ...history].slice(0, 25);
    setHistory(next);
    persistSubmissions(next);
  };

  const deleteHistoryItem = async (id: string) => {
    if (user) {
      const res = await fetch(`/api/submissions/${id}`, { method: "DELETE" });
      if (res.ok) {
        setHistory((prev) => prev.filter((item) => item.id !== id));
      }
      return;
    }
    const next = history.filter((item) => item.id !== id);
    setHistory(next);
    persistSubmissions(next);
  };

  const riskBadge =
    session.riskLevel === "High"
      ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
      : session.riskLevel === "Medium"
      ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
      : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <AccountBar
            user={user}
            onAuthChange={(next) => {
              setUser(next);
              if (next?.role === "student") {
                setStudentName(next.fullName);
                if (next.studentId) setStudentId(next.studentId);
              }
              void loadBackendOrLocalHistory(next);
            }}
          />
          <div className="flex gap-2">
            {(
              [
                ["en", "English"],
                ["am", "አማርኛ"],
                ["om", "Afaan Oromoo"],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLocale(code)}
                className={`rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                  locale === code
                    ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                    : "border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <header className="mb-8 flex flex-col gap-4 rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-cyan-950/60 p-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
              {t.eyebrow}
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">
              EthioVerify Integrity Suite
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              {studentName.trim() || "Unnamed"} | ID:{" "}
              {studentId.trim() || "N/A"} — {t.noteSuffix}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <span
              className={`inline-flex w-fit items-center rounded-full border px-4 py-1.5 text-sm font-semibold ${riskBadge}`}
            >
              {t.riskPrefix}: {session.riskLevel}
            </span>
            <button
              type="button"
              onClick={() => void saveToHistory()}
              disabled={!draft.trim()}
              className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
            >
              {t.saveHistory}
            </button>
            <button
              type="button"
              onClick={() =>
                downloadIntegrityCsv({
                  studentName,
                  studentId,
                  detection,
                  session,
                  log: effectiveLog,
                  similarity,
                  oralQuestions,
                })
              }
              className="rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
            >
              {t.downloadCsv}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700"
            >
              {t.printPdf}
            </button>
          </div>
        </header>

        <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label={t.aiMetric}
            value={`${detection.overallAiScore}%`}
            percent={detection.overallAiScore}
            barColor="bg-cyan-400"
          />
          <MetricCard
            label={t.pasteMetric}
            value={`${session.pasteRatioPercent}%`}
            percent={session.pasteRatioPercent}
            barColor="bg-amber-400"
          />
          <MetricCard
            label={t.burstinessMetric}
            value={`${detection.burstiness}%`}
            percent={detection.burstiness}
            barColor="bg-emerald-400"
          />
          <MetricCard
            label={t.diversityMetric}
            value={`${detection.lexicalDiversity}%`}
            percent={detection.lexicalDiversity}
            barColor="bg-indigo-400"
          />
        </section>

        <nav className="mb-6 flex flex-wrap gap-2 print:hidden">
          {(
            [
              ["studio", t.tabStudio],
              ["report", t.tabReport],
              ["compare", t.tabCompare],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                activeTab === key
                  ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                  : "border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {activeTab === "studio" && (
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 lg:col-span-2">
              <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder={t.namePlaceholder}
                  className="rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder={t.idPlaceholder}
                  className="rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div className="mb-3 flex items-center justify-between">
                <label
                  htmlFor="assignment-draft"
                  className="text-sm font-semibold text-slate-200"
                >
                  {t.draftLabel} — {detection.detectedLanguage})
                </label>
                <button
                  type="button"
                  onClick={resetSession}
                  className="rounded-lg border border-slate-700 px-3 py-1 text-xs text-slate-300 hover:bg-slate-800 print:hidden"
                >
                  {t.resetSession}
                </button>
              </div>
              <textarea
                id="assignment-draft"
                value={draft}
                onChange={(e) => {
                  touchTimer();
                  setDraft(e.target.value);
                }}
                onPaste={handlePaste}
                onKeyDown={handleKeyDown}
                rows={12}
                dir="auto"
                placeholder={t.draftPlaceholder}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm leading-relaxed text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
              />
<DocumentTools draft={draft} onLoadText={setDraft} />
            </div>

            <aside className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <h2 className="text-base font-semibold text-white">
                {t.telemetryTitle}
              </h2>
              <dl className="mt-4 space-y-3 text-sm">
                <Row label={t.wordCount} value={String(liveWordCount)} />
                <Row
                  label={t.sentenceCount}
                  value={String(detection.sentenceCount)}
                />
                <Row
                  label={t.typedChars}
                  value={String(effectiveLog.typedChars)}
                />
                <Row label={t.pastedChars} value={String(log.pastedChars)} />
                <Row label={t.pasteEvents} value={String(log.pasteEvents)} />
                <Row label={t.backspaces} value={String(log.backspaceCount)} />
                <Row label={t.speed} value={`${session.wordsPerMinute} WPM`} />
              </dl>

              <h3 className="mt-6 text-xs font-semibold uppercase tracking-wider text-slate-400">
                {t.signalsTitle}
              </h3>
              {session.flags.length === 0 ? (
                <p className="mt-2 text-sm text-emerald-300">{t.noSignals}</p>
              ) : (
                <ul className="mt-2 space-y-2 text-sm text-amber-200">
                  {session.flags.map((flag) => (
                    <li
                      key={flag}
                      className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2"
                    >
                      {flag}
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          </section>
        )}
        {activeTab === "report" && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-lg font-semibold text-white">
              {t.reportTitle} ({detection.detectedLanguage})
            </h2>
            {detection.flaggedPhrases.length > 0 && (
              <p className="mt-2 text-sm text-amber-300">
                {t.flaggedPrefix} {detection.flaggedPhrases.join(", ")}
              </p>
            )}
            <div className="mt-5 space-y-3">
              {detection.sentences.length === 0 ? (
                <p className="text-sm text-slate-400">{t.emptyReport}</p>
              ) : (
                detection.sentences.map((item, idx) => {
                  const style =
                    item.label === "AI-like"
                      ? "border-rose-500/40 bg-rose-500/10"
                      : item.label === "Mixed"
                      ? "border-amber-500/40 bg-amber-500/10"
                      : "border-emerald-500/40 bg-emerald-500/10";
                  return (
                    <div
                      key={`${idx}-${item.text.slice(0, 12)}`}
                      className={`rounded-xl border p-4 ${style}`}
                    >
                      <div className="flex items-center justify-between gap-4 text-xs font-semibold">
                        <span>{item.label}</span>
                        <span>{item.aiScore}%</span>
                      </div>
                      <p dir="auto" className="mt-1.5 text-sm text-slate-100">
                        {item.text}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        )}

        {activeTab === "compare" && (
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-white">
                  {t.similarityTitle}
                </h2>
                <span className="rounded-full bg-cyan-500/20 px-3 py-1 text-sm font-semibold text-cyan-300">
                  {similarity}% {t.sharedSuffix}
                </span>
              </div>
              <textarea
                value={comparisonText}
                onChange={(e) => setComparisonText(e.target.value)}
                rows={8}
                dir="auto"
                placeholder={t.comparePlaceholder}
                className="mt-4 w-full rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
              <h2 className="text-lg font-semibold text-white">{t.oralTitle}</h2>
              <p className="mt-1 text-xs text-slate-400">{t.oralHint}</p>
              <ol className="mt-4 space-y-3 text-sm text-slate-200">
                {oralQuestions.map((question) => (
                  <li
                    key={question}
                    dir="auto"
                    className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                  >
                    {question}
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}

        <section className="mt-8 rounded-2xl border border-slate-800 bg-slate-900 p-6 print:hidden">
          <h2 className="text-lg font-semibold text-white">
            {t.historyTitle} ({history.length})
          </h2>
          {history.length === 0 ? (
            <p className="mt-2 text-sm text-slate-400">{t.emptyHistory}</p>
          ) : (
            <div className="mt-4 space-y-3">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {item.studentName} ({item.studentId})
                    </p>
                    <p className="text-xs text-slate-400">
                      {item.savedAt} | AI: {item.aiScore}% | Paste:{" "}
                      {item.pasteRatio}% | Risk: {item.riskLevel}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStudentName(item.studentName);
                        setStudentId(item.studentId);
                        setDraft(item.draft);
                        setActiveTab("studio");
                      }}
                      className="rounded-lg border border-cyan-500/40 px-3 py-1 text-xs text-cyan-200 hover:bg-cyan-500/20"
                    >
                      {t.loadBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteHistoryItem(item.id)}
                      className="rounded-lg border border-rose-500/40 px-3 py-1 text-xs text-rose-200 hover:bg-rose-500/20"
                    >
                      {t.deleteBtn}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function MetricCard({
  label,
  value,
  percent,
  barColor,
}: {
  label: string;
  value: string;
  percent: number;
  barColor: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-bold text-white">{value}</p>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
        />
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
      <dt className="text-slate-400">{label}</dt>
      <dd className="font-semibold text-white">{value}</dd>
    </div>
  );
}
