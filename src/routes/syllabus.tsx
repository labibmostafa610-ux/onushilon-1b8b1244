import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  useChaptersWithProgress,
  useToggleChapterDone,
  useSyllabusProgress,
  type ChapterRow,
} from "@/hooks/useDashboardData";
import { useCustomSyllabus } from "@/hooks/useCustomSyllabus";
import {
  addSubject,
  addTopic,
  removeSubject,
  removeTopic,
  setTopicStatus,
  type TopicStatus,
} from "@/lib/customSyllabus";
import { BookCheck, ChevronLeft, Plus, Trash2, GraduationCap, Sparkles } from "lucide-react";
import { toast } from "sonner";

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

const STATUS_LABEL: Record<TopicStatus, string> = {
  not_started: "শুরু হয়নি",
  in_progress: "চলছে",
  done: "সম্পন্ন",
};

type Level = "hsc" | "admission";

function SyllabusPage() {
  const [level, setLevel] = useState<Level>("admission");
  const chaptersQ = useChaptersWithProgress();
  const progressQ = useSyllabusProgress();
  const toggle = useToggleChapterDone();
  const { data: customAll } = useCustomSyllabus();

  const customForLevel = useMemo(
    () => customAll.filter((s) => s.level === level),
    [customAll, level],
  );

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

  const [newSubject, setNewSubject] = useState("");
  const [newTopicBySubject, setNewTopicBySubject] = useState<Record<string, string>>({});

  function handleAddSubject() {
    const name = newSubject.trim();
    if (!name) return toast.error("বিষয়ের নাম লিখো");
    addSubject(name, level);
    setNewSubject("");
    toast.success("বিষয় যোগ হয়েছে");
  }

  function handleAddTopic(subjectId: string) {
    const name = (newTopicBySubject[subjectId] ?? "").trim();
    if (!name) return;
    addTopic(subjectId, name);
    setNewTopicBySubject((m) => ({ ...m, [subjectId]: "" }));
  }

  return (
    <PageShell title="সিলেবাস">
      <Link
        to="/dashboard"
        className="mb-4 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> ড্যাশবোর্ডে ফিরে যাও
      </Link>

      {/* Segment toggle: HSC / Admission */}
      <div
        role="tablist"
        aria-label="স্তর নির্বাচন"
        className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-border bg-muted/40 p-1.5"
      >
        {(["admission", "hsc"] as const).map((opt) => {
          const active = level === opt;
          return (
            <button
              key={opt}
              role="tab"
              aria-selected={active}
              onClick={() => setLevel(opt)}
              className={
                "flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold " +
                (active
                  ? "bg-success text-success-foreground shadow-md ring-2 ring-success/40"
                  : "bg-transparent text-muted-foreground hover:bg-background/60")
              }
            >
              <GraduationCap className="h-4 w-4" />
              {opt === "admission" ? "Admission" : "HSC"}
              {active && (
                <span className="ml-1 rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold">
                  ACTIVE
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* My Custom Syllabus (localStorage) */}
      <section className="mb-6 animate-fade-in rounded-2xl border-2 border-success/30 bg-success/5 p-4">
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-success" />
          <h2 className="text-[16px] font-bold text-foreground">
            আমার {level === "admission" ? "Admission" : "HSC"} সিলেবাস
          </h2>
        </div>
        <p className="mb-3 text-[12px] text-muted-foreground">
          নিজের বিষয় ও টপিক যোগ করো। এগুলো রুটিন বানানোর সময় Suggestions হিসেবে দেখাবে।
        </p>

        <div className="mb-3 flex gap-2">
          <input
            className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
            placeholder="বিষয়ের নাম (যেমন: পদার্থবিজ্ঞান)"
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAddSubject()}
          />
          <Button size="sm" onClick={handleAddSubject}>
            <Plus className="mr-1 h-4 w-4" /> যোগ
          </Button>
        </div>

        {customForLevel.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-[13px] text-muted-foreground">
            এখনো কোনো বিষয় যোগ করোনি।
          </p>
        ) : (
          <div className="space-y-3">
            {customForLevel.map((s) => (
              <div key={s.id} className="rounded-xl border border-border bg-card p-3">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-[15px] font-bold text-foreground">{s.name}</h3>
                  <button
                    onClick={() => removeSubject(s.id)}
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    aria-label="বিষয় মুছো"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mb-2 flex gap-2">
                  <input
                    className="flex-1 rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                    placeholder="নতুন টপিক"
                    value={newTopicBySubject[s.id] ?? ""}
                    onChange={(e) =>
                      setNewTopicBySubject((m) => ({ ...m, [s.id]: e.target.value }))
                    }
                    onKeyDown={(e) => e.key === "Enter" && handleAddTopic(s.id)}
                  />
                  <Button size="sm" variant="secondary" onClick={() => handleAddTopic(s.id)}>
                    +
                  </Button>
                </div>

                {s.topics.length === 0 ? (
                  <p className="text-[12px] text-muted-foreground">কোনো টপিক নেই।</p>
                ) : (
                  <ul className="space-y-1.5">
                    {s.topics.map((t) => (
                      <li
                        key={t.id}
                        className="flex items-center gap-2 rounded-lg border border-border/60 bg-background/50 p-2"
                      >
                        <span
                          className={
                            "flex-1 text-[14px] " +
                            (t.status === "done"
                              ? "text-muted-foreground line-through"
                              : "text-foreground")
                          }
                        >
                          {t.name}
                        </span>
                        <select
                          value={t.status}
                          onChange={(e) =>
                            setTopicStatus(s.id, t.id, e.target.value as TopicStatus)
                          }
                          className={
                            "rounded-md border px-2 py-1 text-[11px] font-semibold " +
                            (t.status === "done"
                              ? "border-success/40 bg-success/10 text-success"
                              : t.status === "in_progress"
                                ? "border-warning/40 bg-warning/10 text-warning-foreground"
                                : "border-destructive/30 bg-destructive/10 text-destructive")
                          }
                        >
                          {(Object.keys(STATUS_LABEL) as TopicStatus[]).map((k) => (
                            <option key={k} value={k}>
                              {STATUS_LABEL[k]}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => removeTopic(s.id, t.id)}
                          className="rounded-md p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          aria-label="টপিক মুছো"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* DB chapters progress */}
      <h2 className="mb-3 text-[16px] font-bold text-foreground">প্রাতিষ্ঠানিক সিলেবাস</h2>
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
