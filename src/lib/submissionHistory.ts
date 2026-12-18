export type RiskLevel = "Low" | "Medium" | "High";

export interface SavedSubmission {
  id: string;
  studentName: string;
  studentId: string;
  savedAt: string;
  draft: string;
  aiScore: number;
  pasteRatio: number;
  similarity: number;
  riskLevel: RiskLevel;
}

const STORAGE_KEY = "ethioverify_saved_submissions_v1";

export function loadSubmissions(): SavedSubmission[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedSubmission[]) : [];
  } catch {
    return [];
  }
}

export function persistSubmissions(items: SavedSubmission[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
}
