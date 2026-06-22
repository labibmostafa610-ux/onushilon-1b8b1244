import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

export const AdmissionType = z.enum(["varsity", "medical", "engineering"]);
export type AdmissionType = z.infer<typeof AdmissionType>;

export interface OnushilonMCQ {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

const McqItem = z.object({
  question: z.string(),
  options: z.array(z.string()).length(4),
  correctAnswer: z.string(),
  explanation: z.string(),
});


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
      return "Extract HARD, deep, exception-heavy questions matching real DGHS medical admission standard. Biology MUST be the hardest — fine textbook detail, exceptions, line-by-line Gazi Asmal / Abul Hasan / NCTB facts, tricky options. Physics and Chemistry must be CONCEPTUAL and SHORT-calculation only — NO long multi-step math, NO calculator-required arithmetic, NO heavy logarithms/trigonometry; favor formula-recall, unit analysis, and 1-2 step numericals solvable mentally. Overall difficulty equal to engineering standard, but reframed for a no-calculator, biology-heavy exam.";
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
You are the official question bank retrieval engine for the 'Onushilon' educational platform.
Your absolute restriction is to NEVER invent, imagine, or create any new questions.
You must strictly source and deliver questions directly from official NCTB textbooks and the last 20 years of authentic University Admission Question Banks in Bangladesh.

Target Parameters:
- Subject: ${subject}
${paper ? `- Paper: ${paper}` : ""}
${chapter ? `- Chapter: ${chapter}` : ""}
- Admission Type: ${admissionType} (${guideline})

Strict Rules:
1. ${scopeLine}
2. Do not paraphrase core concepts to the point where they lose their original exam context.
3. Output language must be strictly in Bengali script.
4. Provide EXACTLY ${count} questions — no more, no less.
5. Each question must have exactly 4 options in Bengali. "correctAnswer" must match one of the options verbatim.
6. "explanation" MUST be in Bengali AND must cite either (a) a past admission exam year + institution (e.g. "ঢাবি ক ২০১৮", "BUET ২০১৫", "মেডিকেল ২০১৯") OR (b) the exact NCTB textbook reference line. No generic explanations.
7. ABSOLUTELY NO generic, easy school-level, or invented questions. Engineering = HARD complex analytical/numerical problems, long math allowed. Medical = HARD overall, biology hardest with deep textbook detail and exceptions; physics/chemistry conceptual + short no-calculator numericals only (no long math). Varsity = MEDIUM, calculator-free, conceptual or short-derivation.
8. Mutually exclusive admission standards — never put long multi-step math into medical physics/chemistry; never water down engineering with trivial school questions; never push varsity beyond medium difficulty.
`.trim();
}

async function withRetry<T>(fn: () => Promise<T>, tries = 3, baseDelayMs = 600): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i < tries - 1) {
        await new Promise((r) => setTimeout(r, baseDelayMs * (i + 1)));
      }
    }
  }
  throw lastErr;
}

async function fetchBatch(args: {
  apiKey: string;
  admissionType: AdmissionType;
  subject: string;
  paper?: string;
  chapter?: string;
  count: number;
  scope: "chapter" | "subject" | "mock-segment";
}): Promise<OnushilonMCQ[]> {
  const { apiKey, count } = args;
  const gateway = createLovableAiGatewayProvider(apiKey);
  const model = gateway("google/gemini-2.5-flash");
  const system = buildSystem(args);

  return withRetry(async () => {
    try {
      const { text, finishReason, usage } = await generateText({
        model,
        system,
        prompt: `Retrieve EXACTLY ${count} authentic admission MCQs as specified.
Return ONLY a raw JSON array (no markdown fences, no prose, no wrapper object) of this exact shape:
[{"question": string, "options": [string, string, string, string], "correctAnswer": string, "explanation": string}]`,
        maxOutputTokens: 8192,
        temperature: 0.4,
      });

      let raw = (text ?? "").trim();
      if (!raw) {
        console.error("[onushilon] empty model response", { finishReason, usage });
        throw new Error("Model returned empty response");
      }
      raw = raw
        .replace(/```json\s*/gi, "")
        .replace(/```\s*/g, "")
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
        .trim();
      const start = raw.indexOf("[");
      const end = raw.lastIndexOf("]");
      if (start === -1 || end === -1 || end < start) {
        console.error("[onushilon] no JSON array", { snippet: raw.slice(0, 300), finishReason });
        throw new Error("Model did not return a JSON array");
      }
      let json = raw.slice(start, end + 1).replace(/,\s*}/g, "}").replace(/,\s*]/g, "]");
      let parsed: unknown;
      try {
        parsed = JSON.parse(json);
      } catch {
        console.error("[onushilon] JSON parse failed", { snippet: json.slice(0, 300) });
        throw new Error("Model response was not valid JSON");
      }
      if (!Array.isArray(parsed)) throw new Error("Model response was not an array");
      const arr: OnushilonMCQ[] = [];
      for (const item of parsed) {
        const r = McqItem.safeParse(item);
        if (r.success && r.data.options.length === 4) arr.push(r.data);
      }
      if (arr.length === 0) {
        console.error("[onushilon] zero valid MCQs", { rawCount: parsed.length });
        throw new Error("Model produced no valid MCQs");
      }
      return arr.slice(0, count);
    } catch (err: any) {
      const status = err?.statusCode ?? err?.status ?? err?.cause?.statusCode;
      if (status === 402) throw new Error("AI credits exhausted. Please add credits in workspace settings.");
      if (status === 429) throw new Error("Rate limit reached. Please try again shortly.");
      const detail =
        err?.responseBody ?? err?.cause?.message ?? err?.message ?? String(err);
      console.error("[onushilon] batch failed", { status, name: err?.name, detail: String(detail).slice(0, 400) });
      throw new Error(
        `Onushilon fetch failed (${status ?? "no-status"}): ${typeof detail === "string" ? detail.slice(0, 300) : JSON.stringify(detail).slice(0, 300)}`,
      );
    }
  });
}

// ── Offline Paper Maker (academic, chapter-targeted, custom count) ────────
const OfflinePaperInput = z.object({
  subject: z.string().min(1).max(160),
  paper: z.string().min(1).max(120).optional(),
  chapter: z.string().min(1).max(200),
  count: z.number().int().min(5).max(100),
});

export const generateOfflinePaper = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => OfflinePaperInput.parse(input))
  .handler(async ({ data }): Promise<OnushilonMCQ[]> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");
    const BATCH = 25;
    const batches: number[] = [];
    let remaining = data.count;
    while (remaining > 0) {
      batches.push(Math.min(BATCH, remaining));
      remaining -= BATCH;
    }
    const settled = await Promise.allSettled(
      batches.map((c) =>
        fetchBatch({
          apiKey,
          admissionType: "varsity",
          subject: data.subject,
          paper: data.paper,
          chapter: data.chapter,
          count: c,
          scope: "chapter",
        }),
      ),
    );
    const all: OnushilonMCQ[] = [];
    for (const s of settled) {
      if (s.status === "fulfilled") all.push(...s.value);
      else console.error("[offline-paper] batch failed", s.reason);
    }
    if (all.length === 0) throw new Error("কোনো প্রশ্ন তৈরি করা যায়নি — পরে আবার চেষ্টা করো।");
    return all.slice(0, data.count);
  });

// ── Legacy: chapter-targeted fetch (used by Live Room) ────────────────────
const LegacyInput = z.object({
  subject: z.string().min(1).max(120),
  paper: z.string().min(1).max(120),
  chapter: z.string().min(1).max(200),
  admissionType: AdmissionType,
});

export const generateOnushilonQuestions = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => LegacyInput.parse(input))
  .handler(async ({ data }): Promise<OnushilonMCQ[]> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");
    return fetchBatch({
      apiKey,
      admissionType: data.admissionType,
      subject: data.subject,
      paper: data.paper,
      chapter: data.chapter,
      count: 22,
      scope: "chapter",
    });
  });

// ── Subject-wise Practice: 50 MCQs of one subject ─────────────────────────
const PracticeInput = z.object({
  admissionType: AdmissionType,
  subject: z.string().min(1).max(120),
});

export const generateAdmissionPractice = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => PracticeInput.parse(input))
  .handler(async ({ data }): Promise<OnushilonMCQ[]> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

    // Split into 2 parallel batches of 25 for reliability and richer coverage.
    const [a, b] = await Promise.all([
      fetchBatch({
        apiKey,
        admissionType: data.admissionType,
        subject: data.subject,
        count: 25,
        scope: "subject",
      }),
      fetchBatch({
        apiKey,
        admissionType: data.admissionType,
        subject: data.subject,
        count: 25,
        scope: "subject",
      }),
    ]);
    return [...a, ...b].slice(0, 50);
  });

// ── Full Mock Test: 100 MCQs spanning multiple subjects ───────────────────
const MockInput = z.object({ admissionType: AdmissionType });

export interface MockSegment {
  subject: string;
  questions: OnushilonMCQ[];
}

export const generateAdmissionMockTest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => MockInput.parse(input))
  .handler(async ({ data }): Promise<MockSegment[]> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

    const plan = MOCK_DISTRIBUTION[data.admissionType];
    const settled = await Promise.allSettled(
      plan.map((seg) =>
        fetchBatch({
          apiKey,
          admissionType: data.admissionType,
          subject: seg.subject,
          count: seg.count,
          scope: "mock-segment",
        }).then((questions) => ({ subject: seg.subject, questions })),
      ),
    );
    const results: MockSegment[] = [];
    for (let i = 0; i < settled.length; i++) {
      const s = settled[i];
      if (s.status === "fulfilled") {
        results.push(s.value);
      } else {
        console.error(`[onushilon] mock segment "${plan[i].subject}" failed`, s.reason);
        // Keep the segment with an empty question list so the test still launches.
        results.push({ subject: plan[i].subject, questions: [] });
      }
    }
    const total = results.reduce((n, r) => n + r.questions.length, 0);
    if (total === 0) throw new Error("Failed to fetch Onushilon questions.");
    return results;
  });
