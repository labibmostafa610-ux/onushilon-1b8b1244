// Lecture Sheet generator — parallel chunked generation for speed + full scope.
// Uses direct Gemini API (GEMINI_API_KEY), bypassing Lovable AI Gateway.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { callGeminiText } from "./gemini.server";

const Input = z.object({
  subject: z.string().min(1).max(120),
  chapter: z.string().min(1).max(200),
});

const MODEL = "gemini-2.5-flash";
const FALLBACK = "gemini-2.5-flash-lite";

const BASE_RULES = `
You are a master HSC + admission (BUET / DU / Medical) lecture-sheet author for Onushilon.
Write in Bengali (বাংলা). Output RAW Markdown only — never wrap the whole reply in code fences.
Math: inline $...$ and display $$...$$ (KaTeX). No raw LaTeX without delimiters.
No meta talk, no "আশা করি", no AI mention.

WRITING STYLE — readability first:
- Explain in depth, like a senior teacher walking a student through the topic. Avoid one-line definitions; expand with intuition, "কেন", "কীভাবে", real-life analogy, and edge cases.
- Use SHORT paragraphs (2–4 sentences max). Add a blank line between paragraphs.
- Break ideas into bullet lists (\`- \`) and sub-bullets when listing properties, conditions, or steps.
- Use \`### সাব-হেডিং\` liberally inside each concept to separate সংজ্ঞা / ব্যাখ্যা / সূত্র / শর্ত / প্রয়োগ / সাধারণ ভুল.
- Highlight key terms with **bold**, and put every important formula on its OWN $$...$$ display line with a blank line above and below.
- Never pack multiple ideas into one long paragraph. Breathing room > density.
`.trim();

/* ----------------------------- chunk prompts ----------------------------- */

function indexPrompt(subject: string, chapter: string) {
  return `Subject: ${subject}
Chapter: ${chapter}

TASK: Produce ONLY the Index + 6–8 DEEPLY EXPLAINED concept blocks for this chapter. Output exactly:

# ${chapter}

## কনসেপ্ট ইনডেক্স
2–3 sentence intro paragraph, then a markdown table with columns: ক্রম | কনসেপ্ট | গুরুত্ব
List 6–8 core concepts. Importance ⭐⭐⭐⭐⭐ / ⭐⭐⭐⭐ / ⭐⭐⭐ / ⭐⭐.

<!-- PAGE -->

For EACH concept (6–8 total) repeat this FULL block — aim for ~350–500 words per concept, NOT a short summary:

## কনসেপ্ট {n}: {Name}

### সংজ্ঞা ও ধারণা
2–3 short paragraphs explaining the concept from scratch with intuition and a real-life analogy. Assume the student is seeing it for the first time.

### তত্ত্ব ও ব্যাখ্যা
Step-by-step derivation / reasoning. Use bullet points for each logical step. Explain WHY each step holds, not just WHAT.

### সূত্রসমূহ
Every formula on its own $$...$$ line with a blank line above and below. Right after each formula, a short bullet list explaining each symbol, its unit, and when the formula applies.

### গুরুত্বপূর্ণ শর্ত ও ব্যতিক্রম
Bullet list of conditions, assumptions, special cases, and common misconceptions.

### উদাহরণ
2 worked problems, fully spaced:

**প্রশ্ন:** …

**সমাধান:**
- ধাপ ১: …
- ধাপ ২: …
- ধাপ ৩: …

**উত্তর:** …

### দ্রুত মনে রাখার টিপস
3–5 bullet shortcuts / mnemonics in **bold** lead-ins.

Put <!-- PAGE --> AFTER every concept block (including the last one).
Do NOT output CQ or MCQ here — another worker handles them. Do NOT add any closing marker.`;
}


function cqPrompt(subject: string, chapter: string) {
  return `Subject: ${subject}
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
  return `Subject: ${subject}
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
- Cover diverse difficulty. No duplicates. No closing marker.`;
}

/* ------------------------------ generation ------------------------------ */

async function genChunk(prompt: string, maxTokens: number) {
  async function call(model: string) {
    const text = await callGeminiText({
      model,
      system: BASE_RULES,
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
    console.warn(
      "[lectureSheet chunk] primary failed, retry lite:",
      String((e as any)?.message ?? e).slice(0, 160),
    );
    return await call(FALLBACK);
  }
}

export const generateLectureSheet = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<{ markdown: string }> => {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error(
        "GEMINI_API_KEY সেট করা নেই। অনুগ্রহ করে অ্যাডমিনকে জানাও।",
      );
    }
    const { subject, chapter } = data;

    // Run all chunks in parallel; use allSettled so partial failure still yields content.
    const settled = await Promise.allSettled([
      genChunk(indexPrompt(subject, chapter), 12000),
      genChunk(cqPrompt(subject, chapter), 10000),
      genChunk(mcqPrompt(subject, chapter, 1, 50), 10000),
      genChunk(mcqPrompt(subject, chapter, 51, 50), 10000),
      genChunk(mcqPrompt(subject, chapter, 101, 50), 10000),
    ]);

    const part = (i: number) =>
      settled[i].status === "fulfilled"
        ? (settled[i] as PromiseFulfilledResult<string>).value.trim()
        : "";

    const indexPart = part(0);
    const cqPart = part(1);
    const mcq1 = part(2);
    const mcq2 = part(3);
    const mcq3 = part(4);

    // Log any failed chunks for debugging
    settled.forEach((s, i) => {
      if (s.status === "rejected") {
        console.error(`[lectureSheet] chunk ${i} failed:`, String(s.reason).slice(0, 300));
      }
    });

    const sections = [
      indexPart,
      indexPart && "<!-- PAGE -->",
      cqPart,
      cqPart && "<!-- PAGE -->",
      mcq1,
      mcq2,
      mcq3,
    ].filter(Boolean) as string[];

    if (sections.length === 0) {
      // Everything failed — surface the first error message
      const firstErr = settled.find((s) => s.status === "rejected") as
        | PromiseRejectedResult
        | undefined;
      const detail = String(firstErr?.reason ?? "Unknown error").slice(0, 300);
      throw new Error(`লেকচার শিট তৈরি করা যায়নি: ${detail}`);
    }

    const markdown = [...sections, "<!-- COMPLETE_LECTURE_SHEET -->"].join("\n\n");
    return { markdown };
  });
