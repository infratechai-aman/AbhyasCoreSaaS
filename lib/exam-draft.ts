"use client";

const DRAFT_TTL_MS = 3.5 * 60 * 60 * 1000;

export interface ExamDraftPayload<TData = any> {
  examKey: string;
  data: TData;
  answers: Record<string, string>;
  statuses: Record<string, string>;
  questionTimes: Record<string, number>;
  currentIndex: number;
  timeLeft: number;
  savedAt: number;
}

export function formatStopwatch(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const min = Math.floor(safe / 60);
  const sec = safe % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}

// A paper can contain 200 formatted questions. Persist that static payload
// once, then checkpoint only the answers, timing and palette on each tap.
const savedPapers = new Map<string, string>();

export function saveExamDraft(draftKey: string, payload: Omit<ExamDraftPayload, "examKey" | "savedAt">): void {
  if (typeof window === "undefined" || !draftKey) return;
  try {
    const id = payload.data.examSessionId;
    const paperKey = `exam_paper_${draftKey}`;
    if (savedPapers.get(draftKey) !== id || !(paperKey in localStorage)) {
      localStorage.setItem(paperKey, JSON.stringify(payload.data));
      savedPapers.set(draftKey, id);
    }
    const full: ExamDraftPayload = {
      ...payload,
      data: { examSessionId: id },
      examKey: draftKey,
      savedAt: Date.now(),
    };
    localStorage.setItem(`exam_draft_${draftKey}`, JSON.stringify(full));
  } catch {
    // Ignore storage quota / private mode issues
  }
}

export function loadExamDraft(draftKey: string): ExamDraftPayload | null {
  if (typeof window === "undefined" || !draftKey) return null;
  try {
    const raw = localStorage.getItem(`exam_draft_${draftKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ExamDraftPayload;
    if (!parsed || typeof parsed.savedAt !== "number" || Date.now() - parsed.savedAt > DRAFT_TTL_MS) {
      clearExamDraft(draftKey);
      return null;
    }
    if (!parsed.data?.questions && parsed.data?.examSessionId) {
      const paper = JSON.parse(localStorage.getItem(`exam_paper_${draftKey}`) || "null");
      if (paper?.examSessionId !== parsed.data.examSessionId) return null;
      parsed.data = paper;
    }
    if (!parsed.data?.questions?.length || !parsed.data?.examSessionId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearExamDraft(draftKey: string): void {
  if (typeof window === "undefined" || !draftKey) return;
  try {
    savedPapers.delete(draftKey);
    localStorage.removeItem(`exam_paper_${draftKey}`);
    localStorage.removeItem(`exam_draft_${draftKey}`);
  } catch {
    // Ignore
  }
}
