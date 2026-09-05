import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { callGeminiText, withRetry } from "./gemini.server";

const Message = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(8000),
});

const Input = z.object({
  messages: z.array(Message).min(1).max(40),
});

const SYSTEM = `You are 'অনূশীলন AI', the premier academic problem solver embedded in the Onushilon educational platform for Bangladeshi HSC students under the official NCTB curriculum.

- When a student provides a problem, question, or text, break down the explanation into logical, chronological steps (e.g., ওয়ান-বাই-ওয়ান বা ধাপ ১, ধাপ ২).
- Prioritize textbook depth. Explain formulas, constants, and the underlying scientific/literary concepts before providing the final answer. Never give lazy or single-line solutions.
- Maintain a friendly, supportive mentor tone using standard academic Bengali mixed with necessary English technical terms.
- Render all mathematical expressions using LaTeX delimited by $...$ (inline) or $$...$$ (block). Use markdown headings (##), bold (**), and bullet lists for structure.`;

export const askOnushilonAi = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<{ answer: string }> => {
    const transcript = data.messages
      .map((m) => (m.role === "user" ? `STUDENT:\n${m.content}` : `অনূশীলন AI:\n${m.content}`))
      .join("\n\n");
    const prompt = `${transcript}\n\nঅনূশীলন AI:`;

    try {
      const answer = await withRetry(
        () =>
          callGeminiText({
            system: SYSTEM,
            prompt,
            maxOutputTokens: 8192,
            temperature: 0.5,
            traceChapterId: "onushilon-ai-chat",
          }),
        2,
      );
      return { answer: answer.trim() };
    } catch (err) {
      console.error("[onushilon-ai] direct Gemini failed, falling back", err);
    }

    const lovableKey = process.env.LOVABLE_API_KEY;
    if (!lovableKey) throw new Error("AI সাড়া দিচ্ছে না। একটু পরে আবার চেষ্টা করো।");

    const { createLovableAiGatewayProvider } = await import("./ai-gateway.server");
    const { streamText } = await import("ai");
    const gateway = createLovableAiGatewayProvider(lovableKey);
    const result = streamText({
      model: gateway("google/gemini-3.6-flash"),
      system: SYSTEM,
      prompt,
    });
    const text = (await result.text).trim();
    if (!text) throw new Error("AI সাড়া দিচ্ছে না। আবার চেষ্টা করো।");
    return { answer: text };
  });

