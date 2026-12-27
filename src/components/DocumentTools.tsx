"use client";
import { AnalyticsAndExtension } from "@/components/AnalyticsAndExtension";
import { HumanizerAndDocs } from "@/components/HumanizerAndDocs";
import { BatchScannerLab } from "@/components/BatchScannerLab";
import { CertificateVerifier } from "@/components/CertificateVerifier";
import { UnifiedAuditDashboard } from "@/components/UnifiedAuditDashboard";
import { EnterpriseSuite } from "@/components/EnterpriseSuite";
import { BenchmarkLab } from "@/components/BenchmarkLab";
import { EnsembleLab } from "@/components/EnsembleLab";
import { LiteratureCheck } from "@/components/LiteratureCheck";
import { ForensicHighlighter } from "@/components/ForensicHighlighter";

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

interface CourseRow {
  id: string;
  department: string;
  course_code: string;
  course_title: string;
}

interface PaymentRow {
  id: string;
  user_email: string;
  method: string;
  sender_account: string;
  reference_id: string;
  amount_etb: number;
  status: string;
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

  const [adminOpen, setAdminOpen] = useState(false);
  const [adminKey, setAdminKey] = useState("");
  const [department, setDepartment] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);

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

  const exportCorpusCsv = () => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const header = [
      "Student Name",
      "Student ID",
      "Saved At",
      "Match %",
      "Word Overlap %",
      "Phrase Overlap %",
    ].join(",");
    const rows = matches.map((m) =>
      [
        esc(m.studentName),
        esc(m.studentId),
        esc(m.savedAt),
        m.similarity,
        m.wordScore,
        m.phraseScore,
      ].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ethioverify-corpus-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  const loadAdminData = async () => {
    setError("");
    const res = await fetch("/api/admin", {
      headers: { "x-admin-key": adminKey.trim() },
    });
    const data = (await res.json().catch(() => ({}))) as {
      courses?: CourseRow[];
      payments?: PaymentRow[];
      error?: string;
    };
    if (!res.ok) {
      setError(data.error || "Could not load admin dashboard.");
      return;
    }
    setCourses(data.courses ?? []);
    setPayments(data.payments ?? []);
  };

  const addCourse = async () => {
    setError("");
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-key": adminKey.trim(),
      },
      body: JSON.stringify({
        action: "add_course",
        department,
        courseCode,
        courseTitle,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(data.error || "Could not save course.");
      return;
    }
    setDepartment("");
    setCourseCode("");
    setCourseTitle("");
    await loadAdminData();
  };

  const approvePayment = async (referenceId: string) => {
    setError("");
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-key": adminKey.trim(),
      },
      body: JSON.stringify({ action: "approve_payment", referenceId }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(data.error || "Could not approve payment.");
      return;
    }
    await loadAdminData();
  };

  return (
    <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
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

        {matches.length > 0 && (
          <>
            <button
              type="button"
              onClick={exportCorpusCsv}
              className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 font-semibold text-amber-200 hover:bg-amber-500/25"
            >
              Export Corpus CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-700"
            >
              Print / PDF Report
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => setAdminOpen((v) => !v)}
          className="rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 font-semibold text-violet-200 hover:bg-violet-500/25"
        >
          Admin & Courses
        </button>
      </div>

      {notice && <p className="text-emerald-300">{notice}</p>}
      {error && <p className="text-rose-300 print:hidden">{error}</p>}

      {comparedCount !== null && matches.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="font-semibold text-slate-200">
            Corpus Comparison Report ({comparedCount} submissions checked)
          </p>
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

      {adminOpen && (
        <div className="space-y-2.5 rounded-xl border border-slate-700 bg-slate-950 p-3 print:hidden">
          <div className="flex flex-wrap gap-2">
            <input
              type="password"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              placeholder="ADMIN_APPROVE_KEY"
              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
            />
            <button
              type="button"
              onClick={() => void loadAdminData()}
              className="rounded-lg bg-violet-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-violet-400"
            >
              Load Admin
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-4">
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Department (e.g., CS)"
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
            />
            <input
              type="text"
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="Code (e.g., CS301)"
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
            />
            <input
              type="text"
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              placeholder="Course Title"
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
            />
            <button
              type="button"
              onClick={() => void addCourse()}
              className="rounded-lg border border-cyan-500/40 bg-cyan-500/20 px-3 py-1.5 font-semibold text-cyan-200 hover:bg-cyan-500/30"
            >
              Add Course
            </button>
          </div>

          {courses.length > 0 && (
            <div className="space-y-1">
              <p className="font-semibold text-slate-200">
                Courses ({courses.length})
              </p>
              {courses.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-slate-300"
                >
                  {c.department} — {c.course_code}: {c.course_title}
                </div>
              ))}
            </div>
          )}

          {payments.length > 0 && (
            <div className="space-y-1">
              <p className="font-semibold text-slate-200">
                Telebirr / CBE Payments ({payments.length})
              </p>
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-slate-300"
                >
                  <span>
                    {p.user_email} | {p.method.toUpperCase()} {p.amount_etb} ETB
                    | Ref: {p.reference_id} ({p.status})
                  </span>
                  {p.status !== "approved" && (
                    <button
                      type="button"
                      onClick={() => void approvePayment(p.reference_id)}
                      className="rounded-md bg-emerald-400 px-2.5 py-1 font-semibold text-slate-950 hover:bg-emerald-300"
                    >
                      Approve
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    
      <ForensicHighlighter draft={draft} />
    
      <LiteratureCheck draft={draft} />
    
      <EnsembleLab draft={draft} />
    
      <BenchmarkLab />
    
      <EnterpriseSuite draft={draft} />
    
      <UnifiedAuditDashboard draft={draft} />
    
      <CertificateVerifier draft={draft} />
    
      <BatchScannerLab />
    
      <HumanizerAndDocs draft={draft} />
    
      <AnalyticsAndExtension />
    </div>
  );
}
