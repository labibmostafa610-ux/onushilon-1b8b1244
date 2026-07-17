// Direct Google Gemini API client (server-only).
// Uses the user's GEMINI_API_KEY — bypasses Lovable AI Gateway entirely.
// Lovable code only handles HTTP call + JSON parsing; Gemini is the LLM provider.

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export interface GeminiCallOptions {
  model?: string;
  system: string;
  prompt: string;
  maxOutputTokens?: number;
  temperature?: number;
  traceChapterId?: string;
  timeoutMs?: number;
}

export async function callGeminiJSON(opts: GeminiCallOptions): Promise<string> {
  return callGemini({ ...opts, _mime: "application/json" });
}

export async function callGeminiText(opts: GeminiCallOptions): Promise<string> {
  return callGemini({ ...opts, _mime: "text/plain" });
}

class GeminiRateLimitError extends Error {
  retryable = false;
  constructor(message: string) {
    super(message);
    this.name = "GeminiRateLimitError";
  }
}

class GeminiTimeoutError extends Error {
  retryable = false;
  constructor(message: string) {
    super(message);
    this.name = "GeminiTimeoutError";
  }
}

async function callGemini(opts: GeminiCallOptions & { _mime: string }): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Missing GEMINI_API_KEY");
  const model = opts.model ?? "gemini-2.5-flash";
  const timeoutMs = opts.timeoutMs ?? 45_000;

  const url = `${GEMINI_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: opts.maxOutputTokens ?? 8192,
    temperature: opts.temperature ?? 0.4,
  };
  // Only set responseMimeType for JSON mode — text/plain confuses some Gemini models.
  if (opts._mime === "application/json") {
    generationConfig.responseMimeType = "application/json";
  }
  const body = {
    systemInstruction: { parts: [{ text: opts.system }] },
    contents: [{ role: "user", parts: [{ text: opts.prompt }] }],
    generationConfig,
  };

  console.log("HITTING GEMINI API NOW for chapter:", opts.traceChapterId ?? "unknown");
  const controller = new AbortController();
  const startedAt = Date.now();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      console.error("[gemini] timeout", {
        chapter: opts.traceChapterId ?? "unknown",
        timeoutMs,
      });
      throw new GeminiTimeoutError(
        `Gemini request timed out after ${Math.round(timeoutMs / 1000)} seconds.`,
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
  console.log("[gemini] response received", {
    chapter: opts.traceChapterId ?? "unknown",
    status: res.status,
    elapsedMs: Date.now() - startedAt,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("[gemini] HTTP error", res.status, errText.slice(0, 400));
    if (res.status === 429) {
      throw new GeminiRateLimitError(
        "Gemini quota শেষ/রেট-লিমিট হয়েছে। একসাথে অনেক request না পাঠিয়ে এখন optimized single-call pipeline ব্যবহার করা হচ্ছে — একটু পর আবার চেষ্টা করো।",
      );
    }
    if (res.status === 401 || res.status === 403) throw new Error("Invalid GEMINI_API_KEY.");
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const json: any = await res.json();
  const candidate = json?.candidates?.[0];
  const text: string | undefined = candidate?.content?.parts
    ?.map((p: any) => p?.text ?? "")
    .join("");
  if (!text) {
    console.error("[gemini] empty response", {
      finishReason: candidate?.finishReason,
      promptFeedback: json?.promptFeedback,
    });
    throw new Error("Gemini returned an empty response");
  }
  return text;
}

export async function withRetry<T>(fn: () => Promise<T>, tries = 3, baseDelayMs = 600): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (err instanceof Error && (err as Error & { retryable?: boolean }).retryable === false) {
        throw err;
      }
      if (i < tries - 1) await new Promise((r) => setTimeout(r, baseDelayMs * (i + 1)));
    }
  }
  throw lastErr;
}

export function parseGeminiMcqJson<T>(raw: string, validate: (item: unknown) => T | null): T[] {
  let cleaned = raw.trim();
  cleaned = cleaned
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start === -1 || end === -1 || end < start) {
    throw new Error("Gemini did not return a JSON array");
  }
  const json = cleaned.slice(start, end + 1).replace(/,\s*}/g, "}").replace(/,\s*]/g, "]");
  const parsed = JSON.parse(json);
  if (!Array.isArray(parsed)) throw new Error("Gemini response was not an array");
  const out: T[] = [];
  for (const item of parsed) {
    const v = validate(item);
    if (v) out.push(v);
  }
  return out;
}
