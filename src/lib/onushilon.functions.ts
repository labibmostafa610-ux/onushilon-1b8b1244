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
10. MATH FORMAT: write every formula/symbol as valid KaTeX LaTeX — inline inside single $...$, display inside $$...$$ (e.g. $\\frac{a}{b}$, $\\sqrt{P^2+Q^2}$, $\\vec{A}$, $\\lambda$, $\\text{Hz}$). Never leave bare LaTeX outside $...$ and never leave a $ unclosed.
11. JSON SAFETY: because the output is JSON, every LaTeX backslash MUST be escaped as a double backslash (write "\\\\frac{1}{2}" so it decodes to \\frac{1}{2}). No unescaped backslashes or control characters.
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

  if (out.length === 0 && lastError) throw lastError;
  return out.slice(0, args.count);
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
    // Practice = fresh from AI, appended to the shared subject bank.
    const { withLivePractice, poolKey } = await import("./aiQuestionCache.server");
    return withLivePractice<OnushilonMCQ>(
      data.admissionType,
      data.subject,
      poolKey(data.admissionType, data.subject),
      50,
      "Admission Standard",
      () =>
        fetchWithTopUps({
          admissionType: data.admissionType,
          subject: data.subject,
          count: 50,
          scope: "subject",
          maxTopUps: 1,
          traceChapterId: poolKey(data.admissionType, data.subject),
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
  // Mock segments draw from the very same unified subject pool.
  const { withSubjectPool, poolKey } = await import("./aiQuestionCache.server");
  return withSubjectPool<OnushilonMCQ>(admissionType, subject, total, "Admission Standard", () =>
    fetchWithTopUps({
      admissionType,
      subject,
      count: total,
      scope: "mock-segment",
      maxTopUps: 0,
      traceChapterId: poolKey(admissionType, subject),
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


// ── Chapter-wise Admission Practice (subject → chapters → exam) ────────────
const ChapterPracticeInput = z.object({
  admissionType: AdmissionType,
  subject: z.string().min(1).max(120),
  chapters: z
    .array(z.object({ id: z.string().min(1).max(120), name: z.string().min(1).max(200) }))
    .min(1)
    .max(12),
  perChapter: z.number().int().min(5).max(30).default(15),
});

export const generateAdmissionChapterPractice = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => ChapterPracticeInput.parse(input))
  .handler(async ({ data }): Promise<OnushilonMCQ[]> => {
    const { withLivePractice, chapterPoolKey } = await import("./aiQuestionCache.server");
    const settled = await Promise.allSettled(
      data.chapters.map((ch) =>
        withLivePractice<OnushilonMCQ>(
          data.admissionType,
          data.subject,
          chapterPoolKey(data.admissionType, data.subject, ch.id),
          data.perChapter,
          "Admission Standard",
          () =>
            fetchWithTopUps({
              admissionType: data.admissionType,
              subject: data.subject,
              chapter: ch.name,
              count: data.perChapter,
              scope: "chapter",
              maxTopUps: 1,
              traceChapterId: chapterPoolKey(data.admissionType, data.subject, ch.id),
            }),
        ),
      ),
    );

    const out: OnushilonMCQ[] = [];
    settled.forEach((r, i) => {
      if (r.status === "fulfilled") out.push(...r.value);
      else console.error(`[onushilon] chapter "${data.chapters[i]?.name}" failed`, r.reason);
    });

    if (out.length === 0) {
      // Every chapter bank came back empty — fall back to the subject bank so
      // the student still gets an exam instead of a dead end.
      const { withSubjectPool, poolKey } = await import("./aiQuestionCache.server");
      const want = data.chapters.length * data.perChapter;
      const pooled = await withSubjectPool<OnushilonMCQ>(
        data.admissionType,
        data.subject,
        want,
        "Admission Standard",
        () =>
          fetchWithTopUps({
            admissionType: data.admissionType,
            subject: data.subject,
            count: want,
            scope: "subject",
            maxTopUps: 1,
            traceChapterId: poolKey(data.admissionType, data.subject),
          }),
      );
      if (pooled.length === 0) throw new Error("কোনো প্রশ্ন পাওয়া যায়নি — পরে আবার চেষ্টা করো।");
      return pooled;
    }
    return out;
  });

// ── Multi-subject / multi-chapter MCQ practice ─────────────────────────────
const MultiPracticeInput = z.object({
  admissionType: AdmissionType,
  selections: z
    .array(
      z.object({
        subject: z.string().min(1).max(120),
        chapters: z
          .array(z.object({ id: z.string().min(1).max(120), name: z.string().min(1).max(200) }))
          .min(1)
          .max(15),
      }),
    )
    .min(1)
    .max(6),
  count: z.number().int().min(5).max(120),
});

export const generateAdmissionMultiPractice = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => MultiPracticeInput.parse(input))
  .handler(async ({ data }): Promise<OnushilonMCQ[]> => {
    const { withLivePractice, chapterPoolKey, withSubjectPool, poolKey } = await import(
      "./aiQuestionCache.server"
    );

    // Spread the requested total evenly across every (subject, chapter) pair.
    const pairs = data.selections.flatMap((s) => s.chapters.map((ch) => ({ subject: s.subject, ch })));
    const base = Math.floor(data.count / pairs.length);
    const remainder = data.count - base * pairs.length;
    const plan = pairs.map((p, i) => ({ ...p, count: Math.max(5, base + (i < remainder ? 1 : 0)) }));

    const settled = await Promise.allSettled(
      plan.map((p) =>
        withLivePractice<OnushilonMCQ>(
          data.admissionType,
          p.subject,
          chapterPoolKey(data.admissionType, p.subject, p.ch.id),
          p.count,
          "Admission Standard",
          () =>
            fetchWithTopUps({
              admissionType: data.admissionType,
              subject: p.subject,
              chapter: p.ch.name,
              count: p.count,
              scope: "chapter",
              maxTopUps: 1,
              traceChapterId: chapterPoolKey(data.admissionType, p.subject, p.ch.id),
            }),
        ),
      ),
    );

    const out: OnushilonMCQ[] = [];
    settled.forEach((r, i) => {
      if (r.status === "fulfilled") out.push(...r.value);
      else console.error(`[onushilon] multi chapter "${plan[i]?.ch.name}" failed`, r.reason);
    });

    if (out.length === 0) {
      // Fall back to the subject banks so the student still gets an exam.
      const perSubject = Math.max(5, Math.ceil(data.count / data.selections.length));
      const pooledSettled = await Promise.allSettled(
        data.selections.map((s) =>
          withSubjectPool<OnushilonMCQ>(data.admissionType, s.subject, perSubject, "Admission Standard", () =>
            fetchWithTopUps({
              admissionType: data.admissionType,
              subject: s.subject,
              count: perSubject,
              scope: "subject",
              maxTopUps: 1,
              traceChapterId: poolKey(data.admissionType, s.subject),
            }),
          ),
        ),
      );
      pooledSettled.forEach((r) => {
        if (r.status === "fulfilled") out.push(...r.value);
      });
      if (out.length === 0) throw new Error("কোনো প্রশ্ন পাওয়া যায়নি — পরে আবার চেষ্টা করো।");
    }

    // Interleave so subjects alternate instead of appearing in blocks.
    return out.slice(0, data.count);
  });
