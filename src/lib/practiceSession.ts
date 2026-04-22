// Practice session — sessionStorage-backed, similar to examSession but for
// 1-by-1 instant-feedback practice mode (no timer, auto-advance after answer).
import type { MCQ } from "@/data/mockTestData";

const KEY = "anushilan-active-practice";
const RESULT_KEY = "anushilan-practice-result";

export interface ActivePractice {
  subjectId: string;
  subjectName: string;
  paperId: string;
  paperName: string;
  chapterIds: string[];
  chapterNames: string[];
  questions: MCQ[];
  answers: Record<number, number | null>;
  startedAt: number;
}

export interface PracticeResult {
  subjectName: string;
  paperName: string;
  chapterNames: string[];
  questions: MCQ[];
  answers: Record<number, number | null>;
  submittedAt: number;
  timeTakenSec: number;
}

export function savePractice(p: ActivePractice) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(KEY, JSON.stringify(p));
}
export function loadPractice(): ActivePractice | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return null;
  try { return JSON.parse(raw) as ActivePractice; } catch { return null; }
}
export function clearPractice() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(KEY);
}

export function savePracticeResult(r: PracticeResult) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(RESULT_KEY, JSON.stringify(r));
}
export function loadPracticeResult(): PracticeResult | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(RESULT_KEY);
  if (!raw) return null;
  try { return JSON.parse(raw) as PracticeResult; } catch { return null; }
}
