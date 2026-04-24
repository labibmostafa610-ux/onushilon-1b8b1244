// Local question bank loaded from src/data/questions.json (exported from the
// database). The app reads questions from this file instead of hitting Supabase
// at runtime, so exams work fully offline.
import questionsData from "./questions.json";

export interface BankQuestion {
  id: string;
  subject_id: string;
  paper_id: string;
  chapter_id: string;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_index: number;
  explanation: string | null;
  image_description: string | null;
  status: string;
  source_pdf: string | null;
  source_page: number | null;
}

const ALL_QUESTIONS: BankQuestion[] = (questionsData as BankQuestion[] | null) ?? [];

/**
 * Return up to `count` random questions whose chapter_id is in chapterIds.
 * Optionally exclude any IDs the caller has already shown the user.
 */
export function getRandomQuestionsFromFile(
  chapterIds: string[],
  count: number,
  excludeIds: string[] = [],
): BankQuestion[] {
  if (!Array.isArray(chapterIds) || chapterIds.length === 0 || count <= 0) return [];
  const chapSet = new Set(chapterIds);
  const skipSet = new Set(excludeIds);
  const pool = ALL_QUESTIONS.filter((q) => chapSet.has(q.chapter_id) && !skipSet.has(q.id));
  // Fisher–Yates shuffle (copy first so we don't mutate the import).
  const arr = pool.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, count);
}

/** Total count of bank questions across the given chapters (no filtering). */
export function getBankPoolSize(chapterIds: string[]): number {
  if (!Array.isArray(chapterIds) || chapterIds.length === 0) return 0;
  const set = new Set(chapterIds);
  return ALL_QUESTIONS.filter((q) => set.has(q.chapter_id)).length;
}
