// HSC academic MCQ generator for subjects where no questions are uploaded
// (currently ICT and Physics 2nd Paper). Uses Lovable AI Gateway directly,
// same retrieval-style approach as the Onushilon admission generator.
import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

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

async function withRetry<T>(fn: () => Promise<T>, tries = 3, baseDelayMs = 600): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i < tries - 1) await new Promise((r) => setTimeout(r, baseDelayMs * (i + 1)));
    }
  }
  throw lastErr;
}

export const generateAcademicQuestions = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<AcademicMCQ[]> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

    const gateway = createLovableAiGatewayProvider(apiKey);
    const model = gateway("google/gemini-2.5-flash");
    const system = buildSystem(data);

    return withRetry(async () => {
      try {
        const { text } = await generateText({
          model,
          system,
          prompt: `Retrieve EXACTLY ${data.count} authentic HSC board-standard MCQs as specified.
Return ONLY a raw JSON array (no markdown fences, no prose, no wrapper object) of this exact shape:
[{"question": string, "options": [string, string, string, string], "correctAnswer": string, "explanation": string}]`,
        });

        let raw = text.trim();
        raw = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
        const start = raw.indexOf("[");
        const end = raw.lastIndexOf("]");
        if (start === -1 || end === -1 || end < start) {
          throw new Error("Model did not return a JSON array");
        }
        const parsed = JSON.parse(raw.slice(start, end + 1)) as unknown;
        const arr = z.array(McqItem).parse(parsed).filter(
          (q) => q && Array.isArray(q.options) && q.options.length === 4,
        );
        if (arr.length === 0) throw new Error("Empty MCQ array from model");
        return arr.slice(0, data.count);
      } catch (err: any) {
        const status = err?.statusCode ?? err?.status ?? err?.cause?.statusCode;
        if (status === 402) throw new Error("AI credits exhausted. Please add credits in workspace settings.");
        if (status === 429) throw new Error("Rate limit reached. Please try again shortly.");
        const detail = err?.responseBody ?? err?.cause?.message ?? err?.message ?? String(err);
        console.error("[academic] batch failed", { status, name: err?.name, detail: String(detail).slice(0, 400) });
        throw new Error(
          `Academic fetch failed (${status ?? "no-status"}): ${typeof detail === "string" ? detail.slice(0, 300) : JSON.stringify(detail).slice(0, 300)}`,
        );
      }
    });
  });
