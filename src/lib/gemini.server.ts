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

/** Multimodal (image + text) Gemini call. Returns raw JSON text. */
export async function callGeminiVisionJSON(opts: {
  system: string;
  prompt: string;
  images: Array<{ mimeType: string; data: string }>;
  model?: string;
  maxOutputTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  traceChapterId?: string;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Missing GEMINI_API_KEY");
  const model = opts.model ?? "gemini-2.5-flash";
  const timeoutMs = opts.timeoutMs ?? 45_000;
  const url = `${GEMINI_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const parts: unknown[] = [{ text: opts.prompt }];
  for (const img of opts.images) {
    parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: [{ role: "user", parts }],
        generationConfig: {
          maxOutputTokens: opts.maxOutputTokens ?? 2048,
          temperature: opts.temperature ?? 0.2,
          responseMimeType: "application/json",
        },
      }),
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new GeminiTimeoutError(`Gemini vision request timed out after ${Math.round(timeoutMs / 1000)}s.`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    if (res.status === 429) throw new GeminiRateLimitError("Gemini রেট-লিমিট — একটু পরে আবার চেষ্টা করো।");
    if (res.status === 401 || res.status === 403) throw new Error("Invalid GEMINI_API_KEY.");
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const json: any = await res.json();
  const text: string | undefined = json?.candidates?.[0]?.content?.parts
    ?.map((p: any) => p?.text ?? "")
    .join("");
  if (!text) throw new Error("Gemini returned an empty response");
  return text;
}

/** Parses a single JSON object out of a raw Gemini response. */
export function parseGeminiObjectJson<T>(raw: string): T {
  const cleaned = raw
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("Gemini did not return a JSON object");
  const slice = cleaned.slice(start, end + 1);
  try {
    return JSON.parse(slice) as T;
  } catch {
    return JSON.parse(slice.replace(/\\(?!["\\/bfnrtu])/g, "\\\\")) as T;
  }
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

/** Strips fences/prose and yields the most likely JSON array text. */
function extractJsonArrayText(raw: string): string {
  let cleaned = raw
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .trim();

  // Some models wrap the array in an object: {"questions": [ ... ]}
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start !== -1 && end > start) {
    cleaned = cleaned.slice(start, end + 1);
  } else if (start !== -1) {
    // Truncated output (hit maxOutputTokens): salvage the complete objects.
    const tail = cleaned.lastIndexOf("}");
    if (tail > start) cleaned = `${cleaned.slice(start, tail + 1)}]`;
    else throw new Error("Gemini did not return a JSON array");
  } else {
    throw new Error("Gemini did not return a JSON array");
  }
  return cleaned.replace(/,\s*}/g, "}").replace(/,\s*]/g, "]");
}

export function parseGeminiMcqJson<T>(raw: string, validate: (item: unknown) => T | null): T[] {
  const json = extractJsonArrayText(raw);
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    // Gemini commonly emits LaTeX like "\sqrt" with a single JSON backslash.
    // Preserve valid JSON escapes (including complete \uXXXX sequences) and
    // double invalid ones such as \sqrt, \left, \unit, and \vec.
    let repairedEscapes = "";
    for (let i = 0; i < json.length; ) {
      if (json[i] !== "\\") {
        repairedEscapes += json[i];
        i++;
        continue;
      }
      let end = i;
      while (json[end] === "\\") end++;
      const runLength = end - i;
      const next = json[end] ?? "";
      const validSingleEscape = /["\\/bfnrt]/.test(next) || (next === "u" && /^[0-9a-fA-F]{4}/.test(json.slice(end + 1, end + 5)));
      repairedEscapes += "\\".repeat(runLength + (runLength % 2 === 1 && !validSingleEscape ? 1 : 0));
      i = end;
    }
    try {
      parsed = JSON.parse(repairedEscapes);
    } catch {
      // Last-resort repair: drop the trailing incomplete object and close the array.
      const tail = repairedEscapes.lastIndexOf("},");
      if (tail === -1) throw new Error("Gemini returned malformed JSON");
      parsed = JSON.parse(`${repairedEscapes.slice(0, tail + 1)}]`);
    }
  }
  if (!Array.isArray(parsed)) throw new Error("Gemini response was not an array");
  const out: T[] = [];
  for (const item of parsed) {
    const v = validate(item);
    if (v) out.push(v);
  }
  if (out.length === 0) throw new Error("Gemini did not return any valid MCQ objects");
  return out;
}

