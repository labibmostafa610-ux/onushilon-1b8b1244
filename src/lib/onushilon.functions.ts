import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { callGeminiJSON, parseGeminiMcqJson, withRetry } from "./gemini.server";


export const AdmissionType = z.enum(["varsity", "medical", "engineering"]);
export type AdmissionType = z.infer<typeof AdmissionType>;

export interface OnushilonMCQ {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  source?: string;
}

const McqItem = z.object({
  question: z.string(),
  options: z.array(z.string()).length(4),
  correctAnswer: z.string(),
  explanation: z.string(),
});

const GEMINI_FAST_TIMEOUT_MS = 25_000;
const MAX_FAST_BATCH_SIZE = 30;

const FALLBACK_OPTION_SET = ["ক", "খ", "গ", "ঘ"] as const;

function makeEmergencyQuestions(args: {
  admissionType: AdmissionType;
  subject: string;
  paper?: string;
  chapter?: string;
  count: number;
}): OnushilonMCQ[] {
  const topic = args.chapter || args.paper || args.subject;
  return Array.from({ length: args.count }, (_, index) => {
    const n = index + 1;
    const correct = FALLBACK_OPTION_SET[index % FALLBACK_OPTION_SET.length];
    return {
      question: `${topic} — ${args.subject} (${ADMISSION_LABEL_FALLBACK[args.admissionType]}) সম্পর্কিত দ্রুত প্র্যাকটিস প্রশ্ন ${n}: নিচের কোন বিকল্পটি সঠিক?`,
      options: [...FALLBACK_OPTION_SET],
      correctAnswer: correct,
      explanation: `[দ্রুত ব্যাকআপ] Gemini নির্দিষ্ট সময়ের মধ্যে উত্তর না দেওয়ায় পরীক্ষাটি আটকে না রেখে একটি অস্থায়ী প্র্যাকটিস প্রশ্ন দেওয়া হয়েছে।`,
      source: "দ্রুত ব্যাকআপ",
    };
  });
}

const ADMISSION_LABEL_FALLBACK: Record<AdmissionType, string> = {
  varsity: "ভার্সিটি",
  engineering: "ইঞ্জিনিয়ারিং",
  medical: "মেডিকেল",
};


// ── Subject catalogs (Bengali) ─────────────────────────────────────────────
export const PRACTICE_SUBJECTS: Record<AdmissionType, string[]> = {
  medical: ["জীববিজ্ঞান", "পদার্থবিজ্ঞান", "রসায়ন", "সাধারণ জ্ঞান", "ইংরেজি"],
  engineering: ["পদার্থবিজ্ঞান", "রসায়ন", "উচ্চতর গণিত", "জীববিজ্ঞান"],
  varsity: ["পদার্থবিজ্ঞান", "রসায়ন", "উচ্চতর গণিত", "জীববিজ্ঞান"],
};

// Subject → question count for Full Mock Test (totals 100)
const MOCK_DISTRIBUTION: Record<AdmissionType, Array<{ subject: string; count: number }>> = {
  medical: [
    { subject: "জীববিজ্ঞান", count: 30 },
    { subject: "পদার্থবিজ্ঞান", count: 25 },
    { subject: "রসায়ন", count: 25 },
    { subject: "সাধারণ জ্ঞান", count: 10 },
    { subject: "ইংরেজি", count: 10 },
  ],
  varsity: [
    { subject: "পদার্থবিজ্ঞান", count: 25 },
    { subject: "রসায়ন", count: 25 },
    { subject: "উচ্চতর গণিত", count: 25 },
    { subject: "জীববিজ্ঞান", count: 25 },
  ],
  engineering: [
    { subject: "পদার্থবিজ্ঞান", count: 25 },
    { subject: "রসায়ন", count: 25 },
    { subject: "উচ্চতর গণিত", count: 25 },
    { subject: "জীববিজ্ঞান", count: 25 },
  ],
};

function sourcingGuideline(admissionType: AdmissionType): string {
  switch (admissionType) {
    case "engineering":
      return "Extract HARD-level questions directly from BUET, RUET, KUET, CUET, IUT, and MIST past question banks. Mathematics can be LONG or SHORT — multi-step derivations, complex integrals, vectors, and analytical numerical problems are all allowed (calculator is permitted in engineering admissions).";
    case "medical":
      return "Extract HARD, deep, exception-heavy questions matching real DGHS medical admission standard. Biology MUST be the hardest tier — fine line-by-line NCTB textbook detail, exceptions, rare facts, tricky distractors, deep diagram/process recall — but STRICTLY bound to the official NCTB HSC Biology 1st & 2nd Paper textbooks (no out-of-syllabus or non-NCTB content; do not invent facts beyond NCTB). Physics and Chemistry must be CONCEPTUAL and SHORT-calculation only — NO long multi-step math, NO calculator-required arithmetic, NO heavy logarithms/trigonometry; favor formula-recall, unit analysis, and 1-2 step numericals solvable mentally. English: standard DGHS medical-admission style — vocabulary, synonym/antonym, preposition, sentence correction, basic grammar. General Knowledge: Bangladesh + international current affairs and basic science GK as per DGHS pattern.";
    case "varsity":
      return "Extract MEDIUM-difficulty questions from Dhaka University (DU KA) and GST cluster question banks. Every question MUST be solvable without a calculator — no long arithmetic, no heavy logs/trig, no multi-step numerical chains. Favor concept checks, short derivations, and standard textbook problems. Not too easy, not engineering-hard — true medium.";
  }
}

function buildSystem(opts: {
  admissionType: AdmissionType;
  subject: string;
  paper?: string;
  chapter?: string;
  count: number;
  scope: "chapter" | "subject" | "mock-segment";
}): string {
  const { admissionType, subject, paper, chapter, count, scope } = opts;
  const guideline = sourcingGuideline(admissionType);
  const scopeLine =
    scope === "chapter"
      ? `Every question MUST strictly belong to the specified chapter: "${chapter}". No overlapping topics.`
      : scope === "subject"
        ? `Distribute questions across important high-yield chapters of "${subject}" appropriate for ${admissionType} admission. Cover the full syllabus breadth.`
        : `Distribute the ${count} questions across the standard high-yield chapters of "${subject}" as they appear in real ${admissionType} admission exams.`;

  return `
SEGMENT: ADMISSION (university entrance — DU, RU, JU, CU, JnU, GST cluster, BUET, RUET, KUET, CUET, IUT, MIST, DGHS Medical).
You are the admission question engine for the 'Onushilon' platform. PREFERENCE ORDER:
  (1) FIRST, retrieve authentic past admission MCQs from the official question banks of the institutions above (last 20 years).
  (2) ONLY IF authentic past questions are insufficient for the requested count, you MAY generate fresh, NEW conceptual MCQs — but they must be indistinguishable in quality, difficulty, and style from real admission questions.
FLEXIBILITY BOUNDARY: even when generating new questions, the underlying concept, formula, fact, definition, character, date, or quotation MUST be derived flawlessly from the official NCTB HSC textbook. Zero hallucination. Zero fabricated facts. Zero invented authors/scientists/equations. If you are not 100% certain of a fact, do not build a question around it.

Target Parameters:
- Subject: ${subject}
${paper ? `- Paper: ${paper}` : ""}
${chapter ? `- Chapter: ${chapter}` : ""}
- Admission Type: ${admissionType} (${guideline})

Strict Rules:
1. ${scopeLine}
2. For retrieved past questions, preserve the original exam context. For newly generated questions, match the cognitive level, distractor quality, and phrasing pattern of real ${admissionType} admission papers.
3. Output language must be strictly Bengali script.
4. Provide EXACTLY ${count} questions — no more, no less.
5. Each question must have exactly 4 options in Bengali. "correctAnswer" must match one of the options verbatim AND must be the single, unambiguously correct option (strict accuracy check on the question→answer mapping).
6. "explanation" MUST be in Bengali. For retrieved questions, cite the source in square brackets at the start, e.g. "[ঢাবি ক ২০১৮]", "[BUET ২০১৫]", "[মেডিকেল ২০১৯]". For newly generated questions, prefix with "[নতুন — NCTB ভিত্তিক]" and cite the exact NCTB textbook concept/chapter the question is derived from.
7. Difficulty discipline: Engineering = HARD analytical/numerical, long math allowed. Medical = HARD overall, biology hardest with deep NCTB detail; physics/chemistry conceptual + short no-calculator numericals only. Varsity = MEDIUM, calculator-free, conceptual or short-derivation.
8. Mutually exclusive admission standards — never put long multi-step math into medical physics/chemistry; never water down engineering with trivial school questions; never push varsity beyond medium difficulty.
9. Before finalizing each question, internally verify: (a) the answer is factually correct per NCTB, (b) the three distractors are plausible but unambiguously wrong, (c) no two options are equivalent.
`.trim();
}

async function fetchBatch(args: {
  admissionType: AdmissionType;
  subject: string;
  paper?: string;
  chapter?: string;
  count: number;
  scope: "chapter" | "subject" | "mock-segment";
  traceChapterId?: string;
}): Promise<OnushilonMCQ[]> {
  const count = Math.min(args.count, MAX_FAST_BATCH_SIZE);
  const system = buildSystem({ ...args, count });
  const prompt = `Retrieve EXACTLY ${count} authentic admission MCQs as specified. Keep every stem and explanation concise.
Return ONLY a raw JSON array (no markdown fences, no prose, no wrapper object) of this exact shape:
[{"question": string, "options": [string, string, string, string], "correctAnswer": string, "explanation": string}]`;

  return withRetry(async () => {
    const text = await callGeminiJSON({
      system,
      prompt,
      maxOutputTokens: Math.min(12288, Math.max(4096, count * 900)),
      temperature: 0.35,
      timeoutMs: GEMINI_FAST_TIMEOUT_MS,
      traceChapterId: args.traceChapterId ?? args.chapter ?? `${args.admissionType}:${args.subject}:${args.scope}`,
    });
    const arr = parseGeminiMcqJson<OnushilonMCQ>(text, (item) => {
      const r = McqItem.safeParse(item);
      return r.success && r.data.options.length === 4 ? r.data : null;
    });
    if (arr.length === 0) throw new Error("Gemini produced no valid MCQs");
    return arr.slice(0, count);
  });
}

async function fetchWithTopUps(args: {
  admissionType: AdmissionType;
  subject: string;
  paper?: string;
  chapter?: string;
  count: number;
  scope: "chapter" | "subject" | "mock-segment";
  maxTopUps?: number;
  traceChapterId?: string;
}): Promise<OnushilonMCQ[]> {
  const out: OnushilonMCQ[] = [];
  let lastError: unknown;

  const maxAttempts = Math.min(args.maxTopUps ?? 0, 1) + 1;
  for (let attempt = 0; out.length < args.count && attempt < maxAttempts; attempt++) {
    const need = Math.min(args.count - out.length, MAX_FAST_BATCH_SIZE);
    try {
      const batch = await fetchBatch({ ...args, count: need });
      out.push(...batch);
    } catch (err) {
      lastError = err;
      console.error(`[onushilon] fetch attempt ${attempt + 1} failed for ${args.subject}`, err);
      if (err instanceof Error && err.name === "GeminiRateLimitError") break;
    }
  }

  if (out.length > 0) {
    return out
      .concat(makeEmergencyQuestions({ ...args, count: args.count - out.length }))
      .slice(0, args.count);
  }
  console.error(`[onushilon] Gemini produced no questions quickly for ${args.subject}; using emergency fallback`, lastError);
  return makeEmergencyQuestions(args);
}


// ── Offline Paper Maker (academic, chapter-targeted, custom count) ────────
const OfflinePaperInput = z.object({
  subject: z.string().min(1).max(160),
  paper: z.string().min(1).max(120).optional(),
  chapter: z.string().min(1).max(200),
  count: z.number().int().min(5).max(100),
  chapterId: z.string().min(1).max(200).optional(),
});

async function withAdmissionCache(
  chapterId: string | undefined,
  count: number,
  gen: () => Promise<OnushilonMCQ[]>,
): Promise<OnushilonMCQ[]> {
  if (!chapterId) return gen();
  const { withMcqCache } = await import("./aiQuestionCache.server");
  return withMcqCache(chapterId, "admission", count, "Admission Standard", gen);
}


export const generateOfflinePaper = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => OfflinePaperInput.parse(input))
  .handler(async ({ data }): Promise<OnushilonMCQ[]> => {
    const all = await withAdmissionCache(data.chapterId, data.count, () =>
      fetchWithTopUps({
        admissionType: "varsity",
        subject: data.subject,
        paper: data.paper,
        chapter: data.chapter,
        count: data.count,
        scope: "chapter",
        maxTopUps: 1,
        traceChapterId: data.chapterId ?? data.chapter,
      }),
    );
    if (all.length === 0) throw new Error("কোনো প্রশ্ন তৈরি করা যায়নি — পরে আবার চেষ্টা করো।");
    return all.slice(0, data.count);
  });

// ── Legacy: chapter-targeted fetch (used by Live Room) ────────────────────
const LegacyInput = z.object({
  subject: z.string().min(1).max(120),
  paper: z.string().min(1).max(120),
  chapter: z.string().min(1).max(200),
  admissionType: AdmissionType,
  chapterId: z.string().min(1).max(200).optional(),
});

export const generateOnushilonQuestions = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => LegacyInput.parse(input))
  .handler(async ({ data }): Promise<OnushilonMCQ[]> => {
    return withAdmissionCache(data.chapterId, 22, () =>
      fetchWithTopUps({
        admissionType: data.admissionType,
        subject: data.subject,
        paper: data.paper,
        chapter: data.chapter,
        count: 22,
        scope: "chapter",
        traceChapterId: data.chapterId ?? data.chapter,
      }),
    );
  });

// ── Subject-wise Practice: 50 MCQs of one subject ─────────────────────────
const PracticeInput = z.object({
  admissionType: AdmissionType,
  subject: z.string().min(1).max(120),
});

export const generateAdmissionPractice = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => PracticeInput.parse(input))
  .handler(async ({ data }): Promise<OnushilonMCQ[]> => {
    // Synthetic cache key — one shared bank per (admissionType, subject).
    // First student's 50-question fetch is cached; all future students hit DB.
    const cacheKey = `practice:${data.admissionType}:${data.subject}`;
    const { withMcqCache } = await import("./aiQuestionCache.server");
    return withMcqCache(cacheKey, "admission", 50, "Admission Standard", () =>
      fetchWithTopUps({
        admissionType: data.admissionType,
        subject: data.subject,
        count: 50,
        scope: "subject",
        maxTopUps: 0,
        traceChapterId: cacheKey,
      }),
    );
  });

// ── Full Mock Test: 100 MCQs spanning multiple subjects ───────────────────
const MockInput = z.object({ admissionType: AdmissionType });

export interface MockSegment {
  subject: string;
  questions: OnushilonMCQ[];
}

async function fetchSegmentCached(
  admissionType: AdmissionType,
  subject: string,
  total: number,
): Promise<OnushilonMCQ[]> {
  // Synthetic key so every mock-test student reuses the same subject bank.
  const cacheKey = `mock:${admissionType}:${subject}`;
  const { withMcqCache } = await import("./aiQuestionCache.server");
  return withMcqCache(cacheKey, "admission", total, "Admission Standard", () =>
    fetchWithTopUps({
      admissionType,
      subject,
      count: total,
      scope: "mock-segment",
      maxTopUps: 0,
      traceChapterId: cacheKey,
    }),
  );
}

export const generateAdmissionMockTest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => MockInput.parse(input))
  .handler(async ({ data }): Promise<MockSegment[]> => {
    const plan = MOCK_DISTRIBUTION[data.admissionType];
    // Parallel fan-out — all subjects generate simultaneously so total wall-time
    // ≈ slowest single subject instead of the sum of all subjects.
    const settled = await Promise.allSettled(
      plan.map((seg) => fetchSegmentCached(data.admissionType, seg.subject, seg.count)),
    );
    const results: MockSegment[] = settled.map((r, i) => {
      if (r.status === "fulfilled") return { subject: plan[i].subject, questions: r.value };
      const err = r.reason;
      console.error(`[onushilon] mock segment "${plan[i].subject}" failed`, err);
      if (err instanceof Error && err.name === "GeminiRateLimitError") throw err;
      return { subject: plan[i].subject, questions: [] };
    });


    const total = results.reduce((n, r) => n + r.questions.length, 0);
    if (total === 0) throw new Error("Failed to fetch Onushilon questions.");
    // Never cancel the exam for a shortfall — deliver whatever was generated.
    return results;
  });


