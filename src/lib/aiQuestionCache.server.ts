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
