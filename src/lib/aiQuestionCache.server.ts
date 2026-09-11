// Server-only cache for AI-generated MCQs, keyed by [chapter_id + segment].
// Backed by the PERSONAL Supabase project via its service role key.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const PERSONAL_URL = "https://mnsehcbusmbhpxvpwoqd.supabase.co";

export type Segment = "academic" | "admission";

export interface CachedMCQ {
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
  source: string;
}

let _client: SupabaseClient | null = null;
function admin(): SupabaseClient {
  if (_client) return _client;
  const key = process.env.PERSONAL_SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Missing PERSONAL_SUPABASE_SERVICE_ROLE_KEY");
  _client = createClient(PERSONAL_URL, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  return _client;
}

export async function getCachedQuestions(
  chapterId: string,
  segment: Segment,
): Promise<CachedMCQ[] | null> {
  try {
    const { data, error } = await admin()
      .from("ai_question_cache")
      .select("questions_data")
      .eq("chapter_id", chapterId)
      .eq("segment", segment)
      .maybeSingle();
    if (error) {
      console.error("[ai-cache] read error", error);
      return null;
    }
    const arr = data?.questions_data;
    return Array.isArray(arr) && arr.length > 0 ? (arr as CachedMCQ[]) : null;
  } catch (err) {
    console.error("[ai-cache] read exception", err);
    return null;
  }
}

export async function upsertCachedQuestions(
  chapterId: string,
  segment: Segment,
  questions: CachedMCQ[],
): Promise<void> {
  if (!questions || questions.length === 0) return;
  try {
    const { error } = await admin()
      .from("ai_question_cache")
      .upsert(
        {
          chapter_id: chapterId,
          segment,
          questions_data: questions,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "chapter_id,segment" },
      );
    if (error) console.error("[ai-cache] upsert error", error);
  } catch (err) {
    console.error("[ai-cache] upsert exception", err);
  }
}

/** Extracts leading "[source tag]" from an explanation into a separate field. */
export function splitSource(explanation: string, fallback: string): {
  explanation: string;
  source: string;
} {
  const m = explanation.match(/^\s*\[([^\]]+)\]\s*(.*)$/s);
  if (m) return { source: m[1].trim(), explanation: m[2].trim() || explanation.trim() };
  return { source: fallback, explanation: explanation.trim() };
}

// ── In-flight promise dedup ───────────────────────────────────────────────
// Prevents "request storms" — if many students click the same generator
// within seconds, only ONE Gemini call fires; the rest await the same promise.
// Scoped per worker instance; DB cache below covers cross-worker sharing.
const _inflight = new Map<string, Promise<unknown>>();

export function dedupInflight<T>(key: string, run: () => Promise<T>): Promise<T> {
  const existing = _inflight.get(key) as Promise<T> | undefined;
  if (existing) {
    console.log(`[ai-cache] dedup HIT ${key}`);
    return existing;
  }
  const p = run().finally(() => _inflight.delete(key));
  _inflight.set(key, p);
  return p;
}

interface McqLike {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  source?: string;
}

/**
 * Full cache + dedup wrapper. Guarantees at most ONE Gemini call per cacheKey
 * globally (per worker for dedup, forever for DB cache).
 *   1. Cache hit → instant DB read, zero Gemini.
 *   2. In-flight → await the running promise.
 *   3. Miss → call gen(), upsert result, return.
 */
export async function withMcqCache<T extends McqLike>(
  cacheKey: string,
  segment: Segment,
  count: number,
  fallbackSource: string,
  gen: () => Promise<T[]>,
): Promise<T[]> {
  const cached = await getCachedQuestions(cacheKey, segment);
  if (cached && cached.length >= count) {
    console.log(`[ai-cache] HIT ${cacheKey} (${cached.length})`);
    return cached.slice(0, count).map((c) => ({
      question: c.question,
      options: c.options,
      correctAnswer: c.correct_answer,
      explanation: c.explanation,
      source: c.source,
    } as unknown as T));
  }
  if (cached && cached.length > 0) {
    console.log(`[ai-cache] PARTIAL ${cacheKey} (${cached.length}/${count}) → regenerate`);
  }
  return dedupInflight(`${segment}:${cacheKey}`, async () => {
    const recheck = await getCachedQuestions(cacheKey, segment);
    if (recheck && recheck.length >= count) {
      return recheck.slice(0, count).map((c) => ({
        question: c.question,
        options: c.options,
        correctAnswer: c.correct_answer,
        explanation: c.explanation,
        source: c.source,
      } as unknown as T));
    }
    if (recheck && recheck.length > 0) {
      console.log(`[ai-cache] PARTIAL recheck ${cacheKey} (${recheck.length}/${count}) → regenerate`);
    }
    console.log(`[ai-cache] MISS ${cacheKey} → Gemini`);
    const fresh = await gen();
    if (fresh.length >= count) {
      const toCache = fresh.map((q) => {
        const { source, explanation } = splitSource(q.explanation, fallbackSource);
        return {
          question: q.question,
          options: q.options,
          correct_answer: q.correctAnswer,
          explanation,
          source,
        };
      });
      await upsertCachedQuestions(cacheKey, segment, toCache);
    } else {
      console.log(`[ai-cache] SKIP partial cache ${cacheKey} (${fresh.length}/${count})`);
    }
    return fresh;
  });
}

// ── Unified subject pool ──────────────────────────────────────────────────
// One single question bank per (admissionType, subject). Mock tests and
// subject-wise practice both draw from this same pool — no separate
// "practice" / "mock" packs any more.
export function poolKey(admissionType: string, subject: string): string {
  return `pool:${admissionType}:${subject}`;
}

/** Chapter-wise bank inside a subject: pool:{type}:{subject}:{chapterId} */
export function chapterPoolKey(
  admissionType: string,
  subject: string,
  chapterId: string,
): string {
  return `pool:${admissionType}:${subject}:${chapterId}`;
}


function dedupeMerge(existing: CachedMCQ[], fresh: CachedMCQ[]): CachedMCQ[] {
  const seen = new Set(existing.map((q) => q.question?.trim().toLocaleLowerCase()));
  const out = [...existing];
  for (const q of fresh) {
    const k = q.question?.trim().toLocaleLowerCase();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(q);
  }
  return out;
}

/**
 * Folds any legacy `practice:*` / `mock:*` packs into the unified pool row
 * and deletes the old rows. Safe to call repeatedly.
 */
export async function mergeLegacyIntoPool(
  admissionType: string,
  subject: string,
): Promise<CachedMCQ[]> {
  const key = poolKey(admissionType, subject);
  const legacyKeys = [`practice:${admissionType}:${subject}`, `mock:${admissionType}:${subject}`];
  try {
    const { data } = await admin()
      .from("ai_question_cache")
      .select("chapter_id, questions_data")
      .eq("segment", "admission")
      .in("chapter_id", [key, ...legacyKeys]);
    const rows = data ?? [];
    let pool = (rows.find((r: any) => r.chapter_id === key)?.questions_data ?? []) as CachedMCQ[];
    if (!Array.isArray(pool)) pool = [];
    const legacyRows = rows.filter((r: any) => legacyKeys.includes(r.chapter_id));
    if (legacyRows.length === 0) return pool;
    for (const r of legacyRows) {
      const arr = Array.isArray(r.questions_data) ? (r.questions_data as CachedMCQ[]) : [];
      pool = dedupeMerge(pool, arr);
    }
    await upsertCachedQuestions(key, "admission", pool);
    await admin()
      .from("ai_question_cache")
      .delete()
      .eq("segment", "admission")
      .in("chapter_id", legacyKeys);
    console.log(`[ai-cache] merged legacy packs into ${key} (${pool.length})`);
    return pool;
  } catch (err) {
    console.error("[ai-cache] legacy merge failed", err);
    return [];
  }
}

function pickRandom<T>(arr: T[], count: number): T[] {
  if (arr.length <= count) return arr.slice(0, count);
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy.slice(0, count);
}

/**
 * Draws `count` questions from the unified subject pool. Generates and APPENDS
 * to the pool only when it is short; existing questions are never discarded.
 */
export async function withSubjectPool<T extends McqLike>(
  admissionType: string,
  subject: string,
  count: number,
  fallbackSource: string,
  gen: () => Promise<T[]>,
): Promise<T[]> {
  const key = poolKey(admissionType, subject);
  const toOut = (rows: CachedMCQ[]): T[] =>
    pickRandom(rows, count).map(
      (c) =>
        ({
          question: c.question,
          options: c.options,
          correctAnswer: c.correct_answer,
          explanation: c.explanation,
          source: c.source,
        }) as unknown as T,
    );

  const legacyPool = await mergeLegacyIntoPool(admissionType, subject);
  // Chapter-wise banks belong to the same subject — mock tests and subject-wide
  // practice draw from every chapter bank of that subject too.
  const pool = dedupeMerge(legacyPool, await readChapterPools(admissionType, subject));

  if (pool.length >= count) {
    console.log(`[ai-cache] POOL HIT ${key} (${pool.length})`);
    return toOut(pool);
  }

  return dedupInflight(`pool:${key}`, async () => {
    const current = (await getCachedQuestions(key, "admission")) ?? [];
    if (current.length >= count) return toOut(current);
    console.log(`[ai-cache] POOL MISS ${key} (${current.length}/${count}) → Gemini`);
    const fresh = await gen();
    const mapped: CachedMCQ[] = fresh.map((q) => {
      const { source, explanation } = splitSource(q.explanation, fallbackSource);
      return {
        question: q.question,
        options: q.options,
        correct_answer: q.correctAnswer,
        explanation,
        source,
      };
    });
    const merged = dedupeMerge(current, mapped);
    if (merged.length > current.length) await upsertCachedQuestions(key, "admission", merged);
    if (merged.length === 0) return fresh;
    return toOut(merged);
  });
}

// ── Chapter-wise banks ────────────────────────────────────────────────────
/** Reads every chapter bank belonging to (admissionType, subject). */
export async function readChapterPools(
  admissionType: string,
  subject: string,
): Promise<CachedMCQ[]> {
  const prefix = `${poolKey(admissionType, subject)}:`;
  try {
    const { data, error } = await admin()
      .from("ai_question_cache")
      .select("chapter_id, questions_data")
      .eq("segment", "admission")
      .like("chapter_id", `${prefix}%`);
    if (error) {
      console.error("[ai-cache] chapter pools read error", error);
      return [];
    }
    let out: CachedMCQ[] = [];
    for (const row of data ?? []) {
      const arr = Array.isArray((row as any).questions_data)
        ? ((row as any).questions_data as CachedMCQ[])
        : [];
      out = dedupeMerge(out, arr);
    }
    return out;
  } catch (err) {
    console.error("[ai-cache] chapter pools read exception", err);
    return [];
  }
}

/**
 * Draws `count` questions from ONE chapter bank of a subject, generating and
 * appending only when that chapter bank is short.
 */
export async function withChapterPool<T extends McqLike>(
  admissionType: string,
  subject: string,
  chapterId: string,
  count: number,
  fallbackSource: string,
  gen: () => Promise<T[]>,
): Promise<T[]> {
  const key = chapterPoolKey(admissionType, subject, chapterId);
  const toOut = (rows: CachedMCQ[]): T[] =>
    pickRandom(rows, count).map(
      (c) =>
        ({
          question: c.question,
          options: c.options,
          correctAnswer: c.correct_answer,
          explanation: c.explanation,
          source: c.source,
        }) as unknown as T,
    );

  const existing = (await getCachedQuestions(key, "admission")) ?? [];
  if (existing.length >= count) {
    console.log(`[ai-cache] CHAPTER HIT ${key} (${existing.length})`);
    return toOut(existing);
  }

  return dedupInflight(`chapter:${key}`, async () => {
    const current = (await getCachedQuestions(key, "admission")) ?? [];
    if (current.length >= count) return toOut(current);
    console.log(`[ai-cache] CHAPTER MISS ${key} (${current.length}/${count}) → Gemini`);
    let mapped: CachedMCQ[] = [];
    try {
      const fresh = await gen();
      mapped = fresh.map((q) => {
        const { source, explanation } = splitSource(q.explanation, fallbackSource);
        return {
          question: q.question,
          options: q.options,
          correct_answer: q.correctAnswer,
          explanation,
          source,
        };
      });
    } catch (err) {
      console.error(`[ai-cache] chapter gen failed ${key}`, err);
    }
    const merged = dedupeMerge(current, mapped);
    if (merged.length > current.length) await upsertCachedQuestions(key, "admission", merged);
    if (merged.length >= count) return toOut(merged);

    // Last-resort fallback: borrow from the subject-wide bank so a practice
    // exam is never empty when a chapter bank is still being filled.
    const subjectPool = (await getCachedQuestions(poolKey(admissionType, subject), "admission")) ?? [];
    const filled = dedupeMerge(merged, pickRandom(subjectPool, Math.max(0, count - merged.length)));
    if (filled.length === 0) {
      console.error(`[ai-cache] CHAPTER EMPTY ${key} — no generated or pooled questions`);
    }
    return toOut(filled);
  });
}

// ── Live practice mode ────────────────────────────────────────────────────
// While a subject's bank is still small, PRACTICE exams always generate fresh
// questions straight from Gemini and append them to the cache. Once the whole
// subject bank crosses LIVE_POOL_THRESHOLD, practice starts serving from cache
// like mock tests do.
export const LIVE_POOL_THRESHOLD = 2500;

const toOutMapped = <T,>(rows: CachedMCQ[], count: number): T[] =>
  pickRandom(rows, count).map(
    (c) =>
      ({
        question: c.question,
        options: c.options,
        correctAnswer: c.correct_answer,
        explanation: c.explanation,
        source: c.source,
      }) as unknown as T,
  );

/** Total questions stored for a subject (subject bank + every chapter bank). */
export async function subjectBankSize(
  admissionType: string,
  subject: string,
): Promise<number> {
  const base = (await getCachedQuestions(poolKey(admissionType, subject), "admission")) ?? [];
  const chapters = await readChapterPools(admissionType, subject);
  return dedupeMerge(base, chapters).length;
}

/**
 * Practice-exam source. Generates fresh questions from AI and appends them to
 * `cacheKey`, unless the subject bank is already large enough to serve from cache.
 */
export async function withLivePractice<T extends McqLike>(
  admissionType: string,
  subject: string,
  cacheKey: string,
  count: number,
  fallbackSource: string,
  gen: () => Promise<T[]>,
): Promise<T[]> {
  const bankSize = await subjectBankSize(admissionType, subject);
  if (bankSize >= LIVE_POOL_THRESHOLD) {
    const cached = (await getCachedQuestions(cacheKey, "admission")) ?? [];
    const pool =
      cached.length >= count
        ? cached
        : dedupeMerge(cached, await readChapterPools(admissionType, subject));
    if (pool.length >= count) {
      console.log(`[ai-cache] LIVE→CACHE ${cacheKey} (bank ${bankSize})`);
      return toOutMapped<T>(pool, count);
    }
  }

  console.log(`[ai-cache] LIVE GEN ${cacheKey} (bank ${bankSize}/${LIVE_POOL_THRESHOLD})`);
  let fresh: T[] = [];
  try {
    fresh = await gen();
  } catch (err) {
    console.error(`[ai-cache] live gen failed ${cacheKey}`, err);
  }

  if (fresh.length > 0) {
    const mapped: CachedMCQ[] = fresh.map((q) => {
      const { source, explanation } = splitSource(q.explanation, fallbackSource);
      return {
        question: q.question,
        options: q.options,
        correct_answer: q.correctAnswer,
        explanation,
        source,
      };
    });
    const current = (await getCachedQuestions(cacheKey, "admission")) ?? [];
    const merged = dedupeMerge(current, mapped);
    if (merged.length > current.length) await upsertCachedQuestions(cacheKey, "admission", merged);
    return fresh;
  }

  // AI failed — fall back to whatever is cached so the exam is never empty.
  const cached = dedupeMerge(
    (await getCachedQuestions(cacheKey, "admission")) ?? [],
    await readChapterPools(admissionType, subject),
  );
  const withSubject = dedupeMerge(
    cached,
    (await getCachedQuestions(poolKey(admissionType, subject), "admission")) ?? [],
  );
  return toOutMapped<T>(withSubject, count);
}
