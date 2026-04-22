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
  addExam,
  addSubject,
  addTopic,
  removeExam,
  removeSubject,
  removeTopic,
  setTopicStatus,
  type TopicStatus,
} from "@/lib/customSyllabus";
import { BookCheck, ChevronLeft, Plus, Trash2, GraduationCap, Sparkles, FileText } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/syllabus")({
  head: () => ({
    meta: [
      { title: "সিলেবাস — অনুশীলন" },
      { name: "description", content: "তোমার Exam, বিষয় ও টপিক যোগ করো এবং অগ্রগতি ট্র্যাক করো।" },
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
  const { exams } = useCustomSyllabus();

  const examsForLevel = useMemo(
    () => exams.filter((e) => e.level === level),
    [exams, level],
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

  const [newExamName, setNewExamName] = useState("");
  const [newSubjectByExam, setNewSubjectByExam] = useState<Record<string, string>>({});
  const [newTopicBySubject, setNewTopicBySubject] = useState<Record<string, string>>({});

  function handleAddExam() {
    const name = newExamName.trim();
    if (!name) return toast.error("Exam-এর নাম লিখো (যেমন: Model Test 1)");
    addExam(name, level);
    setNewExamName("");
    toast.success("Exam যোগ হয়েছে");
  }

  return (
    <PageShell title="সিলেবাস">
      <Link
        to="/dashboard"
        className="mb-4 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> ড্যাশবোর্ডে ফিরে যাও
      </Link>

      {/* Segment toggle: HSC / Admission (green active) */}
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

      {/* Custom Syllabus Builder: Exam → Subject → Topic */}
      <section className="mb-6 animate-fade-in rounded-2xl border-2 border-success/30 bg-success/5 p-4">
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-success" />
          <h2 className="text-[16px] font-bold text-foreground">
            আমার {level === "admission" ? "Admission" : "HSC"} সিলেবাস
          </h2>
        </div>
        <p className="mb-3 text-[12px] text-muted-foreground">
          প্রথমে একটি Exam যোগ করো (যেমন: Model Test 1), তারপর Exam-এর ভেতরে বিষয় ও টপিক যোগ করো।
          এগুলো রুটিন বানানোর সময় Suggestions হিসেবে দেখাবে।
        </p>

        {/* Add Exam */}
        <div className="mb-4 flex gap-2">
          <input
            className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
            placeholder="Exam-এর নাম (যেমন: Model Test 1)"
            value={newExamName}
            onChange={(e) => setNewExamName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAddExam()}
          />
          <Button size="sm" onClick={handleAddExam}>
            <Plus className="mr-1 h-4 w-4" /> Exam যোগ করো
          </Button>
        </div>

        {examsForLevel.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-[13px] text-muted-foreground">
            এখনো কোনো Exam যোগ করোনি।
          </p>
        ) : (
          <div className="space-y-4">
            {examsForLevel.map((exam) => (
              <div key={exam.id} className="rounded-2xl border-2 border-brand/30 bg-card p-3">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-[16px] font-bold text-foreground">
                    <FileText className="h-4 w-4 text-brand" />
                    {exam.name}
                  </h3>
                  <button
                    onClick={() => removeExam(exam.id)}
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    aria-label="Exam মুছো"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Add Subject */}
                <div className="mb-3 flex gap-2">
                  <input
                    className="flex-1 rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                    placeholder="নতুন বিষয় (যেমন: পদার্থবিজ্ঞান)"
                    value={newSubjectByExam[exam.id] ?? ""}
                    onChange={(e) =>
                      setNewSubjectByExam((m) => ({ ...m, [exam.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const name = (newSubjectByExam[exam.id] ?? "").trim();
                        if (!name) return;
                        addSubject(exam.id, name);
                        setNewSubjectByExam((m) => ({ ...m, [exam.id]: "" }));
                      }
                    }}
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const name = (newSubjectByExam[exam.id] ?? "").trim();
                      if (!name) return;
                      addSubject(exam.id, name);
                      setNewSubjectByExam((m) => ({ ...m, [exam.id]: "" }));
                    }}
                  >
                    + বিষয়
                  </Button>
                </div>

                {exam.subjects.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-3 text-center text-[12px] text-muted-foreground">
                    কোনো বিষয় নেই — উপরে যোগ করো।
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {exam.subjects.map((s) => (
                      <div key={s.id} className="rounded-xl border border-border bg-background/50 p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <h4 className="text-[14px] font-bold text-foreground">{s.name}</h4>
                          <button
                            onClick={() => removeSubject(exam.id, s.id)}
                            className="rounded-md p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            aria-label="বিষয় মুছো"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                const n = (newTopicBySubject[s.id] ?? "").trim();
                                if (!n) return;
                                addTopic(exam.id, s.id, n);
                                setNewTopicBySubject((m) => ({ ...m, [s.id]: "" }));
                              }
                            }}
                          />
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              const n = (newTopicBySubject[s.id] ?? "").trim();
                              if (!n) return;
                              addTopic(exam.id, s.id, n);
                              setNewTopicBySubject((m) => ({ ...m, [s.id]: "" }));
                            }}
                          >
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
                                className="flex items-center gap-2 rounded-lg border border-border/60 bg-card p-2"
                              >
                                <span
                                  className={
                                    "flex-1 text-[13.5px] " +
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
                                    setTopicStatus(exam.id, s.id, t.id, e.target.value as TopicStatus)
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
                                  onClick={() => removeTopic(exam.id, s.id, t.id)}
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
