import type { DetectionReport } from "./detector";
import type { IntegritySummary, TypingLog } from "./integrityEngine";

function escapeCsv(value: string | number): string {
  const text = String(value).replace(/"/g, '""');
  return `"${text}"`;
}

export function downloadIntegrityCsv(params: {
  studentName: string;
  studentId: string;
  detection: DetectionReport;
  session: IntegritySummary;
  log: TypingLog;
  similarity: number;
  oralQuestions: string[];
}): void {
  const {
    studentName,
    studentId,
    detection,
    session,
    log,
    similarity,
    oralQuestions,
  } = params;

  const cleanName = studentName.trim() || "Unnamed Student";
  const cleanId = studentId.trim() || "N/A";
  const wordCount = detection.sentences
    .map((s) => s.text)
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const rows: Array<[string, string | number]> = [
    ["Student Name", cleanName],
    ["Student ID", cleanId],
    ["Detected Language", detection.detectedLanguage],
    ["Generated At", new Date().toISOString()],
    ["Session Risk", session.riskLevel],
    ["Words", wordCount],
    ["Sentences", detection.sentenceCount],
    ["Estimated AI Pattern (%)", detection.overallAiScore],
    ["Pasted Content Ratio (%)", session.pasteRatioPercent],
    ["Sentence Burstiness (%)", detection.burstiness],
    ["Vocabulary Diversity (%)", detection.lexicalDiversity],
    ["Similarity Shared Phrases (%)", similarity],
    ["Typed Characters", log.typedChars],
    ["Pasted Characters", log.pastedChars],
    ["Paste Events", log.pasteEvents],
    ["Edits / Backspaces", log.backspaceCount],
    ["Estimated Speed (WPM)", session.wordsPerMinute],
    ["Flagged Template Phrases", detection.flaggedPhrases.join("; ") || "None"],
    ["Session Signals", session.flags.join("; ") || "None"],
  ];

  oralQuestions.forEach((question, index) => {
    rows.push([`Oral Defense Q${index + 1}`, question]);
  });

  detection.sentences.forEach((item, index) => {
    rows.push([
      `Sentence ${index + 1} (${item.label} - ${item.aiScore}%)`,
      item.text,
    ]);
  });

  const csvContent =
    "\uFEFF" +
    [["Metric", "Value"], ...rows]
      .map(([metric, value]) => `${escapeCsv(metric)},${escapeCsv(value)}`)
      .join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `ethioverify-report-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}