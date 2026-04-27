// Robust "seen questions" tracker.
//
// Goal: across an entire user session (and even after page refresh), never
// show the same MCQ twice — until the available pool runs out, at which
// point we transparently reset for that subject so practice can continue.
//
// Storage: localStorage, namespaced per Supabase user-id when available so
// multiple students sharing a device don't collide. Falls back to a
// shared "guest" bucket otherwise.
//
// Scope: keyed by subjectId so completing all questions in one subject
// doesn't reset progress in another.

const STORAGE_PREFIX = "anushilan:seen-mcqs:v1";
const MAX_IDS_PER_SUBJECT = 5000; // hard cap to keep localStorage tiny

function storageKey(userId: string, subjectId: string): string {
  return `${STORAGE_PREFIX}:${userId}:${subjectId}`;
}

function safeParse(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Read the array of seen IDs for a (user, subject) bucket. */
export function getSeenIds(userId: string, subjectId: string): string[] {
  if (typeof window === "undefined") return [];
  return safeParse(window.localStorage.getItem(storageKey(userId, subjectId)));
}

/** Append new IDs (de-duplicated). Trims oldest if cap exceeded. */
export function addSeenIds(userId: string, subjectId: string, ids: string[]): void {
  if (typeof window === "undefined" || ids.length === 0) return;
  const key = storageKey(userId, subjectId);
  const current = safeParse(window.localStorage.getItem(key));
  const merged = current.concat(ids.filter((id) => !current.includes(id)));
  const trimmed =
    merged.length > MAX_IDS_PER_SUBJECT
      ? merged.slice(merged.length - MAX_IDS_PER_SUBJECT)
      : merged;
  try {
    window.localStorage.setItem(key, JSON.stringify(trimmed));
  } catch {
    // Quota exceeded — drop the bucket so the user can keep practicing.
    try { window.localStorage.removeItem(key); } catch { /* ignore */ }
  }
}

/** Wipe seen IDs for one subject (used when the pool is exhausted). */
export function clearSeenIds(userId: string, subjectId: string): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(storageKey(userId, subjectId)); } catch { /* ignore */ }
}

/**
 * Normalize a question text for content-based dedup.
 *
 * Many uploaded MCQs are duplicates with different DB ids (same question
 * text typed twice, re-extracted from the same PDF, copy/pasted, etc.).
 * If we only dedupe by `id`, the user can still see the same question
 * worded identically multiple times in one exam. We normalize aggressively
 * — lowercase, collapse whitespace, strip punctuation/diacritics — so
 * trivially-different copies still collapse to the same key.
 */
function normalizeQuestionText(text: unknown): string {
  if (typeof text !== "string") return "";
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\u00A0\u200B-\u200D\uFEFF]+/g, " ") // all whitespace -> single space
    .replace(/[।।!?,.;:'"()[\]{}<>\-_/\\|*+=~`@#$%^&]/g, "") // punctuation
    .trim();
}

/**
 * Pick `count` questions from `pool`, excluding any whose id is already in
 * `seenIds`, and shuffle the result. If after filtering we don't have enough,
 * the caller should call `clearSeenIds` and retry — this function does not
 * auto-reset because that policy belongs to the caller (it might want to
 * top-up from a fallback source first).
 *
 * De-duplicates the pool by both `id` AND normalized question text, so the
 * same question wording never appears twice in a single generated paper —
 * even if the user uploaded the same MCQ multiple times under different ids.
 *
 * Generic over T so it works with any object that exposes a string `id`.
 */
export function pickUnseenShuffled<T extends { id: string; question?: unknown }>(
  pool: T[],
  seenIds: string[],
  count: number,
): T[] {
  if (count <= 0 || pool.length === 0) return [];
  const seenSet = new Set(seenIds);

  // 1) De-duplicate the pool by id AND normalized question text — even if
  //    the source returns the same row twice, OR if the same question was
  //    uploaded multiple times under different ids, it must never appear
  //    twice in one session.
  const dedupedById = new Map<string, T>();
  const seenQuestionKeys = new Set<string>();
  for (const item of pool) {
    if (!item || typeof item.id !== "string" || item.id.length === 0) continue;
    if (seenSet.has(item.id)) continue;
    if (dedupedById.has(item.id)) continue;
    const qKey = normalizeQuestionText((item as { question?: unknown }).question);
    if (qKey.length > 0) {
      if (seenQuestionKeys.has(qKey)) continue; // duplicate wording — skip
      seenQuestionKeys.add(qKey);
    }
    dedupedById.set(item.id, item);
  }
  const unique = Array.from(dedupedById.values());

  // 2) Fisher–Yates shuffle on a copy (do not mutate caller's array).
  const arr = unique.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  // 3) Cap at the available pool size — prevents any out-of-bounds slice.
  const take = Math.min(count, arr.length);
  return arr.slice(0, take);
}
