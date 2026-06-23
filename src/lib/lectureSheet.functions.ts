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
You are a strict HSC NCTB curriculum lecture-sheet author for Onushilon (Bangladesh).
Write in Bengali (বাংলা). Output RAW Markdown only — never wrap the whole reply in code fences.
Math: inline $...$ and display $$...$$ (KaTeX). No raw LaTeX without delimiters.

GROUNDING — NON-NEGOTIABLE:
- Content MUST strictly follow the official Bangladesh NCTB HSC textbook syllabus for the given subject and chapter (e.g. পদার্থবিজ্ঞান → তপন চৌধুরী / ইসহাক / আমির হোসেন; রসায়ন → হাজারী / কবির; জীববিজ্ঞান → আবুল হাসান / গাজী আজমল; গণিত → কেতাব উদ্দিন / S.U. আহম্মেদ).
- ONLY include topics, definitions, formulas, derivations, and reactions that actually appear in the NCTB HSC textbook for that chapter. Do NOT pull in university-level material, foreign curriculum (CBSE/IB/A-Level), or topics from other chapters.
- If a topic is not part of the NCTB chapter scope, OMIT it. Do not invent extra subtopics to fill space.
- All examples, units, symbols, and conventions MUST match what Bangladeshi HSC board questions (ঢাকা, রাজশাহী, কুমিল্লা, যশোর, চট্টগ্রাম, বরিশাল, সিলেট, দিনাজপুর, ময়মনসিংহ) actually use.

CONTENT SCOPE — ONLY these elements per concept:
- মূল সংজ্ঞা (core definition, textbook-accurate)
- আবশ্যিক সূত্র ও সমীকরণ (mandatory equations only)
- সংক্ষিপ্ত ব্যাখ্যা / প্রতিপাদন (only if NCTB derives it)
- বোর্ড পরীক্ষায় বারবার আসা গুরুত্বপূর্ণ পয়েন্ট ও শর্ত
- বোর্ড-প্যাটার্নের উদাহরণ

NO FLUFF — STRICTLY FORBIDDEN:
- No greetings, no "আশা করি", no "চলো শুরু করি", no AI/teacher persona talk, no motivational lines.
- No real-life analogy paragraphs, no storytelling, no "মজার তথ্য", no historical anecdotes.
- No off-syllabus advanced topics, no external trivia, no "আরও জানার জন্য".
- No filler transitions ("এবার আমরা দেখব", "পরবর্তী অংশে") — just the academic content.

FORMAT:
- Tight, academic, exam-focused tone. Short paragraphs (2–3 sentences max), blank line between paragraphs.
- \`### সাব-হেডিং\` to separate সংজ্ঞা / সূত্র / শর্ত / উদাহরণ.
- Every formula on its OWN $$...$$ line with blank lines above and below, followed by a brief symbol list (symbol — meaning — unit).
- Bullet lists for conditions, steps, and properties.
- Bold key terms only. No decorative emojis.
`.trim();

/* ----------------------------- chunk prompts ----------------------------- */

function indexPrompt(subject: string, chapter: string) {
  return `Subject: ${subject}
Chapter: ${chapter}

TASK: Produce ONLY the Index + 6–8 DEEPLY EXPLAINED concept blocks for this chapter. Output exactly:

# ${chapter}

## কনসেপ্ট ইনডেক্স
ONE short intro sentence stating this sheet follows the NCTB HSC syllabus. Then a markdown table: ক্রম | কনসেপ্ট | গুরুত্ব.
List ONLY the core concepts that NCTB explicitly covers in this chapter (typically 5–8). Importance ⭐⭐⭐⭐⭐ to ⭐⭐ based on board exam frequency. Do NOT pad with off-syllabus topics.

<!-- PAGE -->

For EACH concept repeat this block. Keep it tight and academic — NO storytelling, NO analogies, NO filler, NO intuition paragraphs:

## কনসেপ্ট {n}: {Name}

### সংজ্ঞা
Textbook-accurate definition in 1–2 sentences, matching NCTB wording.

### আবশ্যিক সূত্র ও সমীকরণ
Each formula on its own $$...$$ line with blank lines around it. Immediately below each formula, a compact bullet list: প্রতীক — অর্থ — একক. Include ONLY formulas that appear in the NCTB chapter.

### ব্যাখ্যা / প্রতিপাদন
Include ONLY if NCTB derives or explains it. Bullet-pointed steps, each step one short line. Skip this section entirely if the chapter does not require derivation.

### গুরুত্বপূর্ণ শর্ত ও বোর্ড পয়েন্ট
Bullet list of conditions, assumptions, exceptions, and points repeatedly asked in HSC board exams.

### বোর্ড-প্যাটার্নের উদাহরণ
1–2 worked problems in the exact style of HSC board questions:

**প্রশ্ন:** …

**সমাধান:**
- ধাপ ১: …
- ধাপ ২: …

**উত্তর:** …

Put <!-- PAGE --> AFTER every concept block (including the last one).
Do NOT output CQ or MCQ here — another worker handles them. Do NOT add any closing marker. Do NOT include any topic outside the NCTB scope of this chapter.`;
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
      genChunk(indexPrompt(subject, chapter), 24000),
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
