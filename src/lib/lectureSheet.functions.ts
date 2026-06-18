// Lecture Sheet generator — parallel chunked generation for speed + full scope.
import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

const Input = z.object({
  subject: z.string().min(1).max(120),
  chapter: z.string().min(1).max(200),
});

const MODEL = "google/gemini-2.5-flash";
const FALLBACK = "google/gemini-2.5-flash-lite";

const BASE_RULES = `
You are a master HSC + admission (BUET / DU / Medical) lecture-sheet author for Onushilon.
Write in Bengali (বাংলা). Output RAW Markdown only — never wrap the whole reply in code fences.
Math: inline $...$ and display $$...$$ (KaTeX). No raw LaTeX without delimiters.
No meta talk, no "আশা করি", no AI mention. Be compact and dense, no filler.
`.trim();

/* ----------------------------- chunk prompts ----------------------------- */

function indexPrompt(subject: string, chapter: string) {
  return `${BASE_RULES}

Subject: ${subject}
Chapter: ${chapter}

TASK: Produce ONLY the Index + 6–8 deep concept blocks for this chapter. Output exactly:

# ${chapter}

## কনসেপ্ট ইনডেক্স
1-sentence intro, then a markdown table with columns: ক্রম | কনসেপ্ট | গুরুত্ব
List 6–8 core concepts. Importance ⭐⭐⭐⭐⭐ / ⭐⭐⭐⭐ / ⭐⭐⭐ / ⭐⭐.

<!-- PAGE -->

For EACH concept (6–8 total) repeat this block:

## কনসেপ্ট {n}: {Name}
### তত্ত্ব ও সূত্র
Concise Bengali theory, key formulas in $$...$$, units, 2–3 highlighted shortcut lines using **bold**.
### উদাহরণ
2 worked problems: **প্রশ্ন:** … **সমাধান:** … **উত্তর:** …

Put <!-- PAGE --> AFTER every concept block (including the last one).
Do NOT output CQ or MCQ here — another worker handles them. Do NOT add any closing marker.`;
}

function cqPrompt(subject: string, chapter: string) {
  return `${BASE_RULES}

Subject: ${subject}
Chapter: ${chapter}

TASK: Produce ONLY the CQ section. Output exactly:

## সৃজনশীল প্রশ্ন (CQ)

Then EXACTLY 15 board-style CQ, numbered **১.** through **১৫.**.
Each CQ has a short উদ্দীপক (2–3 lines) then sub-questions. CRITICAL FORMAT — every sub-letter starts on its OWN line:

**১.** উদ্দীপক: …

ক) প্রশ্ন … (১)
খ) প্রশ্ন … (২)
গ) প্রশ্ন … (৩)
ঘ) প্রশ্ন … (৪)

Blank line then next CQ. Do NOT include headers other than the section heading. No closing marker.`;
}

function mcqPrompt(subject: string, chapter: string, startNum: number, count: number) {
  const isFirst = startNum === 1;
  const heading = isFirst ? `## বহুনির্বাচনী প্রশ্ন (MCQ)\n\n` : "";
  return `${BASE_RULES}

Subject: ${subject}
Chapter: ${chapter}

TASK: Produce ${count} MCQs for this chapter, numbered **${startNum}.** through **${startNum + count - 1}.**, ONE per block.
${isFirst ? "Begin your output with this heading line then a blank line:\n\n## বহুনির্বাচনী প্রশ্ন (MCQ)\n\nThen the questions." : "Output the questions directly with no extra heading or intro text."}

CRITICAL FORMAT for every question — each line stands ALONE on its own line, and there is ONE BLANK LINE between every question:

**${startNum}.** প্রশ্ন এক লাইনে …
- (i) অপশন
- (ii) অপশন
- (iii) অপশন
- (iv) অপশন
**উত্তর:** (iii)

(blank line)
**${startNum + 1}.** পরবর্তী প্রশ্ন …

Rules:
- Use Roman numerals (i), (ii), (iii), (iv) for options — NEVER ক/খ/গ/ঘ.
- The question number (e.g. **2.**) must start on its OWN new line — never inline after an option.
- Always include the **উত্তর:** line (frontend strips it and builds the Answer Key).
- Cover diverse difficulty. No duplicates. No closing marker.

${heading ? "" : ""}`;
}

/* ------------------------------ generation ------------------------------ */

async function genChunk(
  gateway: ReturnType<typeof createLovableAiGatewayProvider>,
  prompt: string,
  maxTokens: number,
) {
  async function call(model: string) {
    const { text } = await generateText({
      model: gateway(model),
      prompt,
      maxOutputTokens: maxTokens,
      temperature: 0.4,
    });
    let md = (text ?? "").trim();
    md = md.replace(/^```(?:markdown|md)?\s*/i, "").replace(/\s*```$/i, "").trim();
    if (md.replace(/\s+/g, "").length < 80) {
      throw new Error("empty chunk");
    }
    return md;
  }
  try {
    return await call(MODEL);
  } catch (e) {
    console.warn("[lectureSheet chunk] primary failed, retry lite:", String((e as any)?.message ?? e).slice(0, 160));
    return await call(FALLBACK);
  }
}

export const generateLectureSheet = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<{ markdown: string }> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

    const gateway = createLovableAiGatewayProvider(apiKey);
    const { subject, chapter } = data;

    try {
      // Run all four chunks in PARALLEL so total time ≈ slowest single call.
      const [indexPart, cqPart, mcq1, mcq2, mcq3] = await Promise.all([
        genChunk(gateway, indexPrompt(subject, chapter), 12000),
        genChunk(gateway, cqPrompt(subject, chapter), 10000),
        genChunk(gateway, mcqPrompt(subject, chapter, 1, 50), 10000),
        genChunk(gateway, mcqPrompt(subject, chapter, 51, 50), 10000),
        genChunk(gateway, mcqPrompt(subject, chapter, 101, 50), 10000),
      ]);

      const markdown = [
        indexPart.trim(),
        "<!-- PAGE -->",
        cqPart.trim(),
        "<!-- PAGE -->",
        mcq1.trim(),
        mcq2.trim(),
        mcq3.trim(),
        "<!-- COMPLETE_LECTURE_SHEET -->",
      ].join("\n\n");

      return { markdown };
    } catch (err: any) {
      const status = err?.statusCode ?? err?.status ?? err?.cause?.statusCode;
      if (status === 402) throw new Error("AI credits exhausted. Please add credits in workspace settings.");
      if (status === 429) throw new Error("Rate limit reached. Please try again shortly.");
      const detail = err?.responseBody ?? err?.cause?.message ?? err?.message ?? String(err);
      console.error("[lectureSheet] failed", { status, detail: String(detail).slice(0, 400) });
      throw new Error(`Lecture sheet generation failed: ${typeof detail === "string" ? detail.slice(0, 300) : JSON.stringify(detail).slice(0, 300)}`);
    }
  });
