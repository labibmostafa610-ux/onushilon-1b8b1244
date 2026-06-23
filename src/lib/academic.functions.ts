// HSC academic MCQ generator. Calls Google Gemini API directly using GEMINI_API_KEY.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { callGeminiJSON, parseGeminiMcqJson, withRetry } from "./gemini.server";

export interface AcademicMCQ {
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

const Input = z.object({
  subjectName: z.string().min(1).max(120),
  paperName: z.string().min(1).max(120),
  chapterNames: z.array(z.string().min(1).max(200)).min(1).max(20),
  count: z.number().int().min(5).max(60),
});

function buildSystem(opts: {
  subjectName: string;
  paperName: string;
  chapterNames: string[];
  count: number;
}): string {
  const { subjectName, paperName, chapterNames, count } = opts;
  const chapterList = chapterNames.map((c, i) => `${i + 1}. ${c}`).join("\n");
  return `
You are the official HSC (Bangladesh) question bank retrieval engine for the 'Onushilon' educational platform.
NEVER invent random questions. Source questions strictly from NCTB HSC textbooks and the last 20 years of authentic HSC Board Exam Question Banks (Dhaka, Rajshahi, Chattogram, Cumilla, Jashore, Sylhet, Barishal, Dinajpur, Mymensingh boards) for the specified subject and paper.

Target Parameters:
- Subject: ${subjectName}
- Paper: ${paperName}
- Chapters (distribute questions across these, weighted by HSC board exam frequency):
${chapterList}

Strict Rules:
1. Every question MUST belong to one of the listed chapters of "${subjectName} — ${paperName}". No off-topic content.
2. Difficulty = real HSC board exam standard — not too easy, not admission-level hard. Mix of conceptual, factual, and short-numeric questions appropriate for HSC.
3. Output language strictly Bengali (বাংলা). Preserve standard scientific/technical terms as they appear in NCTB.
4. Provide EXACTLY ${count} questions — no more, no less.
5. Each question has EXACTLY 4 options in Bengali. "correctAnswer" must match one of the options verbatim.
6. "explanation" MUST be in Bengali AND cite either (a) the past HSC board exam year + board (e.g. "ঢাকা বোর্ড ২০১৯", "রাজশাহী বোর্ড ২০২২") OR (b) the exact NCTB textbook reference. No generic explanations.
7. No duplicate questions. Distribute across the listed chapters; do not stack all questions on one chapter.
8. For Physics 2nd Paper: include short-numeric problems but NO long multi-step calculations (HSC level only). For ICT: cover all listed chapters proportionally — networking, number systems, HTML, programming, database concepts.
`.trim();
}

export const generateAcademicQuestions = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<AcademicMCQ[]> => {
    const system = buildSystem(data);
    const prompt = `Retrieve EXACTLY ${data.count} authentic HSC board-standard MCQs as specified.
Return ONLY a raw JSON array (no markdown fences, no prose, no wrapper object) of this exact shape:
[{"question": string, "options": [string, string, string, string], "correctAnswer": string, "explanation": string}]`;

    return withRetry(async () => {
      const text = await callGeminiJSON({ system, prompt, maxOutputTokens: 8192, temperature: 0.4 });
      const arr = parseGeminiMcqJson<AcademicMCQ>(text, (item) => {
        const r = McqItem.safeParse(item);
        return r.success && r.data.options.length === 4 ? r.data : null;
      });
      if (arr.length === 0) throw new Error("Gemini produced no valid MCQs");
      return arr.slice(0, data.count);
    });
  });
