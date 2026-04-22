import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { Checkbox } from "@/components/ui/checkbox";
import {
  useChaptersWithProgress,
  useToggleChapterDone,
  useSyllabusProgress,
  type ChapterRow,
} from "@/hooks/useDashboardData";
import { BookCheck, ChevronLeft } from "lucide-react";

export const Route = createFileRoute("/syllabus")({
  head: () => ({
    meta: [
      { title: "সিলেবাস — অনুশীলন" },
      { name: "description", content: "তোমার অধ্যায়ের অগ্রগতি দেখো এবং অধ্যায় সম্পন্ন হিসেবে চিহ্নিত করো।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <SyllabusPage />
    </RequireAuth>
  ),
});

const SUBJECT_LABELS: Record<string, string> = {
  physics: "পদার্থবিজ্ঞান",
  chemistry: "রসায়ন",
  math: "গণিত",
  higher_math: "উচ্চতর গণিত",
  biology: "জীববিজ্ঞান",
  ict: "তথ্য ও যোগাযোগ প্রযুক্তি",
  english: "ইংরেজি",
  bangla: "বাংলা",
};
const SUBJECT_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

function SyllabusPage() {
  const chaptersQ = useChaptersWithProgress();
  const progressQ = useSyllabusProgress();
  const toggle = useToggleChapterDone();

  const grouped = useMemo(() => {
    const m = new Map<string, ChapterRow[]>();
    (chaptersQ.data ?? []).forEach((c) => {
      const arr = m.get(c.subject_id) ?? [];
      arr.push(c);
      m.set(c.subject_id, arr);
    });
    return Array.from(m.entries());
  }, [chaptersQ.data]);

  const pctMap = useMemo(() => {
    const m = new Map<string, number>();
    (progressQ.data ?? []).forEach((p) => m.set(p.subject_id, p.pct));
    return m;
  }, [progressQ.data]);

  return (
    <PageShell title="সিলেবাস">
      <Link
        to="/dashboard"
        className="mb-4 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> ড্যাশবোর্ডে ফিরে যাও
      </Link>

      {chaptersQ.isLoading ? (
        <p className="text-sm text-muted-foreground">লোড হচ্ছে…</p>
      ) : grouped.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-6 text-center">
          <BookCheck className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">এখনো কোনো অধ্যায় যোগ করা হয়নি।</p>
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map(([subjectId, chapters], idx) => {
            const color = SUBJECT_COLORS[idx % SUBJECT_COLORS.length];
            const pct = pctMap.get(subjectId) ?? 0;
            const label = SUBJECT_LABELS[subjectId] ?? subjectId;
            return (
              <section
                key={subjectId}
                className="rounded-2xl border-2 bg-card p-4"
                style={{ borderColor: `color-mix(in oklab, ${color} 45%, transparent)` }}
              >
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-[18px] font-bold text-foreground">{label}</h2>
                  <span className="text-[12px] font-semibold text-muted-foreground">{pct}%</span>
                </div>
                <div className="mb-3 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, background: color }}
                  />
                </div>
                <ul className="space-y-1.5">
                  {chapters.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center gap-3 rounded-lg border border-border/60 bg-background/50 p-2.5"
                    >
                      <Checkbox
                        checked={c.is_completed}
                        disabled={toggle.isPending}
                        onCheckedChange={(v) =>
                          toggle.mutate({ chapterId: c.id, isCompleted: v === true })
                        }
                      />
                      <span
                        className={
                          "flex-1 text-[14px] " +
                          (c.is_completed
                            ? "text-muted-foreground line-through"
                            : "text-foreground")
                        }
                      >
                        {c.chapter_name}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}
