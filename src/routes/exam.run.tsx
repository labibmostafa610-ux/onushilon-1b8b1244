import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MCQ } from "@/data/mockTestData";
import { RequireAuth } from "@/components/RequireAuth";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Clock, Send, AlertCircle } from "lucide-react";
import { MathText } from "@/components/MathText";
import {
  loadExam,
  saveExam,
  saveResult,
  clearExam,
  buildExamKey,
} from "@/lib/examSession";
import { supabase } from "@/integrations/supabase/personal";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/exam/run")({
  head: () => ({
    meta: [
      { title: "পরীক্ষা চলছে — মক টেস্ট" },
      { name: "description", content: "পরীক্ষার সময় চলছে — মনোযোগের সাথে উত্তর দাও।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <RunExamPage />
    </RequireAuth>
  ),
});

const OPTION_LABELS = ["i", "ii", "iii", "iv"] as const;

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

function RunExamPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [exam, setExam] = useState(() => loadExam());
  const [now, setNow] = useState(() => Date.now());
  const [confirming, setConfirming] = useState(false);
  const submittedRef = useRef(false);

  // Tick every second
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const remaining = useMemo(() => {
    if (!exam) return 0;
    const elapsed = Math.floor((now - exam.startedAt) / 1000);
    return Math.max(0, exam.durationSec - elapsed);
  }, [exam, now]);

  async function submit(autoSubmitted: boolean) {
    if (!exam || submittedRef.current) return;
    submittedRef.current = true;

    // Compute score & time taken
    const score = exam.questions.reduce((acc, q, i) => {
      const a = exam.answers[i];
      return a !== null && a !== undefined && a === q.correctIndex ? acc + 1 : acc;
    }, 0);
    const timeTakenSec = Math.min(
      exam.durationSec,
      Math.floor((Date.now() - exam.startedAt) / 1000),
    );
    const examKey = buildExamKey(exam.subjectId, exam.paperId, exam.chapterIds);

    let resultId: string | undefined;
    if (user) {
      // Persist for History & ranking. Failure should not block the user.
      const { data, error } = await supabase
        .from("exam_results")
        .insert({
          user_id: user.id,
          exam_key: examKey,
          subject_name: exam.subjectName,
          paper_name: exam.paperName,
          chapter_names: exam.chapterNames,
          score,
          total_questions: exam.questions.length,
          time_taken_sec: timeTakenSec,
          auto_submitted: autoSubmitted,
          exam_metadata: {
            subjectId: exam.subjectId,
            paperId: exam.paperId,
            chapterIds: exam.chapterIds,
          },
        })
        .select("id")
        .maybeSingle();
      if (!error && data) resultId = data.id as string;
    }

    saveResult({
      subjectName: exam.subjectName,
      paperName: exam.paperName,
      chapterNames: exam.chapterNames,
      questions: exam.questions,
      answers: exam.answers,
      submittedAt: Date.now(),
      autoSubmitted,
      timeTakenSec,
      examKey,
      resultId,
    });
    clearExam();
    navigate({ to: "/exam/evaluating", search: { next: "mock" }, replace: true });
  }

  // Auto-submit when timer hits 0
  useEffect(() => {
    if (!exam) return;
    if (remaining <= 0 && !submittedRef.current) {
      submit(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, exam]);

  if (!exam) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="mx-auto mt-20 max-w-md rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
          <AlertCircle className="mx-auto mb-3 h-8 w-8 text-destructive" />
          <p className="text-[15px] text-foreground">কোনো সক্রিয় পরীক্ষা নেই।</p>
          <Link
            to="/exam/select"
            className="mt-4 inline-block rounded-full bg-brand px-5 py-2 text-[14px] font-semibold text-brand-foreground"
          >
            নতুন পরীক্ষা শুরু করো
          </Link>
        </div>
      </div>
    );
  }

  const pickAnswer = useCallback((qIdx: number, optionIdx: number) => {
    setExam((prev) => {
      if (!prev) return prev;
      // Lock: once an answer exists for this question, ignore further clicks.
      const existing = prev.answers[qIdx];
      if (existing !== null && existing !== undefined) return prev;
      const next = {
        ...prev,
        answers: { ...prev.answers, [qIdx]: optionIdx },
      };
      // Defer the sessionStorage write so it doesn't block the paint
      // that shows the active/selected color on the option.
      if (typeof window !== "undefined") {
        const w = window as any;
        const schedule = w.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 0));
        schedule(() => saveExam(next));
      }
      return next;
    });
  }, []);

  const answeredCount = Object.values(exam.answers).filter((v) => v !== null && v !== undefined)
    .length;
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const lowTime = remaining <= 60;

  return (
    <div className="min-h-screen bg-background pb-32">
      {/* Sticky header with timer */}
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-5 py-3">
          <Logo size="sm" />
          <div
            className={
              "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[15px] font-bold tabular-nums " +
              (lowTime
                ? "bg-destructive/15 text-destructive animate-pulse"
                : "bg-accent text-accent-foreground")
            }
          >
            <Clock className="h-4 w-4" />
            {pad(minutes)}:{pad(seconds)}
          </div>
          <ThemeToggle />
        </div>
        {/* Progress strip */}
        <div className="mx-auto max-w-md px-5 pb-2">
          <div className="flex items-center justify-between text-[12px] text-muted-foreground">
            <span>
              {exam.subjectName} — {exam.paperName}
            </span>
            <span>
              উত্তর: {answeredCount}/{exam.questions.length}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-brand transition-all"
              style={{ width: `${(answeredCount / exam.questions.length) * 100}%` }}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md px-5 py-5">
        <div className="space-y-5">
          {exam.questions.map((q, qIdx) => {
            const chosen = exam.answers[qIdx];
            return (
              <article
                key={q.id}
                className="rounded-2xl border border-border bg-card p-4 shadow-sm"
              >
                <div className="mb-3 flex items-start gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-[13px] font-bold text-brand-foreground">
                    {qIdx + 1}
                  </span>
                  <MathText as="p" className="text-[16px] font-semibold text-foreground leading-snug">
                    {q.question}
                  </MathText>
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
                      📐 চিত্রের বিবরণ (Diagram Note)
                    </div>
                    {(q as any).image_description}
                  </div>
                )}
                <div className="space-y-2">
                  {q.options.map((opt, oIdx) => {
                    const active = chosen === oIdx;
                    const locked = chosen !== null && chosen !== undefined;
                    const dim = locked && !active;
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        onClick={() => pickAnswer(qIdx, oIdx)}
                        disabled={locked}
                        aria-disabled={locked}
                        className={
                          "flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left transition-all " +
                          (active
                            ? "border-brand bg-accent/50"
                            : "border-border bg-background/40 hover:bg-accent/20") +
                          (locked ? " cursor-not-allowed" : "") +
                          (dim ? " opacity-50" : "")
                        }
                      >
                        <span
                          className={
                            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold " +
                            (active
                              ? "bg-brand text-brand-foreground"
                              : "bg-muted text-muted-foreground")
                          }
                        >
                          {OPTION_LABELS[oIdx]}
                        </span>
                        <MathText className="flex-1 text-[15px] text-foreground leading-snug">
                          {opt}
                        </MathText>
                      </button>
                    );
                  })}
                </div>
                {chosen !== null && chosen !== undefined && (
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    🔒 উত্তর লক হয়ে গেছে — পরিবর্তন করা যাবে না।
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </main>

      {/* Submit FAB */}
      <button
        onClick={() => setConfirming(true)}
        className="fixed inset-x-0 bottom-6 z-30 mx-auto flex max-w-md items-center justify-center gap-2 rounded-full bg-brand px-6 py-3.5 text-[16px] font-semibold text-brand-foreground shadow-lg"
        style={{ width: "calc(100% - 2.5rem)" }}
      >
        <Send className="h-4 w-4" />
        পরীক্ষা সাবমিট করো
      </button>

      {/* Confirm modal */}
      {confirming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-5">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-xl">
            <h3 className="text-[18px] font-bold text-foreground">নিশ্চিত সাবমিট করবে?</h3>
            <p className="mt-1.5 text-[14px] text-muted-foreground">
              {answeredCount}/{exam.questions.length} প্রশ্নের উত্তর দিয়েছ। বাকিগুলো 'Skipped' হিসেবে গণ্য হবে।
            </p>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setConfirming(false)}
                className="flex-1 rounded-full border border-border bg-background px-4 py-2.5 text-[14px] font-semibold text-foreground"
              >
                বাতিল
              </button>
              <button
                onClick={() => submit(false)}
                className="flex-1 rounded-full bg-brand px-4 py-2.5 text-[14px] font-semibold text-brand-foreground"
              >
                সাবমিট
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
