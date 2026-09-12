import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageShell } from "@/components/PageShell";
import { PageTransition } from "@/components/PageTransition";
import { RequireAuth } from "@/components/RequireAuth";
import { MathText } from "@/components/MathText";
import { AlertCircle, Award, ChevronDown, Clock, RotateCcw } from "lucide-react";
import { loadWrittenResult } from "@/lib/writtenSession";

export const Route = createFileRoute("/exam/written/result")({
  head: () => ({
    meta: [
      { title: "লিখিত পরীক্ষার ফলাফল — অনুশীলন" },
      { name: "description", content: "AI মূল্যায়ন করা নম্বর, মন্তব্য ও আদর্শ সমাধান দেখো।" },
      { property: "og:title", content: "লিখিত পরীক্ষার ফলাফল" },
      { property: "og:description", content: "প্রতিটি প্রশ্নে প্রাপ্ত নম্বর, ভুলের ব্যাখ্যা ও আদর্শ সমাধান।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <WrittenResultPage />
    </RequireAuth>
  ),
});

function WrittenResultPage() {
  const [result] = useState(() => loadWrittenResult());
  const [open, setOpen] = useState<number | null>(0);

  if (!result) {
    return (
      <PageShell title="ফলাফল">
        <PageTransition>
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-destructive" />
            <p className="text-[15px] text-foreground">কোনো ফলাফল পাওয়া যায়নি।</p>
            <Link
              to="/exam"
              className="mt-4 inline-block rounded-full bg-brand px-5 py-2 text-[14px] font-semibold text-brand-foreground"
            >
              পরীক্ষা কেন্দ্রে ফেরো
            </Link>
          </div>
        </PageTransition>
      </PageShell>
    );
  }

  const pct = result.totalMarks > 0 ? Math.round((result.awardedMarks / result.totalMarks) * 100) : 0;
  const mins = Math.floor(result.timeTakenSec / 60);

  return (
    <PageShell title="লিখিত ফলাফল">
      <PageTransition>
        <section className="mb-5 rounded-2xl border-2 border-brand/40 bg-card p-5 text-center">
          <Award className="mx-auto mb-2 h-8 w-8 text-brand" />
          <p className="text-[13px] text-muted-foreground">{result.title}</p>
          <p className="mt-1 text-[34px] font-bold leading-none tabular-nums text-foreground">
            {result.awardedMarks}
            <span className="text-[20px] text-muted-foreground"> / {result.totalMarks}</span>
          </p>
          <p className="mt-2 text-[15px] font-semibold text-brand">{pct}% নম্বর</p>
          <p className="mt-1 flex items-center justify-center gap-1.5 text-[13px] text-muted-foreground">
            <Clock className="h-3.5 w-3.5" /> {mins} মিনিটে জমা
            {result.autoSubmitted ? " (সময় শেষ)" : ""}
          </p>
        </section>

        <h2 className="mb-3 text-[18px] font-bold text-foreground">প্রশ্নভিত্তিক মূল্যায়ন</h2>
        <div className="space-y-3 pb-28">
          {result.items.map((it, i) => {
            const expanded = open === i;
            const ratio = it.marks > 0 ? it.awarded / it.marks : 0;
            const tone = ratio >= 0.7 ? "var(--chart-2)" : ratio >= 0.4 ? "var(--chart-4)" : "var(--destructive)";
            return (
              <div
                key={i}
                className="overflow-hidden rounded-2xl border-2 bg-card"
                style={{ borderColor: `color-mix(in oklab, ${tone} 40%, transparent)` }}
              >
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : i)}
                  className="flex w-full items-start gap-3 p-4 text-left"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold"
                    style={{ background: `color-mix(in oklab, ${tone} 20%, transparent)`, color: tone }}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <MathText as="span" className="block text-[15px] font-semibold leading-snug text-foreground">
                      {it.question}
                    </MathText>
                    <span className="mt-1 block text-[13px] font-bold" style={{ color: tone }}>
                      {it.awarded} / {it.marks} নম্বর {it.answered ? "" : "· উত্তর জমা হয়নি"}
                    </span>
                  </span>
                  <ChevronDown
                    className={"h-5 w-5 shrink-0 text-muted-foreground transition-transform " + (expanded ? "rotate-180" : "")}
                  />
                </button>

                {expanded && (
                  <div className="space-y-3 border-t border-border p-4">
                    <div>
                      <p className="mb-1 text-[13px] font-bold text-foreground">AI মন্তব্য</p>
                      <MathText as="div" className="text-[14px] leading-relaxed text-muted-foreground">
                        {it.feedback}
                      </MathText>
                    </div>
                    <div>
                      <p className="mb-1 text-[13px] font-bold text-foreground">আদর্শ সমাধান</p>
                      <MathText as="div" className="text-[14px] leading-relaxed text-foreground">
                        {it.solution}
                      </MathText>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <Link
          to="/exam"
          className="fixed inset-x-0 bottom-20 z-30 mx-auto flex max-w-md items-center justify-center gap-2 rounded-full bg-brand px-6 py-3.5 text-[16px] font-semibold text-brand-foreground shadow-lg"
          style={{ width: "calc(100% - 2.5rem)" }}
        >
          <RotateCcw className="h-4 w-4" /> নতুন পরীক্ষা দাও
        </Link>
      </PageTransition>
    </PageShell>
  );
}
