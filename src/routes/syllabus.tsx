import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  useApprovedMcqCounts,
  useToggleCanonicalChapterDone,
  useUserProgressSet,
} from "@/hooks/useDashboardData";
import { useCustomSyllabus } from "@/hooks/useCustomSyllabus";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/personal";
import { getSubjectsForGroup, type Subject, type Paper } from "@/data/mockTestData";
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
import { ChevronLeft, Plus, Trash2, GraduationCap, Sparkles, FileText } from "lucide-react";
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

const STATUS_LABEL: Record<TopicStatus, string> = {
  not_started: "শুরু হয়নি",
  in_progress: "চলছে",
  done: "সম্পন্ন",
};

type Level = "hsc" | "admission";

function SyllabusPage() {
  const { user } = useAuth();
  const [level, setLevel] = useState<Level>("admission");
  const [studyGroup, setStudyGroup] = useState<string | null>(null);
  const { exams } = useCustomSyllabus();
  const mcqCountsQ = useApprovedMcqCounts();
  const progressSetQ = useUserProgressSet();
  const toggle = useToggleCanonicalChapterDone();

  // Fetch the user's study_group so we filter to relevant subjects.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("study_group")
        .eq("id", user.id)
        .maybeSingle();
      if (!cancelled) setStudyGroup(data?.study_group ?? null);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const subjectsForUser: Subject[] = useMemo(
    () => getSubjectsForGroup(studyGroup),
    [studyGroup],
  );

  const examsForLevel = useMemo(
    () => exams.filter((e) => e.level === level),
    [exams, level],
  );

  const mcqCounts = mcqCountsQ.data ?? new Map<string, number>();
  const doneSet = progressSetQ.data ?? new Set<string>();

  // Per-subject completion stats (across all chapters of all papers).
  const subjectStats = useMemo(() => {
    const m = new Map<string, { total: number; done: number }>();
    subjectsForUser.forEach((s) => {
      let total = 0;
      let done = 0;
      s.papers.forEach((p) => {
        p.chapters.forEach((c) => {
          total += 1;
          if (doneSet.has(c.id)) done += 1;
        });
      });
      m.set(s.id, { total, done });
    });
    return m;
  }, [subjectsForUser, doneSet]);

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

  function handleToggleChapter(chapterId: string, next: boolean) {
    toggle.mutate({ chapterId, isCompleted: next });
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

      {/* Institutional (NCTB) Syllabus — full chapter list per subject/paper */}
      <h2 className="mb-3 text-[16px] font-bold text-foreground">প্রাতিষ্ঠানিক সিলেবাস (NCTB)</h2>
      <p className="mb-4 text-[12px] text-muted-foreground">
        প্রতিটি অধ্যায়ের পাশে অনুশীলনের জন্য উপলব্ধ MCQ সংখ্যা দেখানো হলো। যেগুলোতে এখনো প্রশ্ন
        যোগ হয়নি সেগুলোতে <span className="font-semibold">শীঘ্রই আসছে</span> দেখাবে।
      </p>

      <div className="space-y-5 pb-6">
        {subjectsForUser.map((subject) => {
          const stats = subjectStats.get(subject.id) ?? { total: 0, done: 0 };
          const pct = stats.total === 0 ? 0 : Math.round((stats.done * 100) / stats.total);
          return (
            <SubjectCard
              key={subject.id}
              subject={subject}
              pct={pct}
              done={stats.done}
              total={stats.total}
              mcqCounts={mcqCounts}
              doneSet={doneSet}
              onToggle={handleToggleChapter}
              togglePending={toggle.isPending}
            />
          );
        })}
      </div>
    </PageShell>
  );
}

function SubjectCard({
  subject,
  pct,
  done,
  total,
  mcqCounts,
  doneSet,
  onToggle,
  togglePending,
}: {
  subject: Subject;
  pct: number;
  done: number;
  total: number;
  mcqCounts: Map<string, number>;
  doneSet: Set<string>;
  onToggle: (chapterId: string, next: boolean) => void;
  togglePending: boolean;
}) {
  return (
    <section
      className="rounded-2xl border-2 bg-card p-4"
      style={{ borderColor: `color-mix(in oklab, ${subject.color} 45%, transparent)` }}
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[18px] font-bold text-foreground">{subject.name}</h2>
        <span className="text-[12px] font-semibold text-muted-foreground">
          {done}/{total} · {pct}%
        </span>
      </div>
      <div className="mb-3 h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${pct}%`, background: subject.color }}
        />
      </div>

      <div className="space-y-3">
        {subject.papers.map((paper) => (
          <PaperBlock
            key={paper.id}
            subjectColor={subject.color}
            paper={paper}
            mcqCounts={mcqCounts}
            doneSet={doneSet}
            onToggle={onToggle}
            togglePending={togglePending}
            showPaperLabel={subject.papers.length > 1}
          />
        ))}
      </div>
    </section>
  );
}

function PaperBlock({
  paper,
  subjectColor,
  mcqCounts,
  doneSet,
  onToggle,
  togglePending,
  showPaperLabel,
}: {
  paper: Paper;
  subjectColor: string;
  mcqCounts: Map<string, number>;
  doneSet: Set<string>;
  onToggle: (chapterId: string, next: boolean) => void;
  togglePending: boolean;
  showPaperLabel: boolean;
}) {
  return (
    <div>
      {showPaperLabel && (
        <div className="mb-2 flex items-center gap-2">
          <span
            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
            style={{
              background: `color-mix(in oklab, ${subjectColor} 22%, transparent)`,
              color: subjectColor,
            }}
          >
            {paper.name}
          </span>
        </div>
      )}
      <ul className="space-y-1.5">
        {paper.chapters.map((c, idx) => {
          const count = mcqCounts.get(c.id) ?? 0;
          const isDone = doneSet.has(c.id);
          return (
            <li
              key={c.id}
              className="flex items-center gap-3 rounded-lg border border-border/60 bg-background/50 p-2.5"
            >
              <Checkbox
                checked={isDone}
                disabled={togglePending}
                onCheckedChange={(v) => onToggle(c.id, v === true)}
              />
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-foreground">
                {idx + 1}
              </span>
              <span
                className={
                  "flex-1 text-[14px] leading-tight " +
                  (isDone
                    ? "text-muted-foreground line-through"
                    : "text-foreground")
                }
              >
                {c.name}
              </span>
              {count > 0 ? (
                <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-bold text-success">
                  {count} MCQ
                </span>
              ) : (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
                  শীঘ্রই আসছে
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
