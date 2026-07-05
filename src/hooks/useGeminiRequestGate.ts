import { useCallback, useEffect, useRef } from "react";

export const GEMINI_REQUEST_DEBOUNCE_MS = 1000;

export function isGeminiAbortError(error: unknown): boolean {
  return (
    error instanceof DOMException && error.name === "AbortError"
  ) || (
    error instanceof Error && /abort|cancel/i.test(error.name + error.message)
  );
}

export function useGeminiRequestGate(delayMs = GEMINI_REQUEST_DEBOUNCE_MS) {
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rejectRef = useRef<((reason?: unknown) => void) | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      abortRef.current?.abort();
      rejectRef.current?.(new DOMException("Gemini request aborted", "AbortError"));
    };
  }, []);

  return useCallback(
    <T,>(chapterId: string, run: (signal: AbortSignal) => Promise<T>): Promise<T> => {
      if (timerRef.current) clearTimeout(timerRef.current);
      abortRef.current?.abort();
      rejectRef.current?.(new DOMException("Gemini request aborted", "AbortError"));

      const controller = new AbortController();
      const seq = seqRef.current + 1;
      seqRef.current = seq;
      abortRef.current = controller;

      return new Promise<T>((resolve, reject) => {
        rejectRef.current = reject;
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          if (controller.signal.aborted || seq !== seqRef.current) {
            if (seq === seqRef.current) rejectRef.current = null;
            reject(new DOMException("Gemini request aborted", "AbortError"));
            return;
          }

          console.log("HITTING GEMINI API NOW for chapter:", chapterId);
          run(controller.signal)
            .then((result) => {
              if (controller.signal.aborted || seq !== seqRef.current) {
                reject(new DOMException("Gemini request aborted", "AbortError"));
                return;
              }
              resolve(result);
            })
            .catch(reject)
            .finally(() => {
              if (seq === seqRef.current) {
                abortRef.current = null;
                rejectRef.current = null;
              }
            });
        }, delayMs);
      });
    },
    [delayMs],
  );
}