// Lecture Sheet generator — structured high-density admission-grade markdown.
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
Produce ONE complete structured lecture sheet for the chapter below, in Bengali (বাংলা).

Subject: ${subject}
Chapter: ${chapter}

OUTPUT CONTRACT (STRICT):
- Output raw Markdown only. Do NOT wrap the whole sheet in code fences.
- Separate major sections with a line containing exactly: <!-- PAGE -->
- Math: inline $...$ and display $$...$$ (KaTeX). Never raw LaTeX without delimiters.
- Diagrams (only when truly useful): fenced \`\`\`svg blocks only.
- End the final line with exactly: <!-- COMPLETE_LECTURE_SHEET -->
- NEVER skip topics. NEVER stop mid-generation. Complete every page in one response.

STRUCTURE (HIGH DENSITY — quality + completeness):

# ${chapter}

## কনসেপ্ট ইনডেক্স
A short 1-sentence intro, then a markdown table: ক্রম | কনসেপ্ট | গুরুত্ব
List 6–8 core concepts. Importance ⭐⭐⭐⭐⭐ / ⭐⭐⭐⭐ / ⭐⭐⭐ / ⭐⭐.

<!-- PAGE -->

For EACH concept (6–8 total), one block:

## কনসেপ্ট {n}: {Name}
### তত্ত্ব ও সূত্র
Concise Bengali theory, key formulas in $$...$$, units, and 2–3 highlighted shortcut lines using **bold**.
### উদাহরণ
2 worked problems: **প্রশ্ন:** … **সমাধান:** … **উত্তর:** …

<!-- PAGE --> AFTER every concept block.

## সৃজনশীল প্রশ্ন (CQ)
EXACTLY 15 board-style CQ, numbered **১.** through **১৫.**.
Each CQ has a short উদ্দীপক (2–3 lines), then sub-questions.
CRITICAL FORMAT — every sub-letter MUST start on its OWN line (never inline paragraph):

**১.** উদ্দীপক: …

ক) প্রশ্ন … (১)
খ) প্রশ্ন … (২)
গ) প্রশ্ন … (৩)
ঘ) প্রশ্ন … (৪)

(Blank line, then next CQ.) End the section with **(উৎস: …)** if relevant.

<!-- PAGE -->

## বহুনির্বাচনী প্রশ্ন (MCQ)
EXACTLY 150 high-quality MCQs, numbered **1.** through **150.**, ONE per block.
Format strictly:

**1.** প্রশ্ন এক লাইনে …
- (ক) অপশন
- (খ) অপশন
- (গ) অপশন
- (ঘ) অপশন
**উত্তর:** (গ)

The frontend will automatically strip every "**উত্তর:** (X)" line and rebuild a compact Answer Key grid at the very end — but you MUST still include the **উত্তর:** line on every MCQ so the parser can collect it. Do NOT add a separate answer page yourself.

RULES:
- Bengali throughout; keep standard English technical terms.
- No meta talk, no "আশা করি", no mention of AI.
- Never wrap the whole output in \`\`\`markdown.
- Page separator exactly: <!-- PAGE -->
- Compact and dense — short paragraphs, no padding, no filler sentences.
- Complete EVERY page (Index → 6–8 Concepts → 15 CQ → 150 MCQ) and end with <!-- COMPLETE_LECTURE_SHEET -->.
`.trim();
}

export const generateLectureSheet = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<{ markdown: string }> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

    const gateway = createLovableAiGatewayProvider(apiKey);
    const system = buildSystem(data.subject, data.chapter);
    const prompt = `Generate the complete lecture sheet now for "${data.chapter}" (${data.subject}). Follow the contract exactly. Output raw Bengali markdown only. This is a max_output_tokens=65536 task — finish the full Index, 6–8 concepts, 15 CQ and 150 MCQ, and end with <!-- COMPLETE_LECTURE_SHEET -->. Do not stop early.`;

    async function tryModel(modelId: string) {
      const { text, finishReason } = await generateText({
        model: gateway(modelId),
        system,
        prompt,
        maxOutputTokens: 65536,
        temperature: 0.4,
      });
      let md = (text ?? "").trim();
      md = md.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();
      if (md.replace(/\s+/g, "").length < 200) {
        throw new Error("Model returned empty/insufficient content");
      }
      if (finishReason === "length" || !md.includes("<!-- COMPLETE_LECTURE_SHEET -->")) {
        throw new Error("Model output was cut off before completion");
      }
      return md;
    }

    try {
      try {
        const md = await tryModel("google/gemini-2.5-flash");
        return { markdown: md };
      } catch (inner) {
        console.warn("[lectureSheet] primary model failed, retrying", String((inner as any)?.message ?? inner).slice(0, 200));
        const md = await tryModel("google/gemini-3.1-flash-lite-preview");
        return { markdown: md };
      }
    } catch (err: any) {
      const status = err?.statusCode ?? err?.status ?? err?.cause?.statusCode;
      if (status === 402) throw new Error("AI credits exhausted. Please add credits in workspace settings.");
      if (status === 429) throw new Error("Rate limit reached. Please try again shortly.");
      const detail = err?.responseBody ?? err?.cause?.message ?? err?.message ?? String(err);
      console.error("[lectureSheet] failed", { status, detail: String(detail).slice(0, 400) });
      throw new Error(`Lecture sheet generation failed: ${typeof detail === "string" ? detail.slice(0, 300) : JSON.stringify(detail).slice(0, 300)}`);
    }
  });
