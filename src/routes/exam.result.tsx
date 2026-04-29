import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { CheckCircle2, XCircle, MinusCircle, Trophy, RotateCcw, AlertCircle } from "lucide-react";
import { loadResult } from "@/lib/examSession";
import { MathText } from "@/components/MathText";

export const Route = createFileRoute("/exam/result")({
  head: () => ({
    meta: [
      { title: "ফলাফল — মক টেস্ট" },
      { name: "description", content: "তোমার পরীক্ষার বিস্তারিত ফলাফল ও ব্যাখ্যা।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <ResultPage />
    </RequireAuth>
  ),
});

const OPTION_LABELS = ["i", "ii", "iii", "iv"] as const;

type FilterKind = "all" | "correct" | "wrong" | "skipped";

function ResultPage() {
  const [result] = useState(() => loadResult());
  const [filter, setFilter] = useState<FilterKind>("all");

  const stats = useMemo(() => {
    if (!result) return { correct: [], wrong: [], skipped: [], total: 0 };
    const correct: number[] = [];
    const wrong: number[] = [];
    const skipped: number[] = [];
    result.questions.forEach((q, i) => {
      const a = result.answers[i];
      if (a === null || a === undefined) skipped.push(i);
      else if (a === q.correctIndex) correct.push(i);
      else wrong.push(i);
    });
    return { correct, wrong, skipped, total: result.questions.length };
  }, [result]);

  if (!result) {
    return (
      <PageShell title="ফলাফল">
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
          <AlertCircle className="mx-auto mb-3 h-8 w-8 text-destructive" />
          <p className="text-[15px] text-foreground">কোনো ফলাফল পাওয়া যায়নি।</p>
          <Link
            to="/exam/select"
            className="mt-4 inline-block rounded-full bg-brand px-5 py-2 text-[14px] font-semibold text-brand-foreground"
          >
            নতুন পরীক্ষা শুরু করো
          </Link>
        </div>
      </PageShell>
    );
  }

  const score = stats.correct.length;
  const pct = Math.round((score / stats.total) * 100);

  return (
    <PageShell title="ফলাফল">
      {/* Score card */}
      <section className="mb-5 rounded-2xl border-2 border-brand/30 bg-card p-5 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-brand/15 text-brand">
          <Trophy className="h-7 w-7" />
        </div>
        <p className="text-[14px] text-muted-foreground">তোমার স্কোর</p>
        <p className="mt-1 text-4xl font-bold text-foreground">
          {score}
          <span className="text-xl text-muted-foreground"> / {stats.total}</span>
        </p>
        <p className="mt-1 text-[14px] font-semibold text-brand">{pct}%</p>
        <p className="mt-2 text-[13px] text-muted-foreground">
          {result.subjectName} — {result.paperName}
          {result.autoSubmitted && (
            <span className="ml-2 rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-medium text-warning">
              সময় শেষ — অটো সাবমিট
            </span>
          )}
        </p>

        <div className="mt-4 grid grid-cols-4 gap-2">
          <StatButton
            icon={<Trophy className="h-4 w-4" />}
            label="সব"
            value={stats.total}
            color="var(--brand)"
            active={filter === "all"}
            onClick={() => setFilter("all")}
          />
          <StatButton
            icon={<CheckCircle2 className="h-4 w-4" />}
            label="সঠিক"
            value={stats.correct.length}
            color="var(--success)"
            active={filter === "correct"}
            onClick={() => setFilter("correct")}
          />
          <StatButton
            icon={<XCircle className="h-4 w-4" />}
            label="ভুল"
            value={stats.wrong.length}
            color="var(--destructive)"
            active={filter === "wrong"}
            onClick={() => setFilter("wrong")}
          />
          <StatButton
            icon={<MinusCircle className="h-4 w-4" />}
            label="স্কিপ"
            value={stats.skipped.length}
            color="var(--muted-foreground)"
            active={filter === "skipped"}
            onClick={() => setFilter("skipped")}
          />
        </div>
      </section>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as FilterKind)} className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="all" className="text-[12px]">
            সব ({stats.total})
          </TabsTrigger>
          <TabsTrigger value="correct" className="text-[12px]">
            সঠিক ({stats.correct.length})
          </TabsTrigger>
          <TabsTrigger value="wrong" className="text-[12px]">
            ভুল ({stats.wrong.length})
          </TabsTrigger>
          <TabsTrigger value="skipped" className="text-[12px]">
            স্কিপ ({stats.skipped.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-4">
          <QuestionList
            indices={result.questions.map((_, i) => i)}
            kind="all"
            result={result}
          />
        </TabsContent>
        <TabsContent value="correct" className="mt-4">
          <QuestionList indices={stats.correct} kind="correct" result={result} />
        </TabsContent>
        <TabsContent value="wrong" className="mt-4">
          <QuestionList indices={stats.wrong} kind="wrong" result={result} />
        </TabsContent>
        <TabsContent value="skipped" className="mt-4">
          <QuestionList indices={stats.skipped} kind="skipped" result={result} />
        </TabsContent>
      </Tabs>

      <div className="mt-6 flex gap-2 pb-4">
        <Link
          to="/exam/select"
          className="flex flex-1 items-center justify-center gap-2 rounded-full bg-brand px-5 py-3 text-[15px] font-semibold text-brand-foreground"
        >
          <RotateCcw className="h-4 w-4" />
          আরেকটি পরীক্ষা
        </Link>
        <Link
          to="/dashboard"
          className="flex flex-1 items-center justify-center rounded-full border border-border bg-card px-5 py-3 text-[15px] font-semibold text-foreground"
        >
          ড্যাশবোর্ড
        </Link>
      </div>
    </PageShell>
  );
}

function StatButton({
  icon,
  label,
  value,
  color,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="rounded-xl border p-2.5 text-center transition-all active:scale-95"
      style={{
        background: `color-mix(in oklab, ${color} ${active ? 22 : 10}%, transparent)`,
        borderColor: `color-mix(in oklab, ${color} ${active ? 70 : 30}%, transparent)`,
        boxShadow: active ? `0 0 0 2px color-mix(in oklab, ${color} 40%, transparent)` : undefined,
      }}
    >
      <div
        className="mx-auto mb-1 flex h-7 w-7 items-center justify-center rounded-full"
        style={{ background: `color-mix(in oklab, ${color} 20%, transparent)`, color }}
      >
        {icon}
      </div>
      <p className="text-[18px] font-bold leading-none" style={{ color }}>
        {value}
      </p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{label}</p>
    </button>
  );
}

function QuestionList({
  indices,
  kind,
  result,
}: {
  indices: number[];
  kind: FilterKind;
  result: NonNullable<ReturnType<typeof loadResult>>;
}) {
  if (indices.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center">
        <p className="text-[14px] text-muted-foreground">এই বিভাগে কোনো প্রশ্ন নেই।</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {indices.map((i) => {
        const q = result.questions[i];
        const userAnswer = result.answers[i];
        return (
          <article key={q.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="mb-2 flex items-start gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-[13px] font-bold text-foreground">
                {i + 1}
              </span>
              <MathText as="p" className="text-[15px] font-semibold text-foreground leading-snug">
                {q.question}
              </MathText>
            </div>
            <div className="mt-3 space-y-1.5">
              {q.options.map((opt, oIdx) => {
                const isCorrect = oIdx === q.correctIndex;
                const isUser = oIdx === userAnswer;
                let cls = "border-border bg-background/40 text-foreground";
                if (isCorrect) cls = "border-success/50 bg-success/10 text-foreground";
                else if (isUser && !isCorrect)
                  cls = "border-destructive/50 bg-destructive/10 text-foreground";
                return (
                  <div
                    key={oIdx}
                    className={"flex items-start gap-2 rounded-lg border p-2.5 " + cls}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-card text-[11px] font-bold">
                      {OPTION_LABELS[oIdx]}
                    </span>
                    <MathText className="flex-1 text-[14px] leading-snug">{opt}</MathText>
                    {isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />}
                    {isUser && !isCorrect && (
                      <XCircle className="h-4 w-4 shrink-0 text-destructive" />
                    )}
                  </div>
                );
              })}
            </div>
            {kind === "skipped" && (
              <p className="mt-3 text-[12px] text-muted-foreground">
                তুমি এই প্রশ্নটি উত্তর দাওনি।
              </p>
            )}
            <div className="mt-3 rounded-xl border border-brand/20 bg-accent/30 p-3">
              <p className="text-[12px] font-semibold text-brand">ব্যাখ্যা</p>
              <MathText as="p" className="mt-1 text-[13px] text-foreground leading-snug">{q.explanation}</MathText>
            </div>
          </article>
        );
      })}
    </div>
  );
}
