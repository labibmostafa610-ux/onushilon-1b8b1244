// Written (লিখিত) exam session — sessionStorage backed, same spirit as examSession.
// Answers are stored as compressed JPEG data URLs of the student's handwritten work.

const KEY = "anushilan-active-written";
const RESULT_KEY = "anushilan-written-result";

export interface WrittenQuestion {
  question: string;
  marks: number;
  solution: string;
  subject: string;
  chapter: string;
}

export interface ActiveWritten {
  title: string;
  subjectNames: string[];
  chapterNames: string[];
  questions: WrittenQuestion[];
  /** index -> image data URL (student's answer photo) */
  answers: Record<number, string | null>;
  startedAt: number;
  durationSec: number;
}

export interface WrittenEvalItem {
  question: string;
  marks: number;
  awarded: number;
  feedback: string;
  solution: string;
  answered: boolean;
}

export interface WrittenResult {
  title: string;
  subjectNames: string[];
  chapterNames: string[];
  items: WrittenEvalItem[];
  totalMarks: number;
  awardedMarks: number;
  timeTakenSec: number;
  submittedAt: number;
  autoSubmitted: boolean;
}

export function saveWritten(w: ActiveWritten) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(w));
  } catch {
    // Quota hit (large photos) — drop the images so the exam still survives a reload.
    sessionStorage.setItem(KEY, JSON.stringify({ ...w, answers: {} }));
  }
}

export function loadWritten(): ActiveWritten | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ActiveWritten;
  } catch {
    return null;
  }
}

export function clearWritten() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(KEY);
}

export function saveWrittenResult(r: WrittenResult) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(RESULT_KEY, JSON.stringify(r));
}

export function loadWrittenResult(): WrittenResult | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(RESULT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as WrittenResult;
  } catch {
    return null;
  }
}

/** Downscales + compresses a picked image so it fits in sessionStorage and a request body. */
export async function compressImageFile(file: File, maxDim = 1100, quality = 0.6): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(new Error("ছবি পড়া যায়নি"));
    fr.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("ছবি লোড হয়নি"));
    el.src = dataUrl;
  });

  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", quality);
}
