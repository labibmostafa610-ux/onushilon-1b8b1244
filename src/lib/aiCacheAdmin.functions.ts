// Admin-only server functions for browsing / clearing the AI question cache.
// Uses the personal Supabase project (service role) for reads/writes and
// gates every call by verifying the caller has the `admin` role in that
// project via `requirePersonalSupabaseAuth`.
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requirePersonalSupabaseAuth } from "@/integrations/supabase/personal-auth-middleware";

const PERSONAL_URL = "https://mnsehcbusmbhpxvpwoqd.supabase.co";

function adminClient() {
  const key = process.env.PERSONAL_SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Missing PERSONAL_SUPABASE_SERVICE_ROLE_KEY");
  return createClient(PERSONAL_URL, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
}

async function assertAdmin(personalSupabase: any, userId: string) {
  const { data, error } = await personalSupabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error) throw new Error(`Role check failed: ${error.message}`);
  if (!data) throw new Response("Forbidden: admin role required", { status: 403 });
}

export interface AiCacheRow {
  chapter_id: string;
  segment: string;
  question_count: number;
  updated_at: string | null;
}

export const listAiCache = createServerFn({ method: "GET" })
  .middleware([requirePersonalSupabaseAuth])
  .handler(async ({ context }): Promise<AiCacheRow[]> => {
    await assertAdmin(context.personalSupabase, context.userId);
    const admin = adminClient();
    const { data, error } = await admin
      .from("ai_question_cache")
      .select("chapter_id, segment, questions_data, updated_at")
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((r: any) => ({
      chapter_id: r.chapter_id,
      segment: r.segment,
      question_count: Array.isArray(r.questions_data) ? r.questions_data.length : 0,
      updated_at: r.updated_at,
    }));
  });

const RowKey = z.object({
  chapter_id: z.string().min(1).max(300),
  segment: z.string().min(1).max(40),
});

export interface CachedRowDetail {
  chapter_id: string;
  segment: string;
  updated_at: string | null;
  questions: Array<{
    question: string;
    options: string[];
    correct_answer: string;
    explanation: string;
    source: string;
  }>;
}

export const getAiCacheRow = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) => RowKey.parse(input))
  .handler(async ({ context, data }): Promise<CachedRowDetail | null> => {
    await assertAdmin(context.personalSupabase, context.userId);
    const admin = adminClient();
    const { data: row, error } = await admin
      .from("ai_question_cache")
      .select("chapter_id, segment, questions_data, updated_at")
      .eq("chapter_id", data.chapter_id)
      .eq("segment", data.segment)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;
    return {
      chapter_id: row.chapter_id as string,
      segment: row.segment as string,
      updated_at: row.updated_at as string | null,
      questions: Array.isArray(row.questions_data) ? (row.questions_data as CachedRowDetail["questions"]) : [],
    };
  });

export const deleteAiCacheRow = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) => RowKey.parse(input))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    await assertAdmin(context.personalSupabase, context.userId);
    const admin = adminClient();
    const { error } = await admin
      .from("ai_question_cache")
      .delete()
      .eq("chapter_id", data.chapter_id)
      .eq("segment", data.segment);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Folds every legacy `practice:*` / `mock:*` admission pack into the unified
 * `pool:*` bank for its subject and deletes the old rows.
 */
export const mergeAdmissionPools = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .handler(async ({ context }): Promise<{ merged: number }> => {
    await assertAdmin(context.personalSupabase, context.userId);
    const admin = adminClient();
    const { data, error } = await admin
      .from("ai_question_cache")
      .select("chapter_id")
      .eq("segment", "admission");
    if (error) throw new Error(error.message);
    const pairs = new Set<string>();
    (data ?? []).forEach((r: any) => {
      const [kind, type, ...rest] = String(r.chapter_id).split(":");
      if (kind !== "practice" && kind !== "mock") return;
      if (!type || rest.length === 0) return;
      pairs.add(`${type}::${rest.join(":")}`);
    });
    if (pairs.size === 0) return { merged: 0 };
    const { mergeLegacyIntoPool } = await import("./aiQuestionCache.server");
    for (const p of pairs) {
      const [type, subject] = p.split("::");
      await mergeLegacyIntoPool(type!, subject!);
    }
    return { merged: pairs.size };
  });
