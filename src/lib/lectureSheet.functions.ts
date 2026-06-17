// Lecture Sheet generator — chapter-scoped, admission-grade Bengali markdown.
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
Produce a single, tightly-scoped lecture sheet for ONE chapter, sized to a single 60-90 minute offline class.

Subject: ${subject}
Chapter: ${chapter}

ADAPTIVE SIZING (decide silently before writing):
- First assess this chapter's admission importance and size:
  * MASSIVE & HIGH-YIELD (e.g. Organic Chemistry, Newtonian Mechanics, Electromagnetism, Calculus, Human Physiology): produce a comprehensive master sheet — extensive shortcut hacks, derivation patterns, complex problem breakdowns. Aim for depth.
  * SMALL but HIGH-YIELD (e.g. Vector basics, Gas laws, Probability): punchy and dense — focus on core admission traps, exceptions, direct formulas. Skip filler.
  * LOW-IMPORTANCE (rarely tested chapters): keep it short, clean, concise — save students' time.
- Regardless of size, pick ONLY the top 3-4 highest-yielding conceptual topics from the chapter. Do not try to cover everything.

OUTPUT FORMAT (strict, clean Markdown — NO code fences around the whole sheet):
Start with a top-level H1: "# ${chapter}"
Then exactly these three H2 sections, in this order, each with substantive content:

## গুরুত্বপূর্ণ কনসেপ্ট ও সূত্রাবলী
Core definitions, derivations, and formulas. Use bullet lists, **bold** for key terms, and inline math with $...$ or display math with $$...$$ when needed. Group by sub-topic with H3 (###) headings.

## ভর্তি পরীক্ষার হট-টপিকস ও শর্টকাট হ্যাকস
Admission-level shortcuts, exception traps, mnemonics, "যেভাবে ধরবে" tips. Use numbered lists. Mark each hack with a 💡 emoji prefix where useful.

## বিগত বছরের জটিল প্রশ্নের বিশ্লেষণ
Pick 2-3 iconic past problems from BUET / DU / Medical / DU-D / RUET admission tests. For each:
- **প্রশ্ন:** (problem statement in Bengali)
- **উৎস:** (e.g. "DU 2021-22 ক ইউনিট", "BUET 2019", "Medical 2020")
- **সমাধান কৌশল:** step-by-step breakdown
- **শেখার পয়েন্ট:** the conceptual takeaway

STRICT RULES:
1. Language: Bengali (বাংলা) throughout. Keep standard scientific/technical terms (English) where NCTB does.
2. No introductions, no conclusions, no "আশা করি", no meta-commentary. Start directly with the H1.
3. Use clean Markdown: ##, ###, **bold**, *italic*, -, 1., tables when comparison helps, $ math $.
4. Do NOT mention AI, model, gateway, or that this was generated. Write as a senior teacher.
5. Do NOT wrap the whole output in \`\`\`markdown\`\`\` fences. Output raw markdown only.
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
        prompt: `Generate the lecture sheet now for "${data.chapter}" (${data.subject}). Output raw Bengali markdown only.`,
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
