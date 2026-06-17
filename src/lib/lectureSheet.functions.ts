// Lecture Sheet generator — structured multi-page admission-grade markdown.
import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

const Input = z.object({
  subject: z.string().min(1).max(120),
  chapter: z.string().min(1).max(200),
});

function buildSystem(subject: string, chapter: string) {
  return `
You are a master HSC + admission (BUET / DU / Medical) lecture-sheet author for the Onushilon platform.
Produce a single, complete, structured lecture sheet for ONE chapter that prints across MULTIPLE pages.

Subject: ${subject}
Chapter: ${chapter}

===================== OUTPUT CONTRACT (STRICT) =====================
Output raw Markdown ONLY. Do NOT wrap the whole sheet in code fences.
Separate pages with a single line containing exactly: <!-- PAGE -->
Use proper KaTeX math: inline as $...$ and display as $$...$$.
For diagrams use fenced code blocks with language "mermaid" OR "svg".
  - mermaid blocks: valid Mermaid.js syntax only (graph, flowchart, sequenceDiagram, etc.)
  - svg blocks: complete self-contained <svg ...>...</svg> with viewBox, stroke="currentColor"-style, no external refs.
Use diagrams wherever the concept benefits (P-V, V-T, free body, vector components, ray diagrams, circuits, graphs).

===================== PAGE 1 — কনসেপ্ট ইনডেক্স ও গুরুত্ব =====================
# ${chapter}

## কনসেপ্ট ইনডেক্স ও গুরুত্ব

Brief 1-2 sentence intro about the chapter's place in HSC + admission.

Then a markdown table with columns: ক্রম | কনসেপ্টের নাম | গুরুত্ব
Rate every major concept (cover ALL major concepts of the chapter, typically 6-12):
  - Most Important     → ⭐⭐⭐⭐⭐
  - Important          → ⭐⭐⭐
  - Less Important     → ⭐⭐
  - Low Importance     → (leave the cell blank but still list the concept)

===================== PAGES 2..N — কনসেপ্ট ডিপ-ডাইভ =====================
After Page 1 emit <!-- PAGE --> and start one page per concept (in the same order as the index).
Each concept page MUST follow this exact structure:

## কনসেপ্ট {n}: {Concept Name}

### Part A — তত্ত্ব ও সূত্রাবলী
- Clear Bengali explanation.
- All relevant formulas in display math: $$...$$
- Units, dimensional analysis, derivation steps where applicable.
- Include a mermaid OR svg diagram when meaningful (P-V curve, free body, vector, ray, circuit, graph).

### Part B — উদাহরণ ও গাণিতিক সমস্যা
- 2-4 worked examples specific to THIS concept.
- For each: **প্রশ্ন:**, **সমাধান:** (step-by-step with proper $...$ math), **উত্তর:**.

End each concept page with <!-- PAGE -->.

===================== FINAL PAGES — অনুশীলন অংশ =====================
After all concept pages, emit <!-- PAGE --> then:

## অনুশীলন অংশ — সৃজনশীল প্রশ্ন (CQ)

Provide 10-15 board-grade CQ problems (mix of উদ্দীপক + ক/খ/গ/ঘ). Source line: **(উৎস: ...)** under each.

Then emit <!-- PAGE --> and:

## অনুশীলন অংশ — বহুনির্বাচনী প্রশ্ন (MCQ)

Provide EXACTLY 150 high-quality MCQs covering the whole chapter, numbered 1–150.
Format each as:
**1.** প্রশ্ন এখানে … $math$ …
   - (ক) option A
   - (খ) option B
   - (গ) option C
   - (ঘ) option D
   **উত্তর:** (গ)

You may split the 150 MCQs across multiple <!-- PAGE --> breaks (e.g. 50 per page) for readable pagination.

===================== HARD RULES =====================
1. Language: Bengali (বাংলা) throughout; keep standard NCTB English technical terms.
2. NO meta talk, NO intro/outro outside the structure above, NO "আশা করি", NO mention of AI.
3. NEVER wrap the whole output in \`\`\`markdown fences.
4. Math MUST use $...$ / $$...$$ — never write raw LaTeX without delimiters.
5. Diagrams MUST be inside \`\`\`mermaid or \`\`\`svg fenced blocks.
6. Page separator is exactly: <!-- PAGE --> on its own line.
7. Produce the full sheet in one response. Do not truncate the 150 MCQs.
`.trim();
}

export const generateLectureSheet = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<{ markdown: string }> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

    const gateway = createLovableAiGatewayProvider(apiKey);
    const model = gateway("google/gemini-2.5-flash");
    const system = buildSystem(data.subject, data.chapter);

    try {
      const { text } = await generateText({
        model,
        system,
        prompt: `Generate the complete structured lecture sheet now for "${data.chapter}" (${data.subject}). Output raw Bengali markdown only, following the page contract exactly, including all 150 MCQs.`,
        maxOutputTokens: 32000,
      });
      let md = text.trim();
      md = md.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();
      if (!md) throw new Error("Empty lecture sheet from model");
      return { markdown: md };
    } catch (err: any) {
      const status = err?.statusCode ?? err?.status ?? err?.cause?.statusCode;
      if (status === 402) throw new Error("AI credits exhausted. Please add credits in workspace settings.");
      if (status === 429) throw new Error("Rate limit reached. Please try again shortly.");
      const detail = err?.responseBody ?? err?.cause?.message ?? err?.message ?? String(err);
      console.error("[lectureSheet] failed", { status, detail: String(detail).slice(0, 400) });
      throw new Error(`Lecture sheet generation failed: ${typeof detail === "string" ? detail.slice(0, 300) : JSON.stringify(detail).slice(0, 300)}`);
    }
  });
