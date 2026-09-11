import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  callGeminiJSON,
  callGeminiVisionJSON,
  parseGeminiMcqJson,
  parseGeminiObjectJson,
  withRetry,
} from "./gemini.server";
import { AdmissionType } from "./onushilon.functions";

export interface WrittenQuestionDTO {
  question: string;
  marks: number;
  solution: string;
  subject: string;
  chapter: string;
}

const RawWritten = z.object({
  question: z.string().min(4),
  marks: z.number().int().min(1).max(20).optional(),
  solution: z.string().min(1),
});

const Selection = z.object({
  subject: z.string().min(1).max(120),
  chapters: z.array(z.string().min(1).max(200)).min(1).max(12),
});

const WrittenInput = z.object({
  admissionType: AdmissionType,
  selections: z.array(Selection).min(1).max(6),
  count: z.number().int().min(2).max(30),
});

const ADMISSION_LABEL: Record<z.infer<typeof AdmissionType>, string> = {
  varsity: "বিশ্ববিদ্যালয় (DU/GST) ভর্তি",
  engineering: "ইঞ্জিনিয়ারিং (BUET/RUET/KUET/CUET) ভর্তি",
  medical: "মেডিকেল ভর্তি",
};

function buildSystem(admissionType: z.infer<typeof AdmissionType>, subject: string, chapters: string[], count: number) {
  return `
You are the WRITTEN (CQ / problem-solving) question engine of the 'Onushilon' admission platform.
Standard: ${ADMISSION_LABEL[admissionType]} written/derivation level — analytical, multi-step problems that a student solves on paper.
Subject: ${subject}
Chapters (STRICT scope): ${chapters.join(", ")}

Rules:
1. Produce EXACTLY ${count} written problems, strictly inside the listed chapters.
2. Every question must be solvable on paper with pen — numerical problems, derivations, proofs, or structured explanation. No MCQ, no options.
3. Ground every fact/formula in the official NCTB HSC textbook. Zero hallucination.
4. Language: Bengali script only (numbers and units may be standard notation).
5. Each item: "question" (the problem, include all given data), "marks" (integer 3–10 by difficulty), "solution" (full step-by-step model answer in Bengali with the final answer clearly stated).
6. MATH FORMAT: every formula/symbol as valid KaTeX LaTeX inside $...$ or $$...$$. In JSON, every LaTeX backslash MUST be doubled (write "\\\\frac{1}{2}").
`.trim();
}

async function fetchWrittenBatch(
  admissionType: z.infer<typeof AdmissionType>,
  subject: string,
  chapters: string[],
  count: number,
): Promise<WrittenQuestionDTO[]> {
  const system = buildSystem(admissionType, subject, chapters, count);
  const prompt = `Return ONLY a raw JSON array of exactly ${count} items:
[{"question": string, "marks": number, "solution": string}]`;

  return withRetry(async () => {
    const text = await callGeminiJSON({
      system,
      prompt,
      maxOutputTokens: Math.min(12288, Math.max(3072, count * 1100)),
      temperature: 0.4,
      timeoutMs: 40_000,
      traceChapterId: `written:${admissionType}:${subject}`,
    });
    const arr = parseGeminiMcqJson<z.infer<typeof RawWritten>>(text, (item) => {
      const r = RawWritten.safeParse(item);
      return r.success ? r.data : null;
    });
    if (arr.length === 0) throw new Error("Gemini produced no written questions");
    return arr.slice(0, count).map((q) => ({
      question: q.question,
      marks: q.marks ?? 5,
      solution: q.solution,
      subject,
      chapter: chapters.join(", "),
    }));
  }, 2);
}

export const generateWrittenExam = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => WrittenInput.parse(input))
  .handler(async ({ data }): Promise<WrittenQuestionDTO[]> => {
    const n = data.selections.length;
    const base = Math.floor(data.count / n);
    const plan = data.selections.map((sel, i) => ({
      ...sel,
      count: Math.max(1, base + (i < data.count - base * n ? 1 : 0)),
    }));

    const settled = await Promise.allSettled(
      plan.map((p) => fetchWrittenBatch(data.admissionType, p.subject, p.chapters, p.count)),
    );

    const out: WrittenQuestionDTO[] = [];
    settled.forEach((r, i) => {
      if (r.status === "fulfilled") out.push(...r.value);
      else console.error(`[written] "${plan[i]?.subject}" failed`, r.reason);
    });

    if (out.length === 0) throw new Error("লিখিত প্রশ্ন তৈরি করা যায়নি — পরে আবার চেষ্টা করো।");
    return out.slice(0, data.count);
  });

// ── Evaluation of one handwritten answer photo ─────────────────────────────
const EvalInput = z.object({
  question: z.string().min(1).max(4000),
  solution: z.string().min(1).max(8000),
  marks: z.number().int().min(1).max(20),
  /** data URL of the student's answer photo */
  image: z.string().min(50).max(4_000_000),
});

export interface WrittenEvalDTO {
  awarded: number;
  feedback: string;
}

const EVAL_SYSTEM = `
You are a strict but fair Bangladeshi admission-exam written-answer examiner.
The image contains a student's handwritten solution (Bengali/English mixed, math work).
Read the handwriting carefully, follow the mathematical steps, and grade against the model solution.
Grading policy:
- Award partial marks for correct method even if the final answer is wrong.
- 0 marks if the page is blank, unreadable, or unrelated to the question.
- Be concise and encouraging in the feedback, ALWAYS in Bengali, mentioning the exact mistake and the correct final answer.
Return ONLY JSON: {"awarded": number, "feedback": string}
"awarded" must be a number between 0 and the maximum marks (halves allowed).
`.trim();

export const evaluateWrittenAnswer = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => EvalInput.parse(input))
  .handler(async ({ data }): Promise<WrittenEvalDTO> => {
    const comma = data.image.indexOf(",");
    const header = data.image.slice(0, comma);
    const b64 = comma === -1 ? data.image : data.image.slice(comma + 1);
    const mimeMatch = /data:([^;]+);/.exec(header);
    const mimeType = mimeMatch?.[1] ?? "image/jpeg";

    const prompt = `প্রশ্ন (পূর্ণমান ${data.marks}):
${data.question}

আদর্শ সমাধান:
${data.solution}

শিক্ষার্থীর হাতে লেখা উত্তরের ছবি নিচে দেওয়া আছে। মূল্যায়ন করো এবং শুধু JSON দাও: {"awarded": number, "feedback": string}`;

    try {
      const raw = await callGeminiVisionJSON({
        system: EVAL_SYSTEM,
        prompt,
        images: [{ mimeType, data: b64 }],
        maxOutputTokens: 1024,
        temperature: 0.15,
        timeoutMs: 45_000,
        traceChapterId: "written-eval",
      });
      const parsed = parseGeminiObjectJson<{ awarded?: number; feedback?: string }>(raw);
      const awardedRaw = Number(parsed.awarded ?? 0);
      const awarded = Number.isFinite(awardedRaw)
        ? Math.max(0, Math.min(data.marks, Math.round(awardedRaw * 2) / 2))
        : 0;
      return { awarded, feedback: parsed.feedback?.trim() || "মূল্যায়ন সম্পন্ন হয়েছে।" };
    } catch (err) {
      console.error("[written] evaluation failed", err);
      return { awarded: 0, feedback: "এই উত্তরটি মূল্যায়ন করা যায়নি — ছবিটি স্পষ্ট নয় বা সার্ভারে সমস্যা হয়েছে।" };
    }
  });
