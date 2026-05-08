import type { MCQ } from "@/data/mockTestData";

/**
 * Known placeholder option values that indicate the question was not
 * properly extracted. Questions with ALL four options matching these
 * patterns are filtered out.
 */
const PLACEHOLDER_OPTIONS = new Set([
  "বিকল্প ক",
  "বিকল্প খ",
  "বিকল্প গ",
  "বিকল্প ঘ",
]);

/** Returns true if the question has real (non-placeholder) options. */
export function hasRealOptions(q: MCQ): boolean {
  // A question is invalid if ALL options are placeholders or empty/null.
  const validCount = q.options.filter(
    (opt) => opt && !PLACEHOLDER_OPTIONS.has(opt.trim()),
  ).length;
  return validCount >= 2; // at least 2 real options
}

/**
 * Filter out questions with placeholder / missing options from a list.
 * Returns only questions with real answer choices.
 */
export function filterPlaceholderQuestions(questions: MCQ[]): MCQ[] {
  return questions.filter(hasRealOptions);
}

/**
 * Same check but for raw DB row objects (option_a .. option_d).
 */
export function hasRealOptionsRaw(r: {
  option_a?: string | null;
  option_b?: string | null;
  option_c?: string | null;
  option_d?: string | null;
}): boolean {
  const opts = [r.option_a, r.option_b, r.option_c, r.option_d];
  const validCount = opts.filter(
    (opt) => opt && !PLACEHOLDER_OPTIONS.has(opt.trim()),
  ).length;
  return validCount >= 2;
}
