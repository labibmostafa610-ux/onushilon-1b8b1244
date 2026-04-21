// Lightweight session-storage helpers for the in-flight mock test.
// We avoid a global store (Zustand/Redux) to keep deps small; sessionStorage
// survives in-app navigation but clears when the tab closes — perfect for an exam.

import type { MCQ } from "@/data/mockTestData";

const KEY = "anushilan-active-exam";

export interface ActiveExam {
  subjectId: string;
  subjectName: string;
  paperId: string;
  paperName: string;
  chapterIds: string[];
  chapterNames: string[];
  questions: MCQ[];
  // index -> chosen option index (0..3) or null when skipped
  answers: Record<number, number | null>;
  startedAt: number; // ms epoch
  durationSec: number; // total seconds
}

// Canonical key for ranking — same selection => same exam_key.
export function buildExamKey(
  subjectId: string,
  paperId: string,
  chapterIds: string[],
): string {
  const sorted = [...chapterIds].sort();
  return `${subjectId}|${paperId}|${sorted.join(",")}`;
}

export function saveExam(exam: ActiveExam) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(KEY, JSON.stringify(exam));
}

export function loadExam(): ActiveExam | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ActiveExam;
  } catch {
    return null;
  }
}

export function clearExam() {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(KEY);
}

const RESULT_KEY = "anushilan-exam-result";

export interface ExamResult {
  subjectName: string;
  paperName: string;
  chapterNames: string[];
  questions: MCQ[];
  answers: Record<number, number | null>;
  submittedAt: number;
  autoSubmitted: boolean;
  timeTakenSec: number;
  examKey: string;
  // DB row id, set after insert succeeds. Used to look up rank/total.
  resultId?: string;
}

export function saveResult(result: ExamResult) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(RESULT_KEY, JSON.stringify(result));
}

export function loadResult(): ExamResult | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(RESULT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ExamResult;
  } catch {
    return null;
  }
}
