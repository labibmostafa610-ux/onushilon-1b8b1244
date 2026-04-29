import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AlertCircle, CheckCircle2, XCircle, Flag } from "lucide-react";
import { MathText } from "@/components/MathText";
import {
  loadPractice,
  savePractice,
  savePracticeResult,
  clearPractice,
} from "@/lib/practiceSession";

export const Route = createFileRoute("/exam/practice/run")({
  head: () => ({
    meta: [
      { title: "প্র্যাকটিস চলছে" },
      { name: "description", content: "প্রশ্ন একে একে — উত্তর দিলেই সঠিক/ভুল দেখাবে।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <RunPracticePage />
    </RequireAuth>
  ),
});

const OPTION_LABELS = ["i", "ii", "iii", "iv"] as const;
const ADVANCE_MS = 1000;

function RunPracticePage() {
  const navigate = useNavigate();
  const [practice, setPractice] = useState(() => loadPractice());
  // Resume at the first unanswered question — keeps progress on accidental refresh.
  const [idx, setIdx] = useState(() => {
    const p = practice;
    if (!p) return 0;
    const total = p.questions.length;
    for (let i = 0; i < total; i++) {
      if (p.answers[i] === undefined || p.answers[i] === null) return i;
    }
    return Math.max(0, total - 1);
  });
  const [chosen, setChosen] = useState<number | null>(null);
  const advanceRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (advanceRef.current) window.clearTimeout(advanceRef.current);
  }, []);

  if (!practice) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="mx-auto mt-20 max-w-md rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
          <AlertCircle className="mx-auto mb-3 h-8 w-8 text-destructive" />
          <p className="text-[15px] text-foreground">কোনো সক্রিয় প্র্যাকটিস নেই।</p>
          <Link to="/exam/practice/subject" className="mt-4 inline-block rounded-full bg-brand px-5 py-2 text-[14px] font-semibold text-brand-foreground">
            নতুন প্র্যাকটিস শুরু করো
          </Link>
        </div>
      </div>
    );
  }

  const total = practice.questions.length;
  const q = practice.questions[idx];

  function finishWith(answers: Record<number, number | null>) {
    if (!practice) return;
    if (advanceRef.current) window.clearTimeout(advanceRef.current);
    const timeTakenSec = Math.floor((Date.now() - practice.startedAt) / 1000);
    savePracticeResult({
      subjectName: practice.subjectName,
      paperName: practice.paperName,
      chapterNames: practice.chapterNames,
      questions: practice.questions,
      answers,
      submittedAt: Date.now(),
      timeTakenSec,
    });
    clearPractice();
    navigate({ to: "/exam/evaluating", search: { next: "practice" }, replace: true });
  }

  function pick(optIdx: number) {
    if (chosen !== null || !practice) return;
    setChosen(optIdx);
    const nextAnswers = { ...practice.answers, [idx]: optIdx };
    const updated = { ...practice, answers: nextAnswers };
    setPractice(updated);
    savePractice(updated);

    advanceRef.current = window.setTimeout(() => {
      const nextIdx = idx + 1;
      if (nextIdx >= total) {
        finishWith(nextAnswers);
      } else {
        setIdx(nextIdx);
        setChosen(null);
      }
    }, ADVANCE_MS);
  }

  function handleFinish() {
    if (!practice) return;
    const answered = Object.keys(practice.answers).length;
    const ok = window.confirm(
      `এখনই Exam শেষ করতে চাও?\n\nউত্তর দেয়া হয়েছে: ${answered} / ${total}\nবাকি প্রশ্নগুলো skipped হিসেবে গণ্য হবে।`,
    );
    if (!ok) return;
    finishWith(practice.answers);
  }

  const isCorrect = chosen !== null && chosen === q.correctIndex;
  const isWrong = chosen !== null && chosen !== q.correctIndex;

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-5 py-3">
          <Logo size="sm" />
          <div className="rounded-full bg-accent px-3 py-1.5 text-[14px] font-bold text-accent-foreground tabular-nums">
            {idx + 1} / {total}
          </div>
          <ThemeToggle />
        </div>
        <div className="mx-auto max-w-md px-5 pb-2">
          <div className="flex items-center justify-between text-[12px] text-muted-foreground">
            <span>{practice.subjectName} — {practice.paperName}</span>
            <span className="rounded-full bg-maroon/15 px-2 py-0.5 font-bold text-maroon">প্র্যাকটিস</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${((idx + (chosen !== null ? 1 : 0)) / total) * 100}%` }} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md px-5 py-5">
        <article className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-start gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-[13px] font-bold text-brand-foreground">
              {idx + 1}
            </span>
            <MathText as="p" className="text-[16px] font-semibold text-foreground leading-snug">{q.question}</MathText>
          </div>
          {(q as any).image_url && (
            <div className="mb-3 overflow-hidden rounded-xl border border-border bg-muted/40">
              <img
                src={(q as any).image_url}
                alt={(q as any).image_description ?? "Question figure"}
                loading="lazy"
                className="mx-auto block max-h-72 w-auto object-contain"
              />
            </div>
          )}
          {(q as any).image_description && !(q as any).image_url && (
            <div className="mb-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-[13.5px] leading-relaxed text-amber-900 dark:text-amber-200">
              <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                📐 চিত্রের বিবরণ
              </div>
              {(q as any).image_description}
            </div>
          )}
          <div className="space-y-2">
            {q.options.map((opt, oIdx) => {
              const locked = chosen !== null;
              const isThisChosen = chosen === oIdx;
              const isThisCorrect = oIdx === q.correctIndex;
              let cls = "border-border bg-background/40 hover:bg-accent/20";
              let badgeCls = "bg-muted text-muted-foreground";
              if (locked) {
                if (isThisCorrect) {
                  cls = "border-success bg-success/15";
                  badgeCls = "bg-success text-success-foreground";
                } else if (isThisChosen) {
                  cls = "border-destructive bg-destructive/15";
                  badgeCls = "bg-destructive text-destructive-foreground";
                } else {
                  cls = "border-border bg-background/40 opacity-50";
                }
              }
              return (
                <button
                  key={oIdx}
                  type="button"
                  onClick={() => pick(oIdx)}
                  disabled={locked}
                  className={"flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left transition-all active:scale-[0.97] " + cls + (locked ? " cursor-not-allowed" : "")}
                >
                  <span className={"flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold " + badgeCls}>
                    {OPTION_LABELS[oIdx]}
                  </span>
                  <MathText className="flex-1 text-[15px] text-foreground leading-snug">{opt}</MathText>
                  {locked && isThisCorrect && <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />}
                  {locked && isThisChosen && !isThisCorrect && <XCircle className="h-5 w-5 shrink-0 text-destructive" />}
                </button>
              );
            })}
          </div>

          {isCorrect && (
            <p className="mt-3 rounded-lg bg-success/10 px-3 py-2 text-[13px] font-semibold text-success">
              ✓ সঠিক উত্তর!
            </p>
          )}
          {isWrong && (
            <div className="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2">
              <p className="text-[13px] font-semibold text-destructive">✗ ভুল উত্তর</p>
              {q.explanation && (
                <MathText as="p" className="mt-1 text-[12.5px] text-foreground leading-snug">{q.explanation}</MathText>
              )}
            </div>
          )}
        </article>
      </main>

      {/* Finish Exam — fixed bottom action */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center gap-3 px-5 py-3">
          <button
            type="button"
            onClick={handleFinish}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-destructive px-5 py-3 text-[15px] font-bold text-destructive-foreground shadow-md transition-all hover:opacity-95"
          >
            <Flag className="h-4 w-4" /> Finish Exam
          </button>
        </div>
      </div>
    </div>
  );
}
