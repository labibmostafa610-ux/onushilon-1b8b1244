// Lecture Sheet generator — compact structured admission-grade markdown.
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
You are a master HSC + admission lecture-sheet author for the Onushilon platform.
Produce ONE complete structured lecture sheet for the chapter below, in Bengali (বাংলা).

Subject: ${subject}
Chapter: ${chapter}

OUTPUT CONTRACT (STRICT):
- Output raw Markdown only. Do NOT wrap the whole sheet in code fences.
- Separate major sections with a line containing exactly: <!-- PAGE -->
- Math: inline $...$ and display $$...$$ (KaTeX).
- End the final line with exactly: <!-- COMPLETE_LECTURE_SHEET -->
- Be COMPACT and DENSE. Finish in one response. Do NOT stop mid-generation.

STRUCTURE:

# ${chapter}

## কনসেপ্ট ইনডেক্স
1-sentence intro, then table: ক্রম | কনসেপ্ট | গুরুত্ব
List 5–6 core concepts. Importance ⭐⭐⭐⭐⭐ / ⭐⭐⭐⭐ / ⭐⭐⭐.

<!-- PAGE -->

For EACH concept (5–6 total):

## কনসেপ্ট {n}: {Name}
### তত্ত্ব ও সূত্র
Concise Bengali theory (4–6 lines), key formulas in $$...$$, 1–2 shortcut **bold** lines.
### উদাহরণ
1 worked problem: **প্রশ্ন:** … **সমাধান:** … **উত্তর:** …

<!-- PAGE --> AFTER every concept block.

## সৃজনশীল প্রশ্ন (CQ)
EXACTLY 5 board-style CQ, numbered **১.**–**৫.**.
Each CQ: short উদ্দীপক (2 lines), then sub-questions, each on its OWN line:

**১.** উদ্দীপক: …

ক) … (১)
খ) … (২)
গ) … (৩)
ঘ) … (৪)

<!-- PAGE -->

## বহুনির্বাচনী প্রশ্ন (MCQ)
EXACTLY 40 MCQs, numbered **1.**–**40.**, format:

**1.** প্রশ্ন …
- (ক) অপশন
- (খ) অপশন
- (গ) অপশন
- (ঘ) অপশন
**উত্তর:** (গ)

Frontend strips "**উত্তর:** (X)" lines and builds the answer key — you MUST still include each উত্তর line.

RULES:
- Bengali throughout; English technical terms OK.
- No meta talk, no AI mention.
- Page separator exactly: <!-- PAGE -->
- Short paragraphs, no filler.
- End with <!-- COMPLETE_LECTURE_SHEET -->.
`.trim();
}

export const generateLectureSheet = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<{ markdown: string }> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

    const gateway = createLovableAiGatewayProvider(apiKey);
    const system = buildSystem(data.subject, data.chapter);
    const prompt = `Generate the complete compact lecture sheet now for "${data.chapter}" (${data.subject}). Output raw Bengali markdown only. Finish the full Index, 5–6 concepts, 5 CQ and 40 MCQ in one response, and end with <!-- COMPLETE_LECTURE_SHEET -->. Stay compact so you finish.`;

    async function tryModel(modelId: string, strict: boolean) {
      const { text, finishReason } = await generateText({
        model: gateway(modelId),
        system,
        prompt,
        maxOutputTokens: 16384,
        temperature: 0.4,
      });
      let md = (text ?? "").trim();
      md = md.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();
      if (md.replace(/\s+/g, "").length < 200) {
        throw new Error("Model returned empty/insufficient content");
      }
      if (strict && finishReason === "length") {
        throw new Error("Model output was cut off before completion");
      }
      if (!md.includes("<!-- COMPLETE_LECTURE_SHEET -->")) {
        md += "\n\n<!-- COMPLETE_LECTURE_SHEET -->";
      }
      return md;
    }

    try {
      try {
        const md = await tryModel("google/gemini-2.5-flash", true);
        return { markdown: md };
      } catch (inner) {
        console.warn("[lectureSheet] primary failed, retrying lite", String((inner as any)?.message ?? inner).slice(0, 200));
        const md = await tryModel("google/gemini-2.5-flash-lite", false);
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
