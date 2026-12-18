export interface TypingLog {
  typedChars: number;
  pastedChars: number;
  pasteEvents: number;
  backspaceCount: number;
  activeMinutes: number;
}

export interface IntegritySummary {
  pasteRatioPercent: number;
  wordsPerMinute: number;
  riskLevel: "Low" | "Medium" | "High";
  flags: string[];
}

export function evaluateWritingSession(
  finalText: string,
  log: TypingLog
): IntegritySummary {
  const totalChars = Math.max(1, log.typedChars + log.pastedChars);
  const pasteRatioPercent = Math.round((log.pastedChars / totalChars) * 100);
  const wordCount = finalText.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(0.25, log.activeMinutes);
  const wordsPerMinute = Math.round(wordCount / minutes);

  const flags: string[] = [];
  if (pasteRatioPercent >= 45) {
    flags.push(`High pasted content (${pasteRatioPercent}% of characters pasted).`);
  }
  if (log.pasteEvents >= 3) {
    flags.push(`Multiple large paste events detected (${log.pasteEvents} times).`);
  }
  if (wordCount >= 120 && wordsPerMinute > 95) {
    flags.push(`Unusually fast completion speed (${wordsPerMinute} WPM).`);
  }
  if (log.typedChars >= 300 && log.backspaceCount === 0) {
    flags.push("Zero edits or backspaces recorded during drafting.");
  }

  const riskLevel =
    flags.length >= 2 ? "High" : flags.length === 1 ? "Medium" : "Low";

  return { pasteRatioPercent, wordsPerMinute, riskLevel, flags };
}

export function compareAssignments(textA: string, textB: string): number {
  const toShingles = (text: string, size = 4): Set<string> => {
    const words = text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
    const set = new Set<string>();
    for (let i = 0; i <= words.length - size; i++) {
      set.add(words.slice(i, i + size).join(" "));
    }
    return set;
  };

  const setA = toShingles(textA);
  const setB = toShingles(textB);
  if (setA.size === 0 || setB.size === 0) return 0;

  let shared = 0;
  for (const item of setA) {
    if (setB.has(item)) shared++;
  }
  const union = setA.size + setB.size - shared;
  return Math.round((shared / union) * 100);
}
