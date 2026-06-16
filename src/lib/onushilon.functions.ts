import { createServerFn } from "@tanstack/react-start";
import { generateText, Output } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

export const AdmissionType = z.enum(["varsity", "medical", "engineering"]);
export type AdmissionType = z.infer<typeof AdmissionType>;

const InputSchema = z.object({
  subject: z.string().min(1).max(120),
  paper: z.string().min(1).max(120),
  chapter: z.string().min(1).max(200),
  admissionType: AdmissionType,
});

export interface OnushilonMCQ {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

const QuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string(),
        options: z.array(z.string()).length(4),
        correctAnswer: z.string(),
        explanation: z.string(),
      }),
    )
    .min(20)
    .max(25),
});

function sourcingGuideline(admissionType: AdmissionType): string {
  switch (admissionType) {
    case "engineering":
      return "Extract questions directly from BUET, RUET, KUET, CUET, IUT, and MIST past question banks. Must include mathematical equations and analytical problems.";
    case "medical":
      return "Extract purely text-based, factual, and deep informative questions directly from standard medical textbooks (e.g., Gazi Asmal, Abul Hasan). Strictly avoid engineering-level mathematics.";
    case "varsity":
      return "Extract standard high-yield questions from Dhaka University (DU KA) and GST cluster question banks that can be solved without a calculator.";
  }
}

export const generateOnushilonQuestions = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }): Promise<OnushilonMCQ[]> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

    const { subject, paper, chapter, admissionType } = data;
    const guideline = sourcingGuideline(admissionType);

    const systemInstruction = `
You are the official question bank retrieval engine for the 'Onushilon' educational platform.
Your absolute restriction is to NEVER invent, imagine, or create any new questions.
You must strictly source and deliver questions directly from official NCTB textbooks and the last 20 years of authentic University Admission Question Banks in Bangladesh.

Target Parameters:
- Subject: ${subject}
- Paper: ${paper}
- Chapter: ${chapter}
- Admission Type: ${admissionType} (${guideline})

Strict Rules:
1. Every single question must strictly belong to the specified chapter: "${chapter}". No overlapping topics allowed.
2. Do not paraphrase core concepts to the point where they lose their original exam context.
3. Output language must be strictly in Bengali script.
4. Provide exactly 20 to 25 questions.
5. Each question must have exactly 4 options in Bengali. "correctAnswer" must match one of the options verbatim.
6. "explanation" should cite the source reference book or give a short conceptual breakdown in Bengali.
`.trim();

    const gateway = createLovableAiGatewayProvider(apiKey);
    const model = gateway("google/gemini-2.5-flash");

    try {
      const { experimental_output } = await generateText({
        model,
        system: systemInstruction,
        prompt: `Retrieve 20-25 authentic MCQ questions for ${subject} ${paper}, Chapter: ${chapter} matching ${admissionType} standard. Return strictly valid JSON.`,
        experimental_output: Output.object({ schema: QuestionsSchema }),
      });
      return experimental_output.questions;
    } catch (err: any) {
      const status = err?.statusCode ?? err?.status;
      if (status === 402) throw new Error("AI credits exhausted. Please add credits in workspace settings.");
      if (status === 429) throw new Error("Rate limit reached. Please try again shortly.");
      console.error("[onushilon] generation failed", err);
      throw new Error("Failed to fetch Onushilon questions.");
    }
  });
