// ── Server-side "Bulk AI Generation Engine" ──────────────────────────────
// Runs entirely on the server: the admin only kicks it off. Progress lives in
// the personal Supabase table `ai_seeding_status`, so the browser can be
// closed at any time and the run keeps going / can be resumed.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { callGeminiJSON, parseGeminiMcqJson } from "./gemini.server";
import { splitSource, type CachedMCQ } from "./aiQuestionCache.server";

const PERSONAL_URL = "https://mnsehcbusmbhpxvpwoqd.supabase.co";

const MAX_ATTEMPTS_PER_ITEM = 3;
/** One small Gemini call per request keeps every serverless invocation bounded. */
const BATCH_SIZE = 10;

export const ENGINEERING_SUBJECTS = ["পদার্থবিজ্ঞান", "রসায়ন", "উচ্চতর গণিত", "জীববিজ্ঞান"];

export type SeedingMode = "skip" | "append" | "overwrite";

export interface QueueItem {
  key: string;
  subject: string;
  count: number;
  kind: "practice" | "mock";
  state: "pending" | "done" | "failed";
  attempts: number;
}

export interface SeedingRun {
  id: string;
  segment: string;
  sub_segment: string;
  status: "running" | "completed" | "stopped" | "failed";
  total_items: number;
  done_items: number;
  failed_items: number;
  current_item: string | null;
  queue: QueueItem[];
  logs: string[];
  last_error: string | null;
  started_at: string;
  updated_at: string;
  finished_at: string | null;
}

let _client: SupabaseClient | null = null;
export function seedingAdmin(): SupabaseClient {
  if (_client) return _client;
  const key = process.env.PERSONAL_SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Missing PERSONAL_SUPABASE_SERVICE_ROLE_KEY");
  _client = createClient(PERSONAL_URL, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  return _client;
}

// ── Queue building ────────────────────────────────────────────────────────
/** Base target per unified subject pool; append mode grows it each pass. */
const POOL_TARGET = 75;

export async function buildEngineeringQueue(mode: SeedingMode = "skip"): Promise<QueueItem[]> {
  // Fold any legacy practice:/mock: packs into the unified pool first.
  const { mergeLegacyIntoPool, poolKey } = await import("./aiQuestionCache.server");
  for (const subject of ENGINEERING_SUBJECTS) {
    await mergeLegacyIntoPool("engineering", subject);
  }

  const wanted: Array<Omit<QueueItem, "state" | "attempts">> = ENGINEERING_SUBJECTS.map((subject) => ({
    key: poolKey("engineering", subject),
    subject,
    count: POOL_TARGET,
    kind: "practice" as const,
  }));
  const keys = wanted.map((w) => w.key);

  if (mode === "overwrite") {
    // Force regenerate: drop the existing packs so every item starts empty.
    const { error } = await seedingAdmin()
      .from("ai_question_cache")
      .delete()
      .eq("segment", "admission")
      .in("chapter_id", keys);
    if (error) throw new Error(`Cache clear failed: ${error.message}`);
    return wanted.map((w) => ({ ...w, state: "pending" as const, attempts: 0 }));
  }

  const { data } = await seedingAdmin()
    .from("ai_question_cache")
    .select("chapter_id, questions_data")
    .eq("segment", "admission")
    .in("chapter_id", keys);
  const have = new Map<string, number>();
  (data ?? []).forEach((r: any) =>
    have.set(r.chapter_id, Array.isArray(r.questions_data) ? r.questions_data.length : 0),
  );

  if (mode === "append") {
    // Unlimited pool: every pack grows beyond whatever it already holds.
    return wanted.map((w) => ({
      ...w,
      count: (have.get(w.key) ?? 0) + w.count,
      state: "pending" as const,
      attempts: 0,
    }));
  }

  // skip: only packs that are still short of their target.
  return wanted
    .filter((w) => (have.get(w.key) ?? 0) < w.count)
    .map((w) => ({ ...w, state: "pending" as const, attempts: 0 }));
}


// ── Strict "Engineering Standard" Gemini prompt ───────────────────────────
function engineeringSystem(subject: string, count: number): string {
  return `
You are the ENGINEERING ADMISSION question engine of the 'Onushilon' platform.
SEGMENT: Admission · SUB-SEGMENT: Engineering Standard (BUET, RUET, KUET, CUET, IUT, MIST).

ABSOLUTE RULES:
1. The MCQs must be highly analytical, advanced, conceptual, and mathematically rigorous, accurately matching the standard of BUET, RUET, KUET, CUET, and IUT admission tests. Do not generate simple memory-based or textbook-direct questions.
2. Each question must contain exactly 4 distinct, highly plausible options with precise mathematical/numerical setups where applicable.
3. The "explanation" field must contain the core mathematical shortcut or formula used, but must be kept strictly under 2 sentences to minimize token size and optimize transmission speed.
4. Subject: ${subject}. Distribute the ${count} questions across the high-yield chapters of this subject as they appear in real engineering admission papers.
5. Output language must be Bengali script. ALL mathematics must be written as valid KaTeX LaTeX: inline math inside single $...$ and display math inside $$...$$. Use proper commands (\\frac{a}{b}, \\sqrt{x}, \\vec{A}, \\lambda, \\epsilon_0, \\kappa, \\text{Hz}). Never write bare LaTeX outside $...$ and never leave a $ unclosed.
6. JSON SAFETY: since the output is JSON, every LaTeX backslash MUST be escaped as a double backslash (write "\\\\frac{1}{2}" in the JSON string so it decodes to \\frac{1}{2}). Never emit raw control characters or unescaped backslashes.
7. Provide EXACTLY ${count} questions. "correctAnswer" must match one option verbatim and be unambiguously correct per the official NCTB HSC textbook. Zero hallucinated facts, formulas, or constants.
`.trim();
}

interface RawMCQ {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

function validate(item: unknown): RawMCQ | null {
  const o = item as any;
  if (!o || typeof o.question !== "string" || typeof o.correctAnswer !== "string") return null;
  if (!Array.isArray(o.options)) return null;
  const options = o.options.filter((x: unknown) => typeof x === "string").slice(0, 4);
  if (options.length !== 4) return null;
  if (!options.includes(o.correctAnswer)) return null;
  return {
    question: o.question,
    options,
    correctAnswer: o.correctAnswer,
    explanation: typeof o.explanation === "string" ? o.explanation : "",
  };
}


async function generateEngineeringBatch(subject: string, count: number): Promise<RawMCQ[]> {
  const text = await callGeminiJSON({
    system: engineeringSystem(subject, count),
    prompt: `Produce EXACTLY ${count} engineering-admission-standard MCQs.
Return ONLY a raw JSON array (no markdown fences, no prose):
[{"question": string, "options": [string, string, string, string], "correctAnswer": string, "explanation": string}]`,
    maxOutputTokens: Math.min(12288, Math.max(4096, count * 850)),
    temperature: 0.35,
    timeoutMs: 45_000,
    traceChapterId: `seed:engineering:${subject}:${count}`,
  });
  return parseGeminiMcqJson<RawMCQ>(text, validate);
}

// ── Status helpers ────────────────────────────────────────────────────────
export async function readRun(id: string): Promise<SeedingRun | null> {
  const { data, error } = await seedingAdmin()
    .from("ai_seeding_status")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as SeedingRun | null) ?? null;
}

export async function latestRun(subSegment: string): Promise<SeedingRun | null> {
  const { data, error } = await seedingAdmin()
    .from("ai_seeding_status")
    .select("*")
    .eq("sub_segment", subSegment)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as SeedingRun | null) ?? null;
}

async function patchRun(id: string, patch: Record<string, unknown>) {
  const { error } = await seedingAdmin()
    .from("ai_seeding_status")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(`Status update failed: ${error.message}`);
}

function pushLog(logs: string[], line: string): string[] {
  const stamped = `${new Date().toISOString().slice(11, 19)} · ${line}`;
  console.log(`[seed] ${line}`);
  return [...logs, stamped].slice(-60);
}

async function readCachedPack(key: string): Promise<CachedMCQ[]> {
  const { data, error } = await seedingAdmin()
    .from("ai_question_cache")
    .select("questions_data")
    .eq("chapter_id", key)
    .eq("segment", "admission")
    .maybeSingle();
  if (error) throw new Error(`Cache read failed: ${error.message}`);
  return Array.isArray(data?.questions_data) ? (data.questions_data as CachedMCQ[]) : [];
}

async function saveCachedPack(key: string, questions: CachedMCQ[]): Promise<number> {
  const { error } = await seedingAdmin().from("ai_question_cache").upsert(
    {
      chapter_id: key,
      segment: "admission",
      questions_data: questions,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "chapter_id,segment" },
  );
  if (error) throw new Error(`Cache write failed: ${error.message}`);
  const saved = await readCachedPack(key);
  if (saved.length !== questions.length) {
    throw new Error(`Cache verification failed: expected ${questions.length}, found ${saved.length}`);
  }
  return saved.length;
}

function appendUnique(existing: CachedMCQ[], fresh: CachedMCQ[], limit: number): CachedMCQ[] {
  const seen = new Set(existing.map((q) => q.question.trim().toLocaleLowerCase()));
  const merged = [...existing];
  for (const question of fresh) {
    const key = question.question.trim().toLocaleLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(question);
    if (merged.length >= limit) break;
  }
  return merged;
}

// ── Request-safe engine step ──────────────────────────────────────────────
/** Processes one small Gemini chunk and persists it before returning. */
export async function runSeedingTick(
  runId: string,
  _origin?: string,
  _opts: { maxItems?: number; redispatch?: boolean } = {},
): Promise<void> {
  let run = await readRun(runId);
  if (!run) return;
  if (run.status !== "running") return;

  if (!process.env.GEMINI_API_KEY) {
    const msg = "GEMINI_API_KEY secret is missing on the server — seeding cannot call Gemini.";
    console.error("[seed]", msg);
    await patchRun(runId, {
      status: "failed",
      last_error: msg,
      current_item: null,
      finished_at: new Date().toISOString(),
      logs: pushLog(run.logs ?? [], `⛔ ${msg}`),
    });
    return;
  }


  let queue = (run.queue ?? []) as QueueItem[];
  let logs = run.logs ?? [];
  let done = run.done_items ?? 0;
  let failed = run.failed_items ?? 0;
  const fresh = await readRun(runId);
  if (!fresh || fresh.status !== "running") return;
  run = fresh;
  queue = (run.queue ?? []) as QueueItem[];
  logs = run.logs ?? logs;
  done = run.done_items ?? done;
  failed = run.failed_items ?? failed;

  const idx = queue.findIndex((q) => q.state === "pending");
  if (idx === -1) {
    await patchRun(runId, {
      status: "completed",
      current_item: null,
      finished_at: new Date().toISOString(),
      logs: pushLog(logs, "🏁 সব চ্যাপ্টার শেষ"),
    });
    return;
  }
  const item = queue[idx];
  logs = pushLog(logs, `চাঙ্ক শুরু: ${item.key}`);
  await patchRun(runId, { current_item: item.key, logs, queue });

  try {
      const existing = await readCachedPack(item.key);
      const need = Math.min(BATCH_SIZE, Math.max(0, item.count - existing.length));
      if (need === 0) {
        queue = queue.map((q, i) => (i === idx ? { ...q, state: "done" as const } : q));
        done++;
        logs = pushLog(logs, `✅ আগে থেকেই সম্পূর্ণ: ${item.key} — ${existing.length}টি`);
        await patchRun(runId, { queue, logs, done_items: done, current_item: null, last_error: null });
      } else {
        const batch = await generateEngineeringBatch(item.subject, need);
        if (batch.length === 0) throw new Error("Gemini কোনো বৈধ প্রশ্ন দেয়নি");
        const toCache: CachedMCQ[] = batch.map((q) => {
        const { source, explanation } = splitSource(q.explanation, "Engineering Standard");
        return {
          question: q.question,
          options: q.options,
          correct_answer: q.correctAnswer,
          explanation,
          source,
        };
      });
        const merged = appendUnique(existing, toCache, item.count);
        if (merged.length <= existing.length) throw new Error("Gemini শুধু duplicate/invalid প্রশ্ন দিয়েছে");
        const saved = await saveCachedPack(item.key, merged);
        const complete = saved >= item.count;
        queue = queue.map((q, i) =>
          i === idx
            ? { ...q, state: complete ? ("done" as const) : ("pending" as const), attempts: 0 }
            : q,
        );
        if (complete) done++;
        logs = pushLog(logs, `${complete ? "✅ সম্পূর্ণ" : "↻ সংরক্ষিত"}: ${item.key} — ${saved}/${item.count}`);
        await patchRun(runId, {
          queue,
          logs,
          done_items: done,
          current_item: null,
          last_error: null,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const attempts = item.attempts + 1;
      const retry = attempts < MAX_ATTEMPTS_PER_ITEM;
      queue = queue.map((q, i) =>
        i === idx
          ? { ...q, attempts, state: retry ? ("pending" as const) : ("failed" as const) }
          : q,
      );
      if (!retry) failed++;
      logs = pushLog(logs, `⚠️ ${item.key} ব্যর্থ (${msg.slice(0, 140)})${retry ? " — পরে আবার" : ""}`);
      await patchRun(runId, {
        queue,
        logs,
        failed_items: failed,
        last_error: msg.slice(0, 400),
        current_item: null,
      });
      if (retry) {
        // Push the retry to the back of the queue so other chapters progress.
        const [retryItem] = queue.splice(idx, 1);
        queue.push(retryItem);
      }
    }

  const remaining = queue.some((q) => q.state === "pending");
  if (!remaining) {
    await patchRun(runId, {
      queue,
      logs: pushLog(logs, "🏁 সব চ্যাপ্টার শেষ"),
      status: "completed",
      current_item: null,
      finished_at: new Date().toISOString(),
    });
    return;
  }

  await patchRun(runId, { queue, logs });
}

/**
 * Fires a fresh serverless invocation of the engine. The request is *issued*
 * (awaited up to the point the worker accepts it) so a serverless environment
 * cannot cancel it before it leaves; the response body is not awaited.
 * Any failure is written into the run row so the admin UI can show it.
 */
export async function dispatchTick(runId: string, origin: string): Promise<void> {
  const token = process.env.PERSONAL_SUPABASE_SERVICE_ROLE_KEY;
  if (!token) {
    console.error("[seed] dispatch skipped — PERSONAL_SUPABASE_SERVICE_ROLE_KEY missing");
    await patchRun(runId, { last_error: "Server misconfigured: seeding token missing" });
    return;
  }
  const url = `${origin}/api/public/ai-seed-tick`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-seed-token": token },
      body: JSON.stringify({ runId, origin }),
    });
    if (!res.ok) {
      const msg = `Tick dispatch failed (${res.status}) → ${url}`;
      console.error("[seed]", msg);
      await patchRun(runId, { last_error: msg });
    }
  } catch (err) {
    const msg = `Tick dispatch error → ${url}: ${err instanceof Error ? err.message : String(err)}`;
    console.error("[seed]", msg);
    await patchRun(runId, { last_error: msg });
  }
}

/** Diagnostic: generate + save ONE small pack synchronously and report back. */
export async function runSingleTestItem(subject = ENGINEERING_SUBJECTS[0]!, count = 5) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY secret is missing on the server — Gemini cannot be called.");
  }
  if (!process.env.PERSONAL_SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("PERSONAL_SUPABASE_SERVICE_ROLE_KEY is missing on the server.");
  }
  const key = `test:engineering:${subject}`;
  const startedAt = Date.now();
  const batch = await generateEngineeringBatch(subject, count);
  if (batch.length === 0) throw new Error("Gemini কোনো বৈধ প্রশ্ন দেয়নি (parsing failed)");
  const toCache: CachedMCQ[] = batch.slice(0, count).map((q) => {
    const { source, explanation } = splitSource(q.explanation, "Engineering Standard");
    return {
      question: q.question,
      options: q.options,
      correct_answer: q.correctAnswer,
      explanation,
      source,
    };
  });
  await saveCachedPack(key, toCache);
  const { data, error } = await seedingAdmin()
    .from("ai_question_cache")
    .select("questions_data")
    .eq("chapter_id", key)
    .eq("segment", "admission")
    .maybeSingle();
  if (error) throw new Error(`Cache verify failed: ${error.message}`);
  const saved = Array.isArray(data?.questions_data) ? data!.questions_data.length : 0;
  return { subject, requested: count, generated: batch.length, saved, elapsedMs: Date.now() - startedAt, cacheKey: key };
}

