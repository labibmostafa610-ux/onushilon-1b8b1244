import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { RequireAuth } from "@/components/RequireAuth";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { MathText } from "@/components/MathText";
import { AlertCircle, Camera, Clock, Loader2, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { evaluateWrittenAnswer } from "@/lib/written.functions";
import {
  clearWritten,
  compressImageFile,
  loadWritten,
  saveWritten,
  saveWrittenResult,
  type WrittenEvalItem,
} from "@/lib/writtenSession";

export const Route = createFileRoute("/exam/written/run")({
  head: () => ({
    meta: [
      { title: "লিখিত পরীক্ষা চলছে — অনুশীলন" },
      { name: "description", content: "খাতায় সমাধান করে প্রতিটি উত্তরের ছবি জমা দাও।" },
      { property: "og:title", content: "লিখিত পরীক্ষা চলছে" },
      { property: "og:description", content: "হাতে লেখা উত্তরের ছবি জমা দিলে AI মূল্যায়ন করে নম্বর দেবে।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <WrittenRunPage />
    </RequireAuth>
  ),
});

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

function WrittenRunPage() {
  const navigate = useNavigate();
  const [exam, setExam] = useState(() => loadWritten());
  const [now, setNow] = useState(() => Date.now());
  const [confirming, setConfirming] = useState(false);
  const [grading, setGrading] = useState(false);
  const [progress, setProgress] = useState(0);
  const submittedRef = useRef(false);
  const evaluate = useServerFn(evaluateWrittenAnswer);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const remaining = useMemo(() => {
    if (!exam) return 0;
    const elapsed = Math.floor((now - exam.startedAt) / 1000);
    return Math.max(0, exam.durationSec - elapsed);
  }, [exam, now]);

  const answeredCount = exam ? Object.values(exam.answers).filter(Boolean).length : 0;

  async function submit(autoSubmitted: boolean) {
    if (!exam || submittedRef.current) return;
    submittedRef.current = true;
    setGrading(true);
    setProgress(0);

    const items: WrittenEvalItem[] = [];
    for (let i = 0; i < exam.questions.length; i++) {
      const q = exam.questions[i]!;
      const img = exam.answers[i] ?? null;
      if (!img) {
        items.push({
          question: q.question,
          marks: q.marks,
          awarded: 0,
          feedback: "উত্তর জমা দেওয়া হয়নি।",
          solution: q.solution,
          answered: false,
        });
      } else {
        try {
          const res = await evaluate({
            data: { question: q.question, solution: q.solution, marks: q.marks, image: img },
          });
          items.push({
            question: q.question,
            marks: q.marks,
            awarded: res.awarded,
            feedback: res.feedback,
            solution: q.solution,
            answered: true,
          });
        } catch {
          items.push({
            question: q.question,
            marks: q.marks,
            awarded: 0,
            feedback: "এই উত্তরটি মূল্যায়ন করা যায়নি।",
            solution: q.solution,
            answered: true,
          });
        }
      }
      setProgress(i + 1);
    }

    const totalMarks = items.reduce((n, it) => n + it.marks, 0);
    const awardedMarks = items.reduce((n, it) => n + it.awarded, 0);
    saveWrittenResult({
      title: exam.title,
      subjectNames: exam.subjectNames,
      chapterNames: exam.chapterNames,
      items,
      totalMarks,
      awardedMarks,
      timeTakenSec: Math.min(exam.durationSec, Math.floor((Date.now() - exam.startedAt) / 1000)),
      submittedAt: Date.now(),
      autoSubmitted,
    });
    clearWritten();
    setGrading(false);
    navigate({ to: "/exam/written/result" });
  }

  useEffect(() => {
    if (exam && remaining === 0 && !submittedRef.current) void submit(true);
  }, [remaining, exam]);

  async function pickPhoto(index: number, file: File | undefined) {
    if (!file || !exam) return;
    try {
      const dataUrl = await compressImageFile(file);
      const next = { ...exam, answers: { ...exam.answers, [index]: dataUrl } };
      setExam(next);
      saveWritten(next);
      toast.success(`${index + 1} নম্বরের উত্তর জমা হয়েছে`);
    } catch {
      toast.error("ছবি প্রসেস করা যায়নি — আবার চেষ্টা করো");
    }
  }

  function removePhoto(index: number) {
    if (!exam) return;
    const next = { ...exam, answers: { ...exam.answers, [index]: null } };
    setExam(next);
    saveWritten(next);
  }

  if (!exam) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <AlertCircle className="h-10 w-10 text-destructive" />
        <p className="text-[15px] text-foreground">কোনো চলমান লিখিত পরীক্ষা পাওয়া যায়নি।</p>
        <Link to="/exam" className="rounded-full bg-brand px-5 py-2 text-[14px] font-semibold text-brand-foreground">
          পরীক্ষা কেন্দ্রে ফেরো
        </Link>
      </div>
    );
  }

  if (grading) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-brand" />
        <p className="text-[17px] font-bold text-foreground">AI উত্তরপত্র মূল্যায়ন করছে…</p>
        <p className="text-[14px] text-muted-foreground">
          {progress}/{exam.questions.length} টি উত্তর দেখা হয়েছে
        </p>
      </div>
    );
  }

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;

  return (
    <div className="mx-auto min-h-screen max-w-md pb-32">
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur">
        <Logo />
        <div
          className={
            "ml-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[14px] font-bold tabular-nums " +
            (remaining < 120 ? "bg-destructive/15 text-destructive" : "bg-muted text-foreground")
          }
        >
          <Clock className="h-4 w-4" />
          {pad(mins)}:{pad(secs)}
        </div>
        <ThemeToggle />
      </header>

      <div className="px-4 pt-4">
        <p className="text-[13px] text-muted-foreground">{exam.title}</p>
        <h1 className="text-[19px] font-bold leading-tight text-foreground">
          লিখিত পরীক্ষা · {exam.questions.length}টি প্রশ্ন
        </h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          জমা হয়েছে {answeredCount}/{exam.questions.length}
        </p>
      </div>

      <div className="space-y-4 px-4 pt-5">
        {exam.questions.map((q, i) => {
          const img = exam.answers[i] ?? null;
          return (
            <article key={i} className="rounded-2xl border-2 border-border bg-card p-4">
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-[13px] font-bold text-brand-foreground">
                  {i + 1}
                </span>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-foreground">
                  {q.marks} নম্বর
                </span>
                <span className="truncate text-[11px] text-muted-foreground">{q.subject}</span>
              </div>
              <MathText as="div" className="text-[15px] leading-relaxed text-foreground">
                {q.question}
              </MathText>

              {img ? (
                <div className="mt-3">
                  <img
                    src={img}
                    alt={`${i + 1} নম্বর প্রশ্নের হাতে লেখা উত্তর`}
                    className="w-full rounded-xl border border-border"
                  />
                  <div className="mt-2 flex gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-[13px] font-medium text-foreground">
                      <Camera className="h-4 w-4" /> বদলাও
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void pickPhoto(i, e.target.files?.[0])}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => removePhoto(i)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-destructive/40 px-3 py-1.5 text-[13px] font-medium text-destructive"
                    >
                      <Trash2 className="h-4 w-4" /> মুছো
                    </button>
                  </div>
                </div>
              ) : (
                <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-background py-4 text-[14px] font-semibold text-muted-foreground hover:bg-accent/20">
                  <Camera className="h-5 w-5" /> উত্তরের ছবি তোলো / আপলোড করো
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => void pickPhoto(i, e.target.files?.[0])}
                  />
                </label>
              )}
            </article>
          );
        })}
      </div>

      {confirming ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5">
            <p className="text-[17px] font-bold text-foreground">পরীক্ষা জমা দেবে?</p>
            <p className="mt-1 text-[14px] text-muted-foreground">
              {exam.questions.length - answeredCount > 0
                ? `${exam.questions.length - answeredCount}টি প্রশ্নের উত্তর এখনো জমা হয়নি।`
                : "সব উত্তর জমা হয়েছে।"}
            </p>
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="flex-1 rounded-full border border-border px-4 py-2.5 text-[15px] font-semibold text-foreground"
              >
                না
              </button>
              <button
                type="button"
                onClick={() => void submit(false)}
                className="flex-1 rounded-full bg-brand px-4 py-2.5 text-[15px] font-semibold text-brand-foreground"
              >
                জমা দাও
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="fixed inset-x-0 bottom-5 z-30 mx-auto flex max-w-md items-center justify-center gap-2 rounded-full bg-brand px-6 py-3.5 text-[16px] font-semibold text-brand-foreground shadow-lg"
        style={{ width: "calc(100% - 2.5rem)" }}
      >
        <Send className="h-4 w-4" /> জমা দাও ও মূল্যায়ন করাও
      </button>
    </div>
  );
}
