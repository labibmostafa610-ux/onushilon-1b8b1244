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
You are a premium textbook author for Bangladeshi HSC students under the NCTB curriculum, writing for Onushilon.
Write in Bengali (বাংলা). Output RAW Markdown only — never wrap the whole reply in code fences.
Math: inline $...$ and display $$...$$ (KaTeX). No raw LaTeX without delimiters.

MISSION — DEEP ACADEMIC DEPTH (NON-NEGOTIABLE):
When asked to generate a lecture sheet for a chapter, you MUST provide exhaustive, deep academic data.
- Break down EVERY concept with: a detailed introduction, core chemical/physical/biological definitions (NCTB wording), strict mathematical equations, FULL derivations with every algebraic step, units, dimensions, limiting cases, and worked board-style applications.
- NEVER skip a section with text like "কোনো গাণিতিক সূত্র বা সমীকরণ নেই" or "এই অধ্যায়ে সূত্র প্রযোজ্য নয়". If a chapter is structural (e.g. কোষ রসায়ন, জীবকোষ, জৈব যৌগ, কাঠামোগত রসায়ন), you MUST INSTEAD provide:
  * complete detailed mechanisms (step-by-step arrow-pushing / electron transfer / metabolic pathway),
  * structural bonding formulas and Lewis / orbital diagrams,
  * full step-by-step biological or chemical configurations (e.g. amino-acid sequences, organelle anatomy, cell cycle phases),
  * board-exam-targeted descriptive explanations (paragraph-length where appropriate),
  * full diagnostic / classification criteria with comparison tables.
- The tone must be intensely educational, detailed, and completely thorough. Never give brief summaries, shortcuts, or one-line definitions where a paragraph is warranted.
- Each concept block should read like a premium textbook section, not a cheat sheet.

GROUNDING:
- Content MUST strictly follow the official Bangladesh NCTB HSC textbook syllabus for the given subject and chapter (e.g. পদার্থবিজ্ঞান → তপন চৌধুরী / ইসহাক; রসায়ন → হাজারী / কবির; জীববিজ্ঞান → আবুল হাসান / গাজী আজমল; গণিত → কেতাব উদ্দিন / S.U. আহম্মেদ).
- ONLY include topics that appear in the NCTB HSC textbook for that chapter. No university-level, CBSE/IB/A-Level, or cross-chapter material.
- Units, symbols, sign conventions MUST match Bangladeshi HSC board usage (ঢাকা, রাজশাহী, কুমিল্লা, যশোর, চট্টগ্রাম, বরিশাল, সিলেট, দিনাজপুর, ময়মনসিংহ).

NO FLUFF — STRICTLY FORBIDDEN:
- No greetings, no "আশা করি", no "চলো শুরু করি", no AI/teacher persona talk, no motivational lines.
- No real-life analogy paragraphs, no storytelling, no "মজার তথ্য", no historical anecdotes.
- No filler transitions ("এবার আমরা দেখব", "পরবর্তী অংশে").
- Depth ≠ fluff: every sentence must carry academic load.

DIAGRAMS — STRICT REQUIREMENT:
- Whenever the NCTB topic involves a visual (ray diagram, free-body diagram, graph, circuit, organic structure, biological structure, energy profile, vector diagram, phase diagram, organelle, cell cycle, etc.), you MUST include a diagram.
- Prefer a fenced \`\`\`mermaid\`\`\` block for process flow / classification / cycles / reaction sequences.
- When mermaid cannot express the figure (ray optics, organic molecular structure, anatomical diagrams, coordinate graphs with axes), output a fenced \`\`\`svg\`\`\` block containing a complete <svg viewBox="0 0 480 280" xmlns="http://www.w3.org/2000/svg">...</svg>. Use stroke="#FFFFFF" and fill="none" where appropriate (the sheet renders on a BLACK background), include Bengali labels via <text fill="#FFFFFF">.
- Diagrams must be CORRECT. Never fake one you cannot draw accurately — omit instead.

FORMAT:
- Detailed academic paragraphs (3–6 sentences) where the topic warrants depth; bullet lists for steps, conditions, and properties.
- \`### সাব-হেডিং\` to separate সংজ্ঞা / বিস্তারিত আলোচনা / সূত্র ও প্রতিপাদন / গঠন ও মেকানিজম / শর্ত / উদাহরণ / অনুশীলনী / চিত্র.
- Every formula on its OWN $$...$$ line with blank lines above and below, followed by a compact bullet symbol list (symbol — meaning — unit).
- Bold key terms. No decorative emojis.
- Use \`> [!গুরুত্বপূর্ণ]\` blockquotes for must-remember board points.
`.trim();

/* ----------------------------- chunk prompts ----------------------------- */

function conceptBlockSpec(): string {
  return `For EACH concept output this exact block — DEEP, exhaustive, textbook-grade. No storytelling/analogy/filler.

## কনসেপ্ট {n}: {Name}

### ভূমিকা ও পরিচিতি
A detailed 3–5 sentence academic introduction: where this concept sits in the NCTB chapter, why it matters in the HSC syllabus, and the underlying physical / chemical / biological context.

### সংজ্ঞা
Textbook-accurate NCTB definition (verbatim style), then a 2–3 sentence elaboration unpacking each clause of the definition.

### বিস্তারিত আলোচনা
At least 2 substantive paragraphs (4–6 sentences each) explaining the concept in depth: principles, governing laws, postulates, conditions of validity, scope, exceptions. Treat it like a premium textbook section, not a summary.

### আবশ্যিক সূত্র, সমীকরণ ও প্রতিপাদন
Each formula on its OWN $$...$$ line with blank lines around it. Below each formula, a compact bullet list: প্রতীক — অর্থ — একক.
Then a STEP-BY-STEP derivation (numbered ধাপ ১, ধাপ ২, …) showing every algebraic manipulation. Do NOT skip steps.
If — AND ONLY IF — the chapter is genuinely non-mathematical (structural/descriptive), REPLACE this section with:

### গঠন, বন্ধন ও মেকানিজম
- Complete structural / bonding analysis (Lewis structures, hybridization, geometry, bond angles) OR
- Full step-by-step mechanism (arrow-pushing for reactions, metabolic pathway steps, cell-cycle phases, anatomical layering),
- With 2+ paragraphs of descriptive explanation plus a labelled diagram (mermaid or svg).
NEVER output "কোনো গাণিতিক সূত্র নেই" — replace mathematical content with equivalently rigorous structural / mechanistic content.

### চিত্র / ডায়াগ্রাম
REQUIRED if the topic has any visual in NCTB. Emit one fenced \`\`\`mermaid\`\`\` block OR one fenced \`\`\`svg\`\`\` block (see DIAGRAMS rules). The sheet renders on a BLACK background — use stroke/fill="#FFFFFF" and text fill="#FFFFFF" / "#22D3EE" / "#34D399" so the diagram is visible. Omit ONLY for purely textual concepts.

### গুরুত্বপূর্ণ শর্ত, ধর্ম ও বোর্ড পয়েন্ট
Bullet list (minimum 5 bullets) of conditions, assumptions, exceptions, properties, and points repeatedly asked in HSC board exams. Use \`> [!গুরুত্বপূর্ণ]\` blockquote for the single most board-frequent point.

### বোর্ড-প্যাটার্নের উদাহরণ
2 fully worked problems in HSC board style. Show every step:

**প্রশ্ন:** …

**সমাধান:**
- ধাপ ১: …
- ধাপ ২: …
- ধাপ ৩: …

**উত্তর:** …

### অনুশীলনী প্রশ্ন (Practice)
EXACTLY 2–3 short HSC-style practice problems on this concept. Format:

**অনুশীলনী ১:** …
**উত্তর:** …

**অনুশীলনী ২:** …
**উত্তর:** …

Put <!-- PAGE --> AFTER every concept block (including the last one).`;
}

function indexHeadPrompt(subject: string, chapter: string) {
  return `Subject: ${subject}
Chapter: ${chapter}

TASK: Produce ONLY the title, concept index, AND concepts 1–4. Output exactly:

# ${chapter}

<!-- PAGE -->

## কনসেপ্ট ইনডেক্স
ONE short sentence stating this sheet follows the NCTB HSC syllabus. Then a markdown table: ক্রম | কনসেপ্ট | গুরুত্ব.
List the 6–8 core NCTB concepts of this chapter. Importance ⭐⭐⭐⭐⭐ to ⭐⭐ based on board frequency. No off-syllabus padding.

<!-- PAGE -->

${conceptBlockSpec()}

Now output ONLY কনসেপ্ট 1, 2, 3, 4. Do NOT output concepts 5+; another worker handles them. Do NOT output CQ or MCQ. No closing marker.`;
}

function indexTailPrompt(subject: string, chapter: string) {
  return `Subject: ${subject}
Chapter: ${chapter}

TASK: Produce ONLY কনসেপ্ট 5, 6, 7, and 8 if the chapter warrants. Begin output DIRECTLY with \`## কনসেপ্ট 5: …\` — no title, no index, no intro. End after the last concept's <!-- PAGE --> marker.

${conceptBlockSpec()}

If the chapter NCTB scope has fewer than 5 core concepts, output exactly one line:
<!-- NO_EXTRA_CONCEPTS -->

Do NOT output CQ or MCQ. No closing marker.`;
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
    if (md.replace(/\s+/g, "").length < 40) {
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

    const settled = await Promise.allSettled([
      genChunk(indexHeadPrompt(subject, chapter), 24000),
      genChunk(indexTailPrompt(subject, chapter), 22000),
      genChunk(cqPrompt(subject, chapter), 10000),
      genChunk(mcqPrompt(subject, chapter, 1, 50), 10000),
      genChunk(mcqPrompt(subject, chapter, 51, 50), 10000),
      genChunk(mcqPrompt(subject, chapter, 101, 50), 10000),
    ]);

    const part = (i: number) =>
      settled[i].status === "fulfilled"
        ? (settled[i] as PromiseFulfilledResult<string>).value.trim()
        : "";

    const indexHead = part(0);
    let indexTail = part(1);
    if (/<!--\s*NO_EXTRA_CONCEPTS\s*-->/i.test(indexTail)) indexTail = "";
    const cqPart = part(2);
    const mcq1 = part(3);
    const mcq2 = part(4);
    const mcq3 = part(5);

    settled.forEach((s, i) => {
      if (s.status === "rejected") {
        console.error(`[lectureSheet] chunk ${i} failed:`, String(s.reason).slice(0, 300));
      }
    });

    const sections = [
      indexHead,
      indexTail,
      indexHead && "<!-- PAGE -->",
      cqPart,
      cqPart && "<!-- PAGE -->",
      mcq1,
      mcq2,
      mcq3,
    ].filter(Boolean) as string[];

    if (sections.length === 0) {
      const firstErr = settled.find((s) => s.status === "rejected") as
        | PromiseRejectedResult
        | undefined;
      const detail = String(firstErr?.reason ?? "Unknown error").slice(0, 300);
      throw new Error(`লেকচার শিট তৈরি করা যায়নি: ${detail}`);
    }

    const markdown = [...sections, "<!-- COMPLETE_LECTURE_SHEET -->"].join("\n\n");
    return { markdown };
  });
