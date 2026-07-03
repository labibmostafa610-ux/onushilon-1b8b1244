// HSC academic MCQ generator. Calls Google Gemini API directly using GEMINI_API_KEY.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { callGeminiJSON, parseGeminiMcqJson, withRetry } from "./gemini.server";

export interface AcademicMCQ {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  source?: string;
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
  chapterNames: z.array(z.string().min(1).max(200)).min(1).max(50),
  count: z.number().int().min(5).max(60),
  chapterId: z.string().min(1).max(200).optional(),
});

function subjectAddendum(subjectName: string, paperName: string): string {
  const s = `${subjectName} ${paperName}`.toLowerCase();
  const isICT =
    /ict|information.*communication/i.test(s) ||
    subjectName.includes("আইসিটি") ||
    subjectName.includes("তথ্য ও যোগাযোগ");
  const isBangla1 =
    (subjectName.includes("বাংলা") || /bangla|bengali/i.test(subjectName)) &&
    (paperName.includes("১") || /1st|first|প্রথম/i.test(paperName));

  if (isICT) {
    return `
SUBJECT-SPECIFIC RULES — ICT (তথ্য ও যোগাযোগ প্রযুক্তি):
- Cover the 6 standard HSC ICT chapters with deep, board-standard accuracy:
  (১) তথ্য ও যোগাযোগ প্রযুক্তি: বিশ্ব ও বাংলাদেশ প্রেক্ষিত
  (২) কমিউনিকেশন সিস্টেমস ও কম্পিউটার নেটওয়ার্কিং
  (৩) সংখ্যা পদ্ধতি ও ডিজিটাল ডিভাইস (বাইনারি/অক্ট্যাল/হেক্সাডেসিম্যাল রূপান্তর, লজিক গেট, ট্রুথ টেবিল, বুলিয়ান বীজগণিত)
  (৪) ওয়েব ডিজাইন পরিচিতি ও HTML (সঠিক ট্যাগ, স্নিপেট আউটপুট, অ্যাট্রিবিউট)
  (৫) প্রোগ্রামিং ভাষা C (সিনট্যাক্স, লুপ, কন্ডিশনাল, আউটপুট নির্ণয়, ভ্যারিয়েবল স্কোপ)
  (৬) ডেটাবেজ ম্যানেজমেন্ট সিস্টেম (DBMS, SQL, normalization, key types)
- বাধ্যতামূলকভাবে উদ্দীপক/দৃশ্যকল্প-ভিত্তিক প্রয়োগমূলক প্রশ্ন রাখো: ট্রুথ টেবিল থেকে গেট সনাক্তকরণ, বাইনারি↔হেক্স রূপান্তর, ছোট HTML/C কোড স্নিপেটের আউটপুট নির্ণয়।
- Balance cognitive levels: ~40% জ্ঞান/অনুধাবন (low-order) এবং ~60% প্রয়োগ/উচ্চতর দক্ষতা (high-order, উদ্দীপকভিত্তিক)।
- NCTB ICT পাঠ্যবইয়ের পরিভাষা ও সংজ্ঞা হুবহু অনুসরণ করো।`;
  }

  if (isBangla1) {
    return `
SUBJECT-SPECIFIC RULES — বাংলা ১ম পত্র (HSC 2026 NCTB নতুন পাঠ্যবই অনুযায়ী):
- প্রশ্ন কেবলমাত্র নিচের HSC 2026 নির্ধারিত পাঠ্যসূচি থেকে আসবে — এর বাইরের কোনো রচনা/কবি/লেখক উল্লেখ করা সম্পূর্ণ নিষিদ্ধ:
  • গদ্য (১২টি): ১. অপরিচিতা — রবীন্দ্রনাথ ঠাকুর; ২. বিলাসী — শরৎচন্দ্র চট্টোপাধ্যায়; ৩. আমার পথ — কাজী নজরুল ইসলাম; ৪. মানব-কল্যাণ — আবুল ফজল; ৫. বায়ান্নর দিনগুলো — শেখ মুজিবুর রহমান; ৬. রেনকোট — আখতারুজ্জামান ইলিয়াস; ৭. মহাজাগতিক কিউরেটর — মুহম্মদ জাফর ইকবাল; ৮. নেকলেস — গি দ্য মোপাসাঁ; ৯. বাঙ্গালাহ্‌ নব্য লেখকদিগের প্রতি নিবেদন — বঙ্কিমচন্দ্র চট্টোপাধ্যায়; ১০. অর্ধাঙ্গী — রোকেয়া সাখাওয়াত হোসেন; ১১. জীবন ও বৃক্ষ — মোতাহের হোসেন চৌধুরী; ১২. গন্তব্য কাবুল — সৈয়দ মুজতবা আলী।
  • পদ্য (১২টি): ১. সোনার তরী — রবীন্দ্রনাথ ঠাকুর; ২. বিদ্রোহী — কাজী নজরুল ইসলাম; ৩. তাহারেই পড়ে মনে — সুফিয়া কামাল; ৪. ১৮ বছর বয়স — সুকান্ত ভট্টাচার্য; ৫. ফেব্রুয়ারি ১৯৬৯ — শামসুর রাহমান; ৬. নূরলদীনের কথা মনে পড়ে যায় — সৈয়দ শামসুল হক; ৭. বিভীষণের প্রতি মেঘনাদ — মাইকেল মধুসূদন দত্ত; ৮. পদ্মা — ফররুখ আহমদ; ৯. প্রতিদান — জসীমউদ্‌দীন; ১০. রানার — সুকান্ত ভট্টাচার্য; ১১. আমি কিংবদন্তির কথা বলছি — আবু জাফর ওবায়দুল্লাহ; ১২. রক্তে আমার অনাদি অস্থি — দিলওয়ার।
  • সহপাঠ (২টি): উপন্যাস "লালসালু" — সৈয়দ ওয়ালীউল্লাহ্‌; নাটক "সিরাজউদ্দৌলা" — সিকান্দার আবু জাফর।
- পুরনো সিলেবাসের রচনা (যেমন: বাংলা নববর্ষ, মাসি-পিসি, যৌবনের গান, জাদুঘরে কেন যাব, বঙ্গভাষা, ঐকতান, সাম্যবাদী, আঠারো বছর বয়স — পুরনো নামে, লোক-লোকান্তর, নূরলদীনের সারা জীবন, রক্তে আমার অনাদি অস্থি — আহসান হাবীব ভার্সন) কখনো ব্যবহার করবে না।
- বাধ্যতামূলকভাবে ~৫০% উদ্দীপক-ভিত্তিক বহুপদী সমাপ্তিসূচক প্রশ্ন: ছোট গদ্যাংশ/কবিতাংশ/দৃশ্যকল্প দিয়ে শুরু করো, তারপর i, ii, iii তিনটি বিকল্প দাও; options হবে: (ক) i ও ii, (খ) i ও iii, (গ) ii ও iii, (ঘ) i, ii ও iii।
- বাকি প্রশ্নে গভীর শব্দার্থ, প্রতীক/রূপক/উপমা, মূলভাব, লেখক/কবি পরিচিতি, রচনার প্রেক্ষাপট, চরিত্র বিশ্লেষণ পরীক্ষা করো।
- পাঠ্যবইয়ের ভাষা, বানান, চরিত্র, স্থান, তারিখ ও উদ্ধৃতি হুবহু অনুসরণ করো; কাল্পনিক রেফারেন্স নিষিদ্ধ।
- প্রতিটি ব্যাখ্যায় রচনা/কবিতার নাম, লেখক/কবির নাম এবং সংশ্লিষ্ট পঙক্তি বা অনুচ্ছেদ-রেফারেন্স অবশ্যই থাকবে।`;
  }

  return "";
}

function buildSystem(opts: {
  subjectName: string;
  paperName: string;
  chapterNames: string[];
  count: number;
}): string {
  const { subjectName, paperName, chapterNames, count } = opts;
  const chapterList = chapterNames.map((c, i) => `${i + 1}. ${c}`).join("\n");
  const addendum = subjectAddendum(subjectName, paperName);
  return `
SEGMENT: ACADEMIC (HSC Board / College Test).
You are a STRICT RETRIEVAL ENGINE — not a generator. You are absolutely FORBIDDEN from inventing, imagining, paraphrasing into new questions, or fabricating any MCQ from scratch.
You may ONLY return verbatim (or minimally normalized for typos) MCQs that actually appeared in:
  (a) HSC Board Exams from 2016–2025 across all Bangladesh education boards (Dhaka, Rajshahi, Chattogram, Cumilla, Jashore, Sylhet, Barishal, Dinajpur, Mymensingh, Madrasah, Technical), OR
  (b) Top-tier Bangladeshi college test exams (Notre Dame, Holy Cross, Dhaka College, Rajuk, Viqarunnisa, Adamjee Cantonment, Govt. Laboratory, Cantonment Public, Ideal, Motijheel Govt. Boys', etc.).
If you cannot recall enough authentic past questions for a chapter, return fewer questions — never fill the gap with invented ones.
Every question MUST be 100% factually accurate and aligned with the official NCTB HSC textbook.

Target Parameters:
- Subject: ${subjectName}
- Paper: ${paperName}
- Chapters (distribute questions across these, weighted by HSC board exam frequency):
${chapterList}

Strict Rules:
1. Every question MUST belong to one of the listed chapters of "${subjectName} — ${paperName}". No off-topic content.
2. Difficulty = real HSC board exam standard — not too easy, not admission-level hard. Mix of conceptual, factual, and short-numeric questions appropriate for HSC.
3. Output language strictly Bengali (বাংলা). Preserve standard scientific/technical terms as they appear in NCTB.
4. Provide UP TO ${count} questions. If you cannot recall ${count} authentic past questions for these chapters, return fewer — DO NOT invent extras to hit the count.
5. Each question has EXACTLY 4 options in Bengali. "correctAnswer" must match one of the options verbatim.
6. MANDATORY source metadata: "explanation" MUST start with the exact source tag in square brackets, e.g. "[ঢাকা বোর্ড ২০২৩]" or "[Notre Dame College Test ২০২২]" or "[NCTB পাঠ্যবই — অধ্যায় X, পৃষ্ঠা Y]", followed by the Bengali explanation. Generic / unsourced explanations are forbidden.
7. No duplicate questions. Distribute across the listed chapters; do not stack all questions on one chapter.
8. For Physics 2nd Paper: include short-numeric problems but NO long multi-step calculations (HSC level only).
9. Zero hallucination tolerance — every fact, formula, character name, date, and quotation must be verifiable against NCTB. If uncertain, omit the question entirely rather than guessing.
${addendum}
`.trim();
}

export const generateAcademicQuestions = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<AcademicMCQ[]> => {
    const { getCachedQuestions, upsertCachedQuestions, splitSource } = await import(
      "./aiQuestionCache.server"
    );

    // 1. Cache hit — return instantly, zero Gemini call.
    if (data.chapterId) {
      const cached = await getCachedQuestions(data.chapterId, "academic");
      if (cached && cached.length > 0) {
        return cached.slice(0, data.count).map((c) => ({
          question: c.question,
          options: c.options,
          correctAnswer: c.correct_answer,
          explanation: c.explanation,
          source: c.source,
        }));
      }
    }

    // 2. Cache miss — call Gemini under strict retrieval rules.
    const system = buildSystem(data);
    const prompt = `Retrieve EXACTLY ${data.count} authentic HSC board-standard MCQs as specified.
Return ONLY a raw JSON array (no markdown fences, no prose, no wrapper object) of this exact shape:
[{"question": string, "options": [string, string, string, string], "correctAnswer": string, "explanation": string}]`;

    const arr = await withRetry(async () => {
      const text = await callGeminiJSON({ system, prompt, maxOutputTokens: 8192, temperature: 0.4 });
      const parsed = parseGeminiMcqJson<AcademicMCQ>(text, (item) => {
        const r = McqItem.safeParse(item);
        return r.success && r.data.options.length === 4 ? r.data : null;
      });
      if (parsed.length === 0) throw new Error("Gemini produced no valid MCQs");
      return parsed.slice(0, data.count);
    });

    // 3. UPSERT into shared cache (fire-and-forget style but awaited to keep logs).
    if (data.chapterId) {
      const toCache = arr.map((q) => {
        const { source, explanation } = splitSource(q.explanation, "NCTB HSC");
        return {
          question: q.question,
          options: q.options,
          correct_answer: q.correctAnswer,
          explanation,
          source,
        };
      });
      await upsertCachedQuestions(data.chapterId, "academic", toCache);
    }

    return arr;
  });
