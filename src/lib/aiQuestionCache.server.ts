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
