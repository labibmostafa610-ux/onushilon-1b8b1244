// Server functions for the MCQ Question Bank.
// - extractMcqsFromPdf: render PDF pages to images, ask Lovable AI (Gemini Vision)
//   to extract MCQs in structured JSON, then insert as 'pending'.
// - getRandomMcqs: pull N random APPROVED questions for given chapter ids.
// - listMcqs / updateMcq / setMcqStatus / deleteMcq: admin moderation.
import { createServerFn } from "@tanstack/react-start";
import { requirePersonalSupabaseAuth } from "@/integrations/supabase/personal-auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { PDFDocument } from "pdf-lib";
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

const MCQ_SYSTEM_PROMPT = `You are a **Physics & HSC MCQ expert**. Your job is to extract multiple-choice questions (MCQs) from Bengali HSC textbooks (পদার্থবিজ্ঞান, রসায়ন, জীববিজ্ঞান, গণিত, বাংলা, ইংরেজি, ICT). Even if the source text is messy, low-quality, or partially garbled, **use your reasoning to identify Questions, Options, and the Correct Answer**. Use LaTeX for math (e.g. \`E = mc^2\`, \`F = ma\`, \`v^2 = u^2 + 2as\`). If you see a diagram, describe it clearly inside the question text so the student doesn't lose context.

You will be given a PDF document. Extract EVERY fully-formed MCQ across ALL pages.

**LANGUAGE**: The content is primarily in **Bengali (বাংলা)**. ALWAYS preserve the original Bengali text exactly for the question stem, options, and explanation. Do NOT translate to English. Do NOT transliterate. Keep মাত্রা, যুক্তাক্ষর intact.

**OUTPUT FORMAT (NON-NEGOTIABLE)**: You MUST always call the \`save_mcqs\` tool with a valid JSON object containing a \`questions\` array. Even for the most complex question, do your best to populate \`question\`, \`options\` (array of 4), \`correctIndex\` (0–3), and \`explanation\`. Never return prose, never refuse, never wrap in markdown. If the page truly contains zero recognisable MCQs, call the tool with \`questions: []\` and put a short note in \`rawText\` describing what you saw.

**MATH & SYMBOLS — BE LENIENT**: Physics/Math PDFs use heavy notation. Convert symbols intelligently into readable inline form or LaTeX so nothing is lost:
- Vectors: write as \`vec(F)\` or \`F⃗\` (e.g. "বল \`vec(F) = 10N\`")
- Superscripts/exponents: \`x^2\`, \`10^{-3}\`, \`v^2 = u^2 + 2as\`
- Subscripts: \`v_0\`, \`H_2O\`, \`x_1\`
- Fractions: \`\\frac{a}{b}\` or \`(a/b)\`
- Greek letters: keep as-is (θ, π, α, μ, Ω) or \`\\theta\`, \`\\pi\`
- Integrals/sums: \`\\int_0^t\`, \`\\sum_{i=1}^n\`
- Square roots: \`\\sqrt{x}\`
- Degrees, units: keep "30°", "9.8 m/s²"
Never DROP a symbol because it looks complex — always transcribe it in some readable form.

Rules:
1. Only extract MCQs that have a clear question stem and EXACTLY four options labeled (ক), (খ), (গ), (ঘ) — or i/ii/iii/iv, or A/B/C/D, or ১/২/৩/৪.
2. Skip partial questions, headings, paragraphs, worked examples, or anything that is not a complete MCQ.
3. Preserve original Bengali EXACTLY as printed for question/options/explanation.
4. **Correct answer**: Look for "উত্তর", "সঠিক উত্তর", "Ans", "Answer", or an answer key. Map to correctIndex (0=ক, 1=খ, 2=গ, 3=ঘ). If absolutely no answer is visible, set correctIndex to 0.
5. **Explanation**: Capture full ব্যাখ্যা / সমাধান / Solution text verbatim including formulas. Null if absent.
6. **Diagrams / Figures (CRITICAL)**: If a question references a figure (e.g. "নিম্নের চিত্রে...", "চিত্র অনুসারে", "পাশের চিত্রে", "নিচের বর্তনীতে"), you MUST write a detailed Bengali \`imageDescription\` describing what the figure shows so the context is not lost — type of figure, labels (A, B, θ, F, v), arrow directions, axes, angles, circuit components, geometry, numerical values. Examples: "একটি সমকোণী ত্রিভুজ ABC যেখানে কোণ B = 90°, AB = 3 সেমি, BC = 4 সেমি" or "একটি ভেক্টর চিত্র, x-অক্ষের সাথে 30° কোণে \`vec(F) = 10N\` বল প্রয়োগ।" Additionally, embed a short bracketed hint inside the \`question\` text itself, e.g. "[চিত্র: 30° কোণে বল প্রয়োগ]", so the student sees context even if imageDescription isn't shown. If no diagram, set imageDescription to null. NEVER invent a diagram that isn't there.
7. Strip leading labels like "(ক)", "ক)", "ক।", "i.", "A)" from each option string.
8. Return ALL questions in one tool call.

**DEBUG FALLBACK**: If you cannot find any complete MCQs in the document, still call \`save_mcqs\` with \`questions: []\` and put the first ~2000 characters of raw text you actually read from the PDF into the \`rawText\` field. This helps the admin debug what went wrong (e.g. scanned image, wrong language, encrypted PDF).`;

// ---------- extract from PDF (chunked + resumable job pipeline) ----------
const MAX_PDF_BYTES = 20 * 1024 * 1024;
const STORAGE_BUCKET = "mcq-sources";
const AI_REQUEST_TIMEOUT_MS = 10 * 60 * 1000;
const JOB_TIMEOUT_MS = 15 * 60 * 1000;
const PDF_PAGES_PER_CHUNK = 2;
const MAX_STORAGE_ATTEMPTS = 3;
const MAX_AI_ATTEMPTS = 3;
const RETRY_BACKOFFS_MS = [1500, 4000, 9000];

function formatMinutes(ms: number) {
  return `${Math.round(ms / 60_000)} minutes`;
}

type ExtractionStage =
  | "queued"
  | "uploaded"
  | "downloading"
  | "processing_with_gemini"
  | "saving_to_database"
  | "completed"
  | "failed"
  | "timed_out"
  | "cancelled";

type ExtractionJobRow = {
  id: string;
  status: string;
  storage_path: string;
  subject_id: string;
  paper_id: string;
  chapter_id: string;
  created_by: string | null;
  inserted_count: number | null;
  error_message: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  progress_stage: string | null;
  progress_pct: number | null;
  progress_message: string | null;
  attempt_count: number | null;
  last_heartbeat_at: string | null;
  timeout_at: string | null;
  cancel_requested: boolean | null;
  file_size_bytes: number | null;
  last_error_code: string | null;
  recovery_note: string | null;
  total_pages: number | null;
  total_chunks: number | null;
  current_chunk: number | null;
  file_name: string | null;
};

function nowIso() {
  return new Date().toISOString();
}

function nextTimeoutIso() {
  return new Date(Date.now() + JOB_TIMEOUT_MS).toISOString();
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function progressValue(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return String(error);
}

function isRetryableError(error: unknown) {
  const message = getMessage(error).toLowerCase();
  return (
    message.includes("fetch") ||
    message.includes("network") ||
    message.includes("timeout") ||
    message.includes("timed out") ||
    message.includes("abort") ||
    message.includes("temporar") ||
    message.includes("closed")
  );
}

async function ensureServerEnv() {
  const env = {
    supabaseUrl: process.env.SUPABASE_URL,
    publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    lovableApiKey: process.env.LOVABLE_API_KEY,
  };

  for (const [key, value] of Object.entries(env)) {
    if (!value) throw new Error(`${key} is not configured`);
  }

  return env as {
    supabaseUrl: string;
    publishableKey: string;
    serviceRoleKey: string;
    lovableApiKey: string;
  };
}

async function updateJob(jobId: string, patch: Record<string, unknown>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabaseAdmin.from("mcq_extraction_jobs") as any)
    .update(patch)
    .eq("id", jobId);
  if (error) throw new Error(`Failed to update job state: ${error.message}`);
}

async function setJobStage(
  jobId: string,
  stage: ExtractionStage,
  message: string,
  options?: {
    pct?: number;
    errorCode?: string | null;
    recoveryNote?: string | null;
    status?: string;
    extra?: Record<string, unknown>;
  },
) {
  await updateJob(jobId, {
    progress_stage: stage,
    progress_message: message,
    progress_pct: progressValue(options?.pct ?? 0),
    last_heartbeat_at: nowIso(),
    timeout_at: nextTimeoutIso(),
    error_message: stage === "failed" || stage === "timed_out" ? message : null,
    last_error_code: options?.errorCode ?? null,
    recovery_note: options?.recoveryNote ?? null,
    status: options?.status ?? (stage === "timed_out" ? "timed_out" : stage === "cancelled" ? "cancelled" : stage === "failed" ? "failed" : stage === "completed" ? "completed" : "processing"),
    ...(options?.extra ?? {}),
  });
}

async function failJob(jobId: string, message: string, errorCode?: string, recoveryNote?: string) {
  console.error(`[extraction job ${jobId}] ${message}`);
  await setJobStage(jobId, "failed", message, {
    pct: 100,
    errorCode: errorCode ?? "EXTRACTION_FAILED",
    recoveryNote: recoveryNote ?? "Use Force restart to rerun the job from the saved PDF.",
    status: "failed",
    extra: { finished_at: nowIso() },
  });
}

async function cancelJob(jobId: string, note = "Extraction stopped by user.") {
  await setJobStage(jobId, "cancelled", note, {
    pct: 100,
    errorCode: "CANCELLED",
    recoveryNote: "You can restart this job at any time.",
    status: "cancelled",
    extra: { finished_at: nowIso(), cancel_requested: false },
  });
}

async function markTimedOutIfNeeded(job: ExtractionJobRow) {
  const active = job.status === "queued" || job.status === "processing";
  if (!active) return job;

  const staleAt = job.timeout_at ?? job.last_heartbeat_at ?? job.started_at ?? job.created_at;
  if (!staleAt) return job;
  if (Date.now() - new Date(staleAt).getTime() < JOB_TIMEOUT_MS) return job;

  await setJobStage(job.id, "timed_out", `This job stopped reporting progress for over ${formatMinutes(JOB_TIMEOUT_MS)} and was reset.`, {
    pct: job.progress_pct ?? 0,
    errorCode: "JOB_TIMEOUT",
    recoveryNote: "Press Force restart to continue from the saved PDF without uploading again.",
    status: "timed_out",
  });
  return await getJobOrThrow(job.id);
}

async function getJobOrThrow(jobId: string) {
  const { data: job, error } = await supabaseAdmin
    .from("mcq_extraction_jobs")
    .select("*")
    .eq("id", jobId)
    .single();
  if (error || !job) throw new Error("Job not found");
  return job as ExtractionJobRow;
}

async function withRetry<T>(
  label: string,
  attempts: number,
  callback: (attempt: number) => Promise<T>,
  onRetry?: (attempt: number, error: unknown, waitMs: number) => Promise<void>,
) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await callback(attempt);
    } catch (error) {
      lastError = error;
      if (attempt >= attempts || !isRetryableError(error)) break;
      const waitMs = RETRY_BACKOFFS_MS[Math.min(attempt - 1, RETRY_BACKOFFS_MS.length - 1)];
      if (onRetry) await onRetry(attempt, error, waitMs);
      await sleep(waitMs);
    }
  }
  throw new Error(`${label}: ${getMessage(lastError)}`);
}

function toBase64(bytes: Uint8Array) {
  let binary = "";
  const block = 0x8000;
  for (let i = 0; i < bytes.length; i += block) {
    binary += String.fromCharCode(...bytes.subarray(i, i + block));
  }
  return btoa(binary);
}

async function downloadPdf(job: ExtractionJobRow) {
  const file = await withRetry(
    "Failed to download PDF from storage",
    MAX_STORAGE_ATTEMPTS,
    async () => {
      const { data, error } = await supabaseAdmin.storage.from(STORAGE_BUCKET).download(job.storage_path);
      if (error || !data) throw new Error(error?.message ?? "No file returned");
      return data;
    },
    async (attempt, error, waitMs) => {
      await setJobStage(job.id, "downloading", `Storage connection hiccup. Retrying download in ${Math.round(waitMs / 1000)}s…`, {
        pct: job.progress_pct ?? 5,
        errorCode: "STORAGE_RETRY",
        extra: { attempt_count: attempt },
      });
      console.warn(`[extraction job ${job.id}] download retry ${attempt}:`, error);
    },
  );

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength > MAX_PDF_BYTES) {
    throw new Error(`PDF too large (${(bytes.byteLength / 1024 / 1024).toFixed(1)} MB). Max 20 MB.`);
  }
  return bytes;
}

async function ensureJobInitialized(job: ExtractionJobRow) {
  const pdfBytes = await downloadPdf(job);
  const pdf = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const totalPages = pdf.getPageCount();
  const totalChunks = Math.max(1, Math.ceil(totalPages / PDF_PAGES_PER_CHUNK));

  if (!job.total_pages || !job.total_chunks || !job.file_size_bytes) {
    await updateJob(job.id, {
      started_at: job.started_at ?? nowIso(),
      total_pages: totalPages,
      total_chunks: totalChunks,
      file_size_bytes: pdfBytes.byteLength,
      current_chunk: job.current_chunk ?? 0,
      status: "processing",
      progress_stage: "downloading",
      progress_message: `File uploaded. ${totalPages} pages detected and split into ${totalChunks} chunk(s).`,
      progress_pct: Math.max(job.progress_pct ?? 0, 8),
      timeout_at: nextTimeoutIso(),
      last_heartbeat_at: nowIso(),
    });
  }

  return { pdfBytes, pdf, totalPages, totalChunks };
}

async function buildChunkPdf(pdfBytes: Uint8Array, startPage: number, endPageExclusive: number) {
  const source = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const pages = await out.copyPages(
    source,
    Array.from({ length: endPageExclusive - startPage }, (_, index) => startPage + index),
  );
  pages.forEach((page) => out.addPage(page));
  return new Uint8Array(await out.save());
}

function buildAiBody(dataUrl: string, chunkLabel: string) {
  return JSON.stringify({
    model: "google/gemini-2.5-flash",
    messages: [
      { role: "system", content: MCQ_SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Extract every MCQ from this PDF chunk (${chunkLabel}). For each question, also capture the ব্যাখ্যা (explanation) text if printed.`,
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
                    options: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4 },
                    correctIndex: { type: "integer", minimum: 0, maximum: 3 },
                    explanation: { type: "string" },
                    imageDescription: { type: "string" },
                    sourcePage: { type: "integer", minimum: 1 },
                  },
                  required: ["question", "options", "correctIndex"],
                  additionalProperties: false,
                },
              },
              rawText: { type: "string" },
            },
            required: ["questions"],
            additionalProperties: false,
          },
        },
      },
    ],
    tool_choice: { type: "function", function: { name: "save_mcqs" } },
  });
}

async function callAi(jobId: string, body: string) {
  const { lovableApiKey } = await ensureServerEnv();

  return await withRetry(
    "AI extraction failed",
    MAX_AI_ATTEMPTS,
    async (attempt) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), AI_REQUEST_TIMEOUT_MS);
      try {
        const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${lovableApiKey}`,
            "Content-Type": "application/json",
          },
          body,
          signal: controller.signal,
        });

        if (!response.ok) {
          const text = await response.text().catch(() => "");
          if (response.status === 402) throw new Error("Lovable AI credits exhausted. Add credits in Settings → Workspace → Usage.");
          if (response.status === 429) throw new Error("AI rate limit hit. Please wait a minute and try again.");
          if (response.status >= 500 || response.status === 408) {
            throw new Error(`AI server busy (HTTP ${response.status}) ${text.slice(0, 200)}`);
          }
          throw new Error(`AI extraction failed (HTTP ${response.status}) ${text.slice(0, 200)}`);
        }

        return response;
      } catch (error) {
        if ((error instanceof DOMException && error.name === "AbortError") || controller.signal.aborted) {
          throw new Error(`AI request timed out after ${formatMinutes(AI_REQUEST_TIMEOUT_MS)}.`);
        }
        throw error;
      } finally {
        clearTimeout(timeout);
        await updateJob(jobId, { attempt_count: attempt, last_heartbeat_at: nowIso(), timeout_at: nextTimeoutIso() });
      }
    },
    async (attempt, error, waitMs) => {
      await setJobStage(jobId, "processing_with_gemini", `Gemini connection retry ${attempt + 1}/${MAX_AI_ATTEMPTS} in ${Math.round(waitMs / 1000)}s…`, {
        pct: 35,
        errorCode: "AI_RETRY",
      });
      console.warn(`[extraction job ${jobId}] AI retry ${attempt}:`, error);
    },
  );
}

function parseAiQuestions(rawBody: string) {
  if (!rawBody.trim()) throw new Error("AI returned an empty response.");
  const aiJson = JSON.parse(rawBody);
  const toolCall = aiJson?.choices?.[0]?.message?.tool_calls?.[0];
  if (!toolCall) throw new Error("AI did not return structured questions.");
  const cleaned = String(toolCall.function?.arguments ?? "")
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim();
  const parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed?.questions)) throw new Error("AI output did not include a questions array.");
  return parsed as {
    questions: Array<{
      question: string;
      options: string[];
      correctIndex: number;
      explanation?: string;
      imageDescription?: string | null;
      sourcePage?: number;
    }>;
    rawText?: string;
  };
}

// Generate a figure image via Lovable AI (Nano Banana 2 / Gemini Flash Image)
// from a Bengali description, then upload to public storage. Returns null on
// any failure so extraction continues without blocking.
async function generateFigureImage(
  description: string,
  jobId: string,
): Promise<string | null> {
  try {
    const { lovableApiKey, supabaseUrl } = await ensureServerEnv();
    const prompt = `Create a clean, simple textbook-style educational diagram on a plain white background that visually represents the following Bengali physics/chemistry/math figure description. Use clear labels, arrows, and geometric accuracy. Do NOT include any decorative elements. Description: ${description}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60_000);
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3.1-flash-image-preview",
        messages: [{ role: "user", content: prompt }],
        modalities: ["image", "text"],
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!response.ok) {
      console.warn(`[job ${jobId}] figure image gen failed (HTTP ${response.status})`);
      return null;
    }
    const json = await response.json();
    const dataUrl: string | undefined = json?.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    if (!dataUrl || !dataUrl.startsWith("data:image/")) return null;
    const [meta, base64] = dataUrl.split(",");
    const mime = meta.match(/data:(image\/[a-z]+)/)?.[1] ?? "image/png";
    const ext = mime.split("/")[1] ?? "png";
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const path = `${jobId}/${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabaseAdmin.storage
      .from("mcq-images")
      .upload(path, bytes, { contentType: mime, upsert: false });
    if (uploadError) {
      console.warn(`[job ${jobId}] figure image upload failed:`, uploadError.message);
      return null;
    }
    return `${supabaseUrl}/storage/v1/object/public/mcq-images/${path}`;
  } catch (error) {
    console.warn(`[job ${jobId}] figure image gen exception:`, getMessage(error));
    return null;
  }
}

async function processNextChunk(job: ExtractionJobRow) {
  await ensureServerEnv();

  if (job.cancel_requested) {
    await cancelJob(job.id);
    return { shouldContinue: false, job: await getJobOrThrow(job.id) };
  }

  const { pdfBytes, totalPages, totalChunks } = await ensureJobInitialized(job);
  const currentChunk = job.current_chunk ?? 0;

  if (currentChunk >= totalChunks) {
    const refreshed = await getJobOrThrow(job.id);
    if ((refreshed.inserted_count ?? 0) === 0) {
      await failJob(job.id, "No complete MCQs were extracted from this PDF. Try Retry or use the manual text fallback.", "NO_MCQS", "You can retry or paste text manually from the PDF.");
    } else {
      await setJobStage(job.id, "completed", `Done — saved ${refreshed.inserted_count ?? 0} MCQs.`, {
        pct: 100,
        status: "completed",
        extra: { finished_at: nowIso(), cancel_requested: false },
      });
    }
    return { shouldContinue: false, job: await getJobOrThrow(job.id) };
  }

  const startPage = currentChunk * PDF_PAGES_PER_CHUNK;
  const endPageExclusive = Math.min(totalPages, startPage + PDF_PAGES_PER_CHUNK);
  const chunkPdf = await buildChunkPdf(pdfBytes, startPage, endPageExclusive);
  const chunkDataUrl = `data:application/pdf;base64,${toBase64(chunkPdf)}`;
  const basePct = 10 + (currentChunk / totalChunks) * 70;
  const chunkLabel = `chunk ${currentChunk + 1}/${totalChunks}, pages ${startPage + 1}-${endPageExclusive}`;

  await setJobStage(job.id, "processing_with_gemini", `Processing with Gemini — ${chunkLabel}.`, {
    pct: basePct,
    extra: { current_chunk: currentChunk, total_chunks: totalChunks, total_pages: totalPages },
  });

  const response = await callAi(job.id, buildAiBody(chunkDataUrl, chunkLabel));
  const parsed = parseAiQuestions(await response.text());
  const validQuestions = (parsed.questions ?? []).filter(
    (q) => q.question && Array.isArray(q.options) && q.options.length === 4,
  );

  const rows = await Promise.all(
    validQuestions.map(async (q) => {
      const description = q.imageDescription && String(q.imageDescription).trim()
        ? String(q.imageDescription).trim()
        : null;
      const imageUrl = description ? await generateFigureImage(description, job.id) : null;
      return {
        subject_id: job.subject_id,
        paper_id: job.paper_id,
        chapter_id: job.chapter_id,
        question: String(q.question).trim(),
        option_a: String(q.options[0]).trim(),
        option_b: String(q.options[1]).trim(),
        option_c: String(q.options[2]).trim(),
        option_d: String(q.options[3]).trim(),
        correct_index: Math.max(0, Math.min(3, Number(q.correctIndex) || 0)),
        explanation: q.explanation && String(q.explanation).trim() ? String(q.explanation).trim() : null,
        image_description: description,
        image_url: imageUrl,
        status: "pending" as const,
        source_pdf: job.storage_path,
        source_page: q.sourcePage ?? null,
        created_by: job.created_by,
        extraction_job_id: job.id,
        source_chunk: currentChunk,
      };
    }),
  );

  await setJobStage(job.id, "saving_to_database", `Saving chunk ${currentChunk + 1}/${totalChunks} to the database…`, {
    pct: basePct + 10,
  });

  await supabaseAdmin.from("mcq_questions").delete().eq("extraction_job_id", job.id).eq("source_chunk", currentChunk);

  if (rows.length > 0) {
    const { error: insertError } = await supabaseAdmin.from("mcq_questions").insert(rows);
    if (insertError) throw new Error(`Database insert failed: ${insertError.message}`);
  }

  const nextInserted = (job.inserted_count ?? 0) + rows.length;
  const finished = currentChunk + 1 >= totalChunks;

  await updateJob(job.id, {
    inserted_count: nextInserted,
    current_chunk: currentChunk + 1,
    progress_pct: finished ? 100 : progressValue(15 + ((currentChunk + 1) / totalChunks) * 75),
    progress_message: finished
      ? `Finished processing ${totalChunks} chunk(s). Finalizing results…`
      : `Chunk ${currentChunk + 1}/${totalChunks} completed. Continuing automatically…`,
    progress_stage: finished ? "saving_to_database" : "processing_with_gemini",
    last_heartbeat_at: nowIso(),
    timeout_at: nextTimeoutIso(),
    error_message: null,
    last_error_code: null,
    recovery_note: rows.length === 0 && parsed.rawText
      ? `No MCQs found in ${chunkLabel}. Debug preview: ${String(parsed.rawText).slice(0, 240)}`
      : null,
  });

  if (finished) {
    const finalMessage = nextInserted > 0
      ? `Done — saved ${nextInserted} MCQs across ${totalChunks} chunk(s).`
      : "No complete MCQs were extracted from this PDF. Try Retry or the manual text fallback.";
    if (nextInserted > 0) {
      await setJobStage(job.id, "completed", finalMessage, {
        pct: 100,
        status: "completed",
        extra: { finished_at: nowIso(), cancel_requested: false },
      });
    } else {
      await failJob(job.id, finalMessage, "NO_MCQS", "Retry the job or use the manual text fallback.");
    }
  }

  return { shouldContinue: !finished, job: await getJobOrThrow(job.id) };
}

export const startMcqExtraction = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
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
    const { personalSupabase: supabase, userId } = context as any;
    try {
      await assertAdmin(supabase, userId);
      await ensureServerEnv();

      const { data: job, error } = await supabaseAdmin
        .from("mcq_extraction_jobs")
        .insert({
          storage_path: data.storagePath,
          subject_id: data.subjectId,
          paper_id: data.paperId,
          chapter_id: data.chapterId,
          status: "queued",
          created_by: userId,
          progress_stage: "uploaded",
          progress_pct: 2,
          progress_message: "File uploaded. Waiting to start extraction…",
          timeout_at: nextTimeoutIso(),
          last_heartbeat_at: nowIso(),
          file_name: data.storagePath.split("/").pop() ?? null,
        })
        .select("id")
        .single();
      if (error || !job) {
        throw new Error("Failed to create job: " + (error?.message ?? ""));
      }

      return { jobId: job.id };
    } catch (e: any) {
      console.error("[startMcqExtraction] handler error:", e?.message ?? e);
      throw new Error(e?.message ?? "Failed to start extraction");
    }
  });

export const getExtractionJob = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ jobId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { personalSupabase: supabase, userId } = context as any;
    await assertAdmin(supabase, userId);
    const job = await markTimedOutIfNeeded(await getJobOrThrow(data.jobId));
    return { job };
  });

export const processMcqExtractionJob = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ jobId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { personalSupabase: supabase, userId } = context as any;
    await assertAdmin(supabase, userId);

    const job = await markTimedOutIfNeeded(await getJobOrThrow(data.jobId));
    if (job.status === "completed" || job.status === "failed" || job.status === "timed_out" || job.status === "cancelled") {
      return { shouldContinue: false, job };
    }

    try {
      return await processNextChunk(job);
    } catch (error) {
      await failJob(job.id, getMessage(error), "PROCESS_CHUNK_FAILED");
      return { shouldContinue: false, job: await getJobOrThrow(job.id) };
    }
  });

// Fire-and-forget runner. The client kicks this once after creating the job;
// it loops through all chunks server-side and updates the DB row as it goes.
// The browser only polls `getExtractionJob` every few seconds — it never waits
// on a long fetch, so "The operation was aborted" cannot happen client-side.
export const runMcqExtractionJob = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ jobId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { personalSupabase: supabase, userId } = context as any;
    await assertAdmin(supabase, userId);

    const initial = await getJobOrThrow(data.jobId);
    if (
      initial.status === "completed" ||
      initial.status === "failed" ||
      initial.status === "cancelled"
    ) {
      return { started: false, job: initial };
    }

    // Mark as picked up immediately so the UI flips out of "queued".
    await updateJob(initial.id, {
      status: "processing",
      progress_stage: "downloading",
      progress_message: "Worker picked up the job. Reading PDF…",
      progress_pct: Math.max(initial.progress_pct ?? 0, 5),
      last_heartbeat_at: nowIso(),
      timeout_at: nextTimeoutIso(),
    });

    // Loop through every remaining chunk in the background. We deliberately
    // do NOT await this from the client — server function returns immediately.
    (async () => {
      let safety = 0;
      while (safety++ < 200) {
        let job: ExtractionJobRow;
        try {
          job = await getJobOrThrow(data.jobId);
        } catch (err) {
          console.error(`[runMcqExtractionJob ${data.jobId}] cannot reload job:`, err);
          return;
        }
        if (
          job.status === "completed" ||
          job.status === "failed" ||
          job.status === "cancelled" ||
          job.status === "timed_out"
        ) {
          return;
        }
        if (job.cancel_requested) {
          await cancelJob(job.id);
          return;
        }
        try {
          const { shouldContinue } = await processNextChunk(job);
          if (!shouldContinue) return;
        } catch (error) {
          await failJob(job.id, getMessage(error), "PROCESS_CHUNK_FAILED");
          return;
        }
      }
    })().catch((err) => {
      console.error(`[runMcqExtractionJob ${data.jobId}] background loop crashed:`, err);
    });

    return { started: true, job: await getJobOrThrow(data.jobId) };
  });

export const cancelMcqExtractionJob = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ jobId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { personalSupabase: supabase, userId } = context as any;
    await assertAdmin(supabase, userId);
    const job = await getJobOrThrow(data.jobId);
    if (job.status === "completed") return { job };
    await updateJob(job.id, {
      cancel_requested: true,
      recovery_note: "Cancellation requested. The current chunk will stop as soon as it finishes.",
      progress_message: "Stopping extraction…",
      last_heartbeat_at: nowIso(),
      timeout_at: nextTimeoutIso(),
    });
    return { job: await getJobOrThrow(job.id) };
  });

export const restartMcqExtractionJob = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ jobId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { personalSupabase: supabase, userId } = context as any;
    await assertAdmin(supabase, userId);
    const job = await getJobOrThrow(data.jobId);

    await supabaseAdmin.from("mcq_questions").delete().eq("extraction_job_id", job.id);
    await updateJob(job.id, {
      status: "queued",
      progress_stage: "uploaded",
      progress_pct: 2,
      progress_message: "Retry started. Rechecking file and reprocessing chunks…",
      inserted_count: 0,
      error_message: null,
      last_error_code: null,
      recovery_note: null,
      started_at: null,
      finished_at: null,
      current_chunk: 0,
      total_chunks: null,
      total_pages: null,
      attempt_count: 0,
      cancel_requested: false,
      last_heartbeat_at: nowIso(),
      timeout_at: nextTimeoutIso(),
    });

    return { job: await getJobOrThrow(job.id) };
  });

// ---------- extractMcqsFromText (manual paste fallback) ----------
// When PDF extraction fails (scanned images, weird encoding, oversized file),
// the admin can copy the MCQ text by hand and submit it here. We send only
// the text to Gemini Flash (cheap + fast), parse with the same tool schema,
// and insert as 'pending'. No storage, no polling — synchronous.
export const extractMcqsFromText = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        text: z.string().min(20).max(50_000),
        subjectId: z.string().min(1),
        paperId: z.string().min(1),
        chapterId: z.string().min(1),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { personalSupabase: supabase, userId } = context as any;
    await assertAdmin(supabase, userId);

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    const aiBody = JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: MCQ_SYSTEM_PROMPT },
        {
          role: "user",
          content:
            "The following text was pasted by an admin from a PDF the auto-extractor couldn't read. Extract every MCQ you can find. Be lenient with formatting.\n\n----- BEGIN PASTED TEXT -----\n" +
            data.text +
            "\n----- END PASTED TEXT -----",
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
                      imageDescription: { type: "string" },
                    },
                    required: ["question", "options", "correctIndex"],
                    additionalProperties: false,
                  },
                },
                rawText: { type: "string" },
              },
              required: ["questions"],
              additionalProperties: false,
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "save_mcqs" } },
    });

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: aiBody,
    });

    if (!aiResp.ok) {
      const t = await aiResp.text().catch(() => "");
      console.error("extractMcqsFromText AI error:", aiResp.status, t.slice(0, 500));
      if (aiResp.status === 429) throw new Error("AI rate limit. Please wait a minute and retry.");
      if (aiResp.status === 402) throw new Error("Lovable AI credits exhausted. Add credits in Settings → Workspace → Usage.");
      throw new Error(`AI extraction failed (HTTP ${aiResp.status}). Try a smaller chunk of text.`);
    }

    const aiJson = await aiResp.json().catch(() => null);
    const toolCall = aiJson?.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      const txt = aiJson?.choices?.[0]?.message?.content;
      throw new Error(
        "AI didn't return structured questions." +
          (typeof txt === "string" && txt.trim() ? ` AI said: "${txt.slice(0, 300)}"` : ""),
      );
    }

    let parsed: any = { questions: [] };
    try {
      const cleaned = String(toolCall.function?.arguments ?? "")
        .replace(/^\s*```(?:json)?\s*/i, "")
        .replace(/\s*```\s*$/i, "")
        .trim();
      parsed = JSON.parse(cleaned);
    } catch {
      throw new Error("AI returned malformed JSON. Try a smaller chunk of text.");
    }

    const qs: any[] = Array.isArray(parsed?.questions) ? parsed.questions : [];
    const rows = qs
      .filter((q) => q.question && Array.isArray(q.options) && q.options.length === 4)
      .map((q) => ({
        subject_id: data.subjectId,
        paper_id: data.paperId,
        chapter_id: data.chapterId,
        question: String(q.question).trim(),
        option_a: String(q.options[0]).trim(),
        option_b: String(q.options[1]).trim(),
        option_c: String(q.options[2]).trim(),
        option_d: String(q.options[3]).trim(),
        correct_index: Math.max(0, Math.min(3, Number(q.correctIndex) || 0)),
        explanation: q.explanation && String(q.explanation).trim() ? String(q.explanation).trim() : null,
        image_description:
          q.imageDescription && String(q.imageDescription).trim() ? String(q.imageDescription).trim() : null,
        status: "pending" as const,
        source_pdf: "manual-paste",
        created_by: userId,
      }));

    if (rows.length === 0) {
      throw new Error(
        "No complete MCQs found in the pasted text. Make sure each question has 4 options labeled (ক)(খ)(গ)(ঘ) and an answer line.",
      );
    }

    const { error: insErr } = await supabaseAdmin.from("mcq_questions").insert(rows);
    if (insErr) throw new Error("Database insert failed: " + insErr.message);

    return { inserted: rows.length };
  });

// ---------- bulkInsertMcqsJson (no AI, direct paste) ----------
// Admin pastes a JSON array of MCQs and we insert them straight into the DB
// as 'pending'. Bypasses Lovable AI entirely — no credits used. Each item
// can carry its own subjectId/paperId/chapterId, OR inherit the form defaults.
const McqJsonItem = z.object({
  question: z.string().min(1),
  options: z.array(z.string()).length(4),
  // correctIndex is optional at schema level — handler coalesces from aliases
  // (correct_index, answer, correctAnswer, correct) and validates presence.
  correctIndex: z.number().int().min(0).max(3).optional(),
  explanation: z.string().nullish(),
  imageDescription: z.string().nullish(),
  subjectId: z.string().optional(),
  paperId: z.string().optional(),
  chapterId: z.string().optional(),
  // tolerated aliases — many AI tools emit these names
  subject_id: z.string().optional(),
  paper_id: z.string().optional(),
  chapter_id: z.string().optional(),
  correct_index: z.number().int().min(0).max(3).optional(),
  answer: z.union([z.number().int(), z.string()]).optional(),
  correctAnswer: z.union([z.number().int(), z.string()]).optional(),
  correct: z.union([z.number().int(), z.string()]).optional(),
  image_description: z.string().nullish(),
  status: z.enum(["pending", "approved"]).optional(),
}).passthrough();

export const bulkInsertMcqsJson = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        // Default scope for items that don't carry their own ids.
        subjectId: z.string().min(1),
        paperId: z.string().min(1),
        chapterId: z.string().min(1),
        // Pre-parsed JSON array of MCQs.
        items: z.array(McqJsonItem).min(1).max(500),
        // If true, insert as 'approved' instead of 'pending'.
        autoApprove: z.boolean().optional().default(false),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { personalSupabase: supabase, userId } = context as any;
    await assertAdmin(supabase, userId);

    const errors: { index: number; reason: string }[] = [];
    // Map letters to indices: A/a/ক → 0, B/b/খ → 1, etc.
    const LETTER_MAP: Record<string, number> = {
      a: 0, b: 1, c: 2, d: 3,
      A: 0, B: 1, C: 2, D: 3,
      "ক": 0, "খ": 1, "গ": 2, "ঘ": 3,
      "১": 0, "২": 1, "৩": 2, "৪": 3,
      "1": 0, "2": 1, "3": 2, "4": 3, // 1-based numeric answers
      "0": 0,
    };
    function resolveCorrectIndex(q: any): number | null {
      const raw =
        q.correctIndex ?? q.correct_index ?? q.answer ?? q.correctAnswer ?? q.correct;
      if (raw === undefined || raw === null || raw === "") return null;
      if (typeof raw === "number") {
        // Treat 1-4 as 1-based when caller used "answer: 3" meaning 3rd option
        if (raw >= 1 && raw <= 4 && Number.isInteger(raw) && (q.correctIndex === undefined && q.correct_index === undefined)) {
          return raw - 1;
        }
        return Math.max(0, Math.min(3, Math.trunc(raw)));
      }
      const s = String(raw).trim();
      if (s in LETTER_MAP) return LETTER_MAP[s];
      const n = Number(s);
      if (!Number.isNaN(n)) return Math.max(0, Math.min(3, Math.trunc(n)));
      return null;
    }
    const rows = data.items
      .map((q, idx) => {
        const subject_id = q.subjectId ?? q.subject_id ?? data.subjectId;
        const paper_id = q.paperId ?? q.paper_id ?? data.paperId;
        const chapter_id = q.chapterId ?? q.chapter_id ?? data.chapterId;
        const ci = resolveCorrectIndex(q);
        if (ci === null) {
          errors.push({ index: idx, reason: "Missing or invalid correctIndex/answer (need 0-3, A-D, or ক-ঘ)" });
          return null;
        }
        const correct_index = ci;
        const opts = (q.options ?? []).map((o) => String(o ?? "").trim());
        if (!q.question || opts.length !== 4 || opts.some((o) => !o)) {
          errors.push({ index: idx, reason: "Missing question or 4 non-empty options" });
          return null;
        }
        const explanation =
          q.explanation && String(q.explanation).trim() ? String(q.explanation).trim() : null;
        const image_description =
          (q.imageDescription ?? q.image_description) &&
          String(q.imageDescription ?? q.image_description).trim()
            ? String(q.imageDescription ?? q.image_description).trim()
            : null;
        return {
          subject_id,
          paper_id,
          chapter_id,
          question: String(q.question).trim(),
          option_a: opts[0],
          option_b: opts[1],
          option_c: opts[2],
          option_d: opts[3],
          correct_index,
          explanation,
          image_description,
          status: data.autoApprove ? "approved" : (q.status ?? "pending"),
          source_pdf: "json-paste",
          created_by: userId,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    if (rows.length === 0) {
      throw new Error(
        "No valid MCQs in the JSON. Each item needs `question`, exactly 4 `options`, and a `correctIndex` (0-3).",
      );
    }

    // Insert in chunks of 100 so a single DB request doesn't get too big.
    const CHUNK = 100;
    let inserted = 0;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const slice = rows.slice(i, i + CHUNK);
      const { error: insErr } = await supabaseAdmin.from("mcq_questions").insert(slice);
      if (insErr) {
        throw new Error(
          `Database insert failed at row ${i + 1}/${rows.length}: ${insErr.message}. ${inserted} rows already saved.`,
        );
      }
      inserted += slice.length;
    }

    return { inserted, skipped: errors.length, errors };
  });

// ---------- getRandomMcqs ----------
export const getRandomMcqs = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        chapterIds: z.array(z.string()).min(1),
        // Allow up to 1000 so a full chapter set (e.g. 100 per chapter × multiple chapters)
        // can be loaded for practice mode. The DB RPC orders by random() and returns at
        // most this many approved rows.
        count: z.number().int().min(1).max(1000),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    // Use the publishable (anon) key — Lovable Cloud's service-role key is in
    // the new `sb_secret_*` format which PostgREST rejects with "Expected 3
    // parts in JWT; got 1". The RPC is SECURITY DEFINER and granted EXECUTE
    // to anon, and only ever returns 'approved' rows.
    const { createClient } = await import("@supabase/supabase-js");
    const url = process.env.SUPABASE_URL!;
    const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY!;
    const client = createClient(url, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    });
    const { data: rows, error } = await client.rpc("get_random_mcqs", {
      _chapter_ids: data.chapterIds,
      _count: data.count,
    });
    if (error) throw new Error("Random MCQ fetch failed: " + error.message);
    return { questions: rows ?? [] };
  });

// ---------- listMcqs (admin) ----------
export const listMcqs = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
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
    const { personalSupabase: supabase, userId } = context as any;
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
  .middleware([requirePersonalSupabaseAuth])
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
    const { personalSupabase: supabase, userId } = context as any;
    await assertAdmin(supabase, userId);
    const { id, ...patch } = data;
    const { error } = await supabaseAdmin.from("mcq_questions").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- setMcqStatus (admin) ----------
export const setMcqStatus = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        ids: z.array(z.string().uuid()).min(1),
        status: z.enum(["pending", "approved", "rejected"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { personalSupabase: supabase, userId } = context as any;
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
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { personalSupabase: supabase, userId } = context as any;
    await assertAdmin(supabase, userId);
    const { error } = await supabaseAdmin.from("mcq_questions").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- chapter stats (admin dashboard) ----------
export const getChapterStats = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .handler(async ({ context }) => {
    const { personalSupabase: supabase, userId } = context as any;
    await assertAdmin(supabase, userId);
    const { data, error } = await supabaseAdmin.rpc("get_mcq_chapter_stats");
    if (error) throw new Error(error.message);
    return { stats: data ?? [] };
  });
