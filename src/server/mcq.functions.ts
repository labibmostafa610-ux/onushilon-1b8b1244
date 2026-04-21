// Server functions for the MCQ Question Bank.
// - extractMcqsFromPdf: render PDF pages to images, ask Lovable AI (Gemini Vision)
//   to extract MCQs in structured JSON, then insert as 'pending'.
// - getRandomMcqs: pull N random APPROVED questions for given chapter ids.
// - listMcqs / updateMcq / setMcqStatus / deleteMcq: admin moderation.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { z } from "zod";

// ---------- helpers ----------
async function assertAdmin(supabase: any, userId: string) {
  const { data, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error) throw new Error("Role check failed: " + error.message);
  if (!data) throw new Error("Admins only");
}

const MCQ_SYSTEM_PROMPT = `You are an expert at extracting multiple-choice questions (MCQs) from Bengali HSC textbooks (পদার্থবিজ্ঞান, রসায়ন, জীববিজ্ঞান, গণিত, বাংলা, ইংরেজি, ICT).

You will be given a PDF document. Extract EVERY fully-formed MCQ across ALL pages.

Rules:
1. Only extract MCQs that have a clear question stem and EXACTLY four options labeled (ক), (খ), (গ), (ঘ) — or i/ii/iii/iv, or A/B/C/D, or ১/২/৩/৪.
2. Skip partial questions, headings, paragraphs, worked examples, or anything that is not a complete MCQ.
3. Preserve the original Bengali script EXACTLY as printed — do NOT translate, transliterate, or paraphrase. Keep মাত্রা, যুক্তাক্ষর, এবং গাণিতিক চিহ্ন intact.
4. **Correct answer**: Look for "উত্তর", "সঠিক উত্তর", "Ans", "Answer", or an answer key. Map to correctIndex (0=ক, 1=খ, 2=গ, 3=ঘ). If absolutely no answer is visible, set correctIndex to 0.
5. **Explanation (CRITICAL)**: For each question, look for an explanation block introduced by "ব্যাখ্যা", "ব্যাখ্যাঃ", "সমাধান", "Solution", or "Explanation" — usually appearing right after the answer. Capture the FULL explanation text verbatim (including formulas and step-by-step working) and put it in the "explanation" field. If no explanation is present for a question, set explanation to null.
6. **Diagrams / Images (CRITICAL for Physics, Chemistry, Math, Biology)**: If a question has an associated diagram, figure, circuit, vector arrows, graph, geometric shape, chemical structure, or any visual element that the student must look at to answer, write a detailed Bengali "imageDescription" so a student who cannot see the picture can still visualise the problem. Describe: type of figure, labels (e.g. A, B, θ, F, v), arrows and their directions, axes, angles, circuit components, geometry, and any numerical values shown in the picture. Be specific — e.g. "একটি সমকোণী ত্রিভুজ ABC যেখানে কোণ B = 90°, AB = 3 সেমি, BC = 4 সেমি" or "একটি ভেক্টর চিত্র, x-অক্ষের সাথে 30° কোণে F = 10N বল প্রয়োগ করা হয়েছে।". If the question has NO diagram, set imageDescription to null. NEVER invent a diagram that isn't there.
7. Keep options concise — STRIP leading labels like "(ক)", "ক)", "ক।", "i.", "A)" from each option string.
8. Return ALL questions found in one tool call. If no MCQs are present, return an empty list.`;

// ---------- extract from PDF (background job pattern) ----------
// Cloudflare Workers have a hard request timeout. Gemini PDF extraction can
// easily exceed it, so we:
//   1. startMcqExtraction() -> creates a job row, kicks off processing via
//      waitUntil(), returns the jobId immediately.
//   2. The background task downloads the PDF, calls Gemini, inserts MCQs,
//      and updates the job row with progress / final state.
//   3. Client polls getExtractionJob(jobId) every few seconds to render
//      progress and show the final result.
const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20 MB hard cap

async function runExtractionInBackground(params: {
  jobId: string;
  storagePath: string;
  subjectId: string;
  paperId: string;
  chapterId: string;
  userId: string;
}) {
  const { jobId, storagePath, subjectId, paperId, chapterId, userId } = params;
  const apiKey = process.env.LOVABLE_API_KEY;

  async function fail(message: string) {
    console.error(`[extraction job ${jobId}]`, message);
    await supabaseAdmin
      .from("mcq_extraction_jobs")
      .update({ status: "failed", error_message: message, finished_at: new Date().toISOString() })
      .eq("id", jobId);
  }

  try {
    if (!apiKey) return await fail("LOVABLE_API_KEY not configured");

    await supabaseAdmin
      .from("mcq_extraction_jobs")
      .update({ status: "processing", started_at: new Date().toISOString() })
      .eq("id", jobId);

    const { data: file, error: dlErr } = await supabaseAdmin.storage
      .from("mcq-sources")
      .download(storagePath);
    if (dlErr || !file) return await fail("Failed to download PDF: " + (dlErr?.message ?? "no file"));

    const pdfBuf = new Uint8Array(await file.arrayBuffer());
    if (pdfBuf.byteLength > MAX_PDF_BYTES) {
      return await fail(
        `PDF too large (${(pdfBuf.byteLength / 1024 / 1024).toFixed(1)} MB). Max 20 MB.`,
      );
    }

    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < pdfBuf.length; i += chunkSize) {
      binary += String.fromCharCode.apply(
        null,
        Array.from(pdfBuf.subarray(i, i + chunkSize)) as any,
      );
    }
    const base64 = btoa(binary);
    const dataUrl = `data:application/pdf;base64,${base64}`;

    const aiBody = JSON.stringify({
      model: "google/gemini-2.5-pro",
      messages: [
        { role: "system", content: MCQ_SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Extract every MCQ from this PDF. For each question, also capture the ব্যাখ্যা (explanation) text if printed.",
            },
            { type: "file", file: { filename: "source.pdf", file_data: dataUrl } },
          ],
        },
      ],
      tools: [
        {
          type: "function",
          function: {
            name: "save_mcqs",
            description: "Save the list of extracted MCQs.",
            parameters: {
              type: "object",
              properties: {
                questions: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      question: { type: "string" },
                      options: {
                        type: "array",
                        items: { type: "string" },
                        minItems: 4,
                        maxItems: 4,
                      },
                      correctIndex: { type: "integer", minimum: 0, maximum: 3 },
                      explanation: { type: "string" },
                      imageDescription: {
                        type: "string",
                        description:
                          "Detailed Bengali description of any diagram/figure attached to this question, so a student can visualise it. Null if no diagram.",
                      },
                      sourcePage: { type: "integer", minimum: 1 },
                    },
                    required: ["question", "options", "correctIndex"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["questions"],
              additionalProperties: false,
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "save_mcqs" } },
    });

    // Retry on transient upstream errors (502/503/504/overloaded). Gemini frequently
    // returns 503 when the model is temporarily overloaded — a short backoff usually
    // succeeds. We surface the "retrying" state into the job row so the UI can show
    // it instead of a raw HTML error blob.
    const MAX_ATTEMPTS = 4;
    const BACKOFFS_MS = [4000, 10000, 20000, 30000];
    let aiResp: Response | null = null;
    let lastErrText = "";
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: aiBody,
      });

      if (aiResp.ok) break;

      lastErrText = await aiResp.text().catch(() => "");
      console.error(
        `[extraction job ${jobId}] AI HTTP ${aiResp.status} (attempt ${attempt}/${MAX_ATTEMPTS}):`,
        lastErrText.slice(0, 500),
      );

      // Non-retryable
      if (aiResp.status === 429)
        return await fail("AI rate limit hit. Please wait a minute and try again.");
      if (aiResp.status === 402)
        return await fail("Lovable AI credits exhausted. Add credits in Settings → Workspace → Usage.");
      if (aiResp.status < 500 && aiResp.status !== 408)
        return await fail(`AI extraction failed (${aiResp.status}). Try a smaller PDF.`);

      // Retryable (5xx / 408). Surface status in the job row so the UI shows
      // "Retrying… server is busy" instead of the user thinking it crashed.
      if (attempt < MAX_ATTEMPTS) {
        const wait = BACKOFFS_MS[attempt - 1];
        await supabaseAdmin
          .from("mcq_extraction_jobs")
          .update({
            error_message: `Gemini server busy (HTTP ${aiResp.status}). Retrying in ${Math.round(wait / 1000)}s… (attempt ${attempt + 1}/${MAX_ATTEMPTS})`,
          })
          .eq("id", jobId);
        await new Promise((r) => setTimeout(r, wait));
      }
    }

    if (!aiResp || !aiResp.ok) {
      return await fail(
        `Gemini is overloaded right now (HTTP ${aiResp?.status ?? "?"}) after ${MAX_ATTEMPTS} retries. Please wait a few minutes and try again, or upload a smaller PDF.`,
      );
    }

    // Clear the transient "retrying" message now that we have a successful response.
    await supabaseAdmin
      .from("mcq_extraction_jobs")
      .update({ error_message: null })
      .eq("id", jobId);

    // Read body as text first so we can log it on parse failure.
    const rawBody = await aiResp.text();
    if (!rawBody || rawBody.trim().length === 0) {
      console.error(`[extraction job ${jobId}] AI returned empty body`);
      return await fail("AI returned an empty response. The PDF may be too large or unreadable. Try a smaller file.");
    }

    let aiJson: any;
    try {
      aiJson = JSON.parse(rawBody);
    } catch (e: any) {
      console.error(
        `[extraction job ${jobId}] Failed to parse AI envelope JSON. Raw (first 2KB):`,
        rawBody.slice(0, 2000),
      );
      return await fail(
        "AI response was not valid JSON. This usually means the upstream model timed out or returned a partial stream. Try again.",
      );
    }

    const choice = aiJson?.choices?.[0];
    const toolCall = choice?.message?.tool_calls?.[0];
    const finishReason = choice?.finish_reason;

    let parsed: {
      questions: Array<{
        question: string;
        options: string[];
        correctIndex: number;
        explanation?: string;
        imageDescription?: string | null;
        sourcePage?: number;
      }>;
    } = { questions: [] };

    if (!toolCall) {
      console.error(
        `[extraction job ${jobId}] No tool_call in response. finish_reason=${finishReason}. Message:`,
        JSON.stringify(choice?.message ?? aiJson).slice(0, 2000),
      );
      const reason =
        finishReason === "length"
          ? "The model hit its output token limit before finishing. Split the PDF into smaller files."
          : "The AI did not return any structured questions. The PDF may not contain recognisable MCQs.";
      return await fail(reason);
    }

    const rawArgs: string = toolCall?.function?.arguments ?? "";
    try {
      // Strip accidental markdown fences (```json ... ```) just in case.
      const cleaned = rawArgs
        .replace(/^\s*```(?:json)?\s*/i, "")
        .replace(/\s*```\s*$/i, "")
        .trim();
      parsed = JSON.parse(cleaned);
    } catch (e: any) {
      console.error(
        `[extraction job ${jobId}] Failed to parse tool_call arguments. Raw (first 4KB):`,
        rawArgs.slice(0, 4000),
      );
      return await fail(
        "AI returned malformed structured output (likely truncated). Try a smaller PDF or upload again.",
      );
    }

    if (!parsed || !Array.isArray(parsed.questions)) {
      console.error(
        `[extraction job ${jobId}] Parsed tool args missing 'questions' array. Got:`,
        JSON.stringify(parsed).slice(0, 1000),
      );
      return await fail("AI output did not include a questions array. Try again.");
    }

    const qs = parsed.questions ?? [];
    const rows = qs
      .filter((q) => q.question && Array.isArray(q.options) && q.options.length === 4)
      .map((q) => ({
        subject_id: subjectId,
        paper_id: paperId,
        chapter_id: chapterId,
        question: q.question.trim(),
        option_a: String(q.options[0]).trim(),
        option_b: String(q.options[1]).trim(),
        option_c: String(q.options[2]).trim(),
        option_d: String(q.options[3]).trim(),
        correct_index: Math.max(0, Math.min(3, Number(q.correctIndex) || 0)),
        explanation: q.explanation && q.explanation.trim() ? q.explanation.trim() : null,
        image_description:
          q.imageDescription && String(q.imageDescription).trim()
            ? String(q.imageDescription).trim()
            : null,
        status: "pending" as const,
        source_pdf: storagePath,
        source_page: q.sourcePage ?? null,
        created_by: userId,
      }));

    let totalInserted = 0;
    if (rows.length > 0) {
      // Insert in small batches and update progress after each batch so the
      // upload UI's progress bar advances in real time while polling.
      const BATCH = 25;
      for (let i = 0; i < rows.length; i += BATCH) {
        const slice = rows.slice(i, i + BATCH);
        const { error: insErr } = await supabaseAdmin.from("mcq_questions").insert(slice);
        if (insErr) return await fail("Database insert failed: " + insErr.message);
        totalInserted += slice.length;
        await supabaseAdmin
          .from("mcq_extraction_jobs")
          .update({ inserted_count: totalInserted })
          .eq("id", jobId);
      }
    }

    await supabaseAdmin
      .from("mcq_extraction_jobs")
      .update({
        status: "completed",
        inserted_count: totalInserted,
        finished_at: new Date().toISOString(),
      })
      .eq("id", jobId);
  } catch (e: any) {
    await fail(e?.message ?? "Unknown error during extraction");
  }
}

export const startMcqExtraction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        storagePath: z.string().min(1),
        subjectId: z.string().min(1),
        paperId: z.string().min(1),
        chapterId: z.string().min(1),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    await assertAdmin(supabase, userId);

    const { data: job, error } = await supabaseAdmin
      .from("mcq_extraction_jobs")
      .insert({
        storage_path: data.storagePath,
        subject_id: data.subjectId,
        paper_id: data.paperId,
        chapter_id: data.chapterId,
        status: "queued",
        created_by: userId,
      })
      .select("id")
      .single();
    if (error || !job) throw new Error("Failed to create job: " + (error?.message ?? ""));

    // Run extraction synchronously inside this request. Cloudflare Workers
    // allow long fetch subrequests (Gemini PDF extraction usually takes
    // 30–120 s), and the request stays open as long as we are awaiting work.
    // The job row still tracks intermediate status, so if the client
    // disconnects mid-flight the polling UI will catch the final state on
    // the next poll.
    await runExtractionInBackground({
      jobId: job.id,
      storagePath: data.storagePath,
      subjectId: data.subjectId,
      paperId: data.paperId,
      chapterId: data.chapterId,
      userId,
    });

    return { jobId: job.id };
  });

export const getExtractionJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ jobId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    await assertAdmin(supabase, userId);
    const { data: job, error } = await supabaseAdmin
      .from("mcq_extraction_jobs")
      .select("id, status, inserted_count, error_message, started_at, finished_at, created_at")
      .eq("id", data.jobId)
      .single();
    if (error || !job) throw new Error("Job not found");
    return { job };
  });

// ---------- getRandomMcqs ----------
export const getRandomMcqs = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        chapterIds: z.array(z.string()).min(1),
        count: z.number().int().min(1).max(100),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    // Use admin client so we can call the SECURITY DEFINER RPC even for
    // anonymous-context server calls. The RPC only ever returns 'approved' rows.
    const { data: rows, error } = await supabaseAdmin.rpc("get_random_mcqs", {
      _chapter_ids: data.chapterIds,
      _count: data.count,
    });
    if (error) throw new Error("Random MCQ fetch failed: " + error.message);
    return { questions: rows ?? [] };
  });

// ---------- listMcqs (admin) ----------
export const listMcqs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        subjectId: z.string().optional(),
        paperId: z.string().optional(),
        chapterId: z.string().optional(),
        status: z.enum(["pending", "approved", "rejected", "all"]).default("all"),
        limit: z.number().int().min(1).max(500).default(200),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    await assertAdmin(supabase, userId);

    let q = supabaseAdmin.from("mcq_questions").select("*").order("created_at", { ascending: false }).limit(data.limit);
    if (data.subjectId) q = q.eq("subject_id", data.subjectId);
    if (data.paperId) q = q.eq("paper_id", data.paperId);
    if (data.chapterId) q = q.eq("chapter_id", data.chapterId);
    if (data.status !== "all") q = q.eq("status", data.status);

    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return { questions: rows ?? [] };
  });

// ---------- updateMcq (admin) ----------
export const updateMcq = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        question: z.string().min(1).max(2000),
        option_a: z.string().min(1).max(500),
        option_b: z.string().min(1).max(500),
        option_c: z.string().min(1).max(500),
        option_d: z.string().min(1).max(500),
        correct_index: z.number().int().min(0).max(3),
        explanation: z.string().max(2000).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    await assertAdmin(supabase, userId);
    const { id, ...patch } = data;
    const { error } = await supabaseAdmin.from("mcq_questions").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- setMcqStatus (admin) ----------
export const setMcqStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        ids: z.array(z.string().uuid()).min(1),
        status: z.enum(["pending", "approved", "rejected"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    await assertAdmin(supabase, userId);
    const { error } = await supabaseAdmin
      .from("mcq_questions")
      .update({ status: data.status })
      .in("id", data.ids);
    if (error) throw new Error(error.message);
    return { ok: true, count: data.ids.length };
  });

// ---------- deleteMcq (admin) ----------
export const deleteMcq = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    await assertAdmin(supabase, userId);
    const { error } = await supabaseAdmin.from("mcq_questions").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- chapter stats (admin dashboard) ----------
export const getChapterStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as any;
    await assertAdmin(supabase, userId);
    const { data, error } = await supabaseAdmin.rpc("get_mcq_chapter_stats");
    if (error) throw new Error(error.message);
    return { stats: data ?? [] };
  });
