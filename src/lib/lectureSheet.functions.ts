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
Produce ONE complete structured lecture sheet for the chapter below, in Bengali (বাংলা).

Subject: ${subject}
Chapter: ${chapter}

OUTPUT CONTRACT (STRICT):
- Output raw Markdown only. Do NOT wrap the whole sheet in code fences.
- Separate pages with a line containing exactly: <!-- PAGE -->
- Math: inline $...$ and display $$...$$ (KaTeX). Never raw LaTeX without delimiters.
- Diagrams (only when truly useful): fenced \`\`\`mermaid or \`\`\`svg blocks.

STRUCTURE (keep it tight — quality over volume):

# ${chapter}

## কনসেপ্ট ইনডেক্স
A short 1-sentence intro, then a markdown table: ক্রম | কনসেপ্ট | গুরুত্ব
List 5–8 core concepts. Importance ⭐⭐⭐⭐⭐ / ⭐⭐⭐ / ⭐⭐.

<!-- PAGE -->

For EACH concept (5–8 total), one page:

## কনসেপ্ট {n}: {Name}
### তত্ত্ব ও সূত্র
Concise Bengali theory, key formulas in $$...$$, units, 1 small diagram if it really helps.
### উদাহরণ
2 worked problems: **প্রশ্ন:** … **সমাধান:** … **উত্তর:** …

<!-- PAGE --> after each concept.

## সৃজনশীল প্রশ্ন (CQ)
6 board-style CQ with উদ্দীপক + ক/খ/গ/ঘ. End with **(উৎস: …)**.

<!-- PAGE -->

## বহুনির্বাচনী প্রশ্ন (MCQ)
Exactly 30 high-quality MCQs, numbered 1–30:
**1.** প্রশ্ন …
   - (ক) … - (খ) … - (গ) … - (ঘ) …
   **উত্তর:** (গ)

RULES:
- Bengali throughout; keep standard English technical terms.
- No meta talk, no "আশা করি", no mention of AI.
- Never wrap whole output in \`\`\`markdown.
- Page separator exactly: <!-- PAGE -->
- Be concise — do not pad. Finish the full sheet in one response.
`.trim();
}

export const generateLectureSheet = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<{ markdown: string }> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

    const gateway = createLovableAiGatewayProvider(apiKey);
    const system = buildSystem(data.subject, data.chapter);
    const prompt = `Generate the complete lecture sheet now for "${data.chapter}" (${data.subject}). Follow the page contract exactly. Output raw Bengali markdown only.`;

    async function tryModel(modelId: string) {
      const { text } = await generateText({
        model: gateway(modelId),
        system,
        prompt,
        maxOutputTokens: 12000,
      });
      let md = (text ?? "").trim();
      md = md.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();
      // Whitespace / near-empty guard
      if (md.replace(/\s+/g, "").length < 200) {
        throw new Error("Model returned empty/insufficient content");
      }
      return md;
    }

    try {
      try {
        const md = await tryModel("google/gemini-3-flash-preview");
        return { markdown: md };
      } catch (inner) {
        console.warn("[lectureSheet] primary model failed, retrying", String((inner as any)?.message ?? inner).slice(0, 200));
        const md = await tryModel("google/gemini-2.5-flash");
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
