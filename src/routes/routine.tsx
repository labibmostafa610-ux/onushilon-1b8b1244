import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";

import { useRevisionSyllabus } from "@/hooks/useRevisionSyllabus";
import {
  generateRoutine,
  setTaskDone,
  todayTasks,
  progressPct,
  daysRemaining,
  type RevisionTask,
  type TimeSlot,
} from "@/lib/revisionSyllabus";
import { SCIENCE_SUBJECTS } from "@/data/scienceCatalog";
import {
  useAllRoutines,
  useDeleteRoutine,
  useApplyRoutineTemplate,
  ROUTINE_TEMPLATES,
  type Routine,
} from "@/hooks/useDashboardData";
import { supabase } from "@/integrations/supabase/personal";
import { useAuth } from "@/lib/auth";
import { useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  Sparkles,
  Calendar as CalendarIcon,
  Trash2,
  Plus,
  Loader2,
  Wand2,
  CheckCircle2,
  Circle,
  Clock,
  Timer,
  BookOpen,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import { MathText } from "@/components/MathText";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";

export const Route = createFileRoute("/routine")({
  head: () => ({
    meta: [
      { title: "Routine — অনুশীলন" },
      { name: "description", content: "Revision Routine আর Customized সাপ্তাহিক রুটিন তৈরি করো।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <RoutinePage />
    </RequireAuth>
  ),
});

type Mode = "revision" | "custom";
const DAYS_BN = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];

function RoutinePage() {
  const [mode, setMode] = useState<Mode>("revision");

  return (
    <PageShell title="Routine">
      <Link
        to="/dashboard"
        className="mb-4 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> ড্যাশবোর্ডে ফিরে যাও
      </Link>

      {/* Mode toggle */}
      <div
        role="tablist"
        className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-border bg-muted/40 p-1.5"
      >
        {([
          { id: "revision", label: "Revision Routine", icon: <Wand2 className="h-4 w-4" /> },
          { id: "custom", label: "Customized", icon: <CalendarIcon className="h-4 w-4" /> },
        ] as const).map((opt) => {
          const active = mode === opt.id;
          return (
            <button
              key={opt.id}
              role="tab"
              aria-selected={active}
              onClick={() => setMode(opt.id)}
              className={
                "flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold " +
                (active
                  ? "bg-success text-success-foreground shadow-md ring-2 ring-success/40"
                  : "bg-transparent text-muted-foreground hover:bg-background/60")
              }
            >
              {opt.icon}
              {opt.label}
            </button>
          );
        })}
      </div>

      {mode === "revision" ? <RevisionMode /> : <CustomMode />}
    </PageShell>
  );
}

// ============= REVISION MODE =============
function defaultSlots(): TimeSlot[] {
  return [
    { id: "s_morning", startTime: "08:00", endTime: "10:00" },
    { id: "s_evening", startTime: "19:00", endTime: "21:00" },
  ];
}

function RevisionMode() {
  const { items } = useRevisionSyllabus();
  const [selectedId, setSelectedId] = useState<string>("");
  const [examDate, setExamDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [slots, setSlots] = useState<TimeSlot[]>(defaultSlots);

  const selected = useMemo(() => items.find((s) => s.id === selectedId), [items, selectedId]);

  // Sync exam date / slots from existing routine when switching syllabus.
  function pickSyllabus(id: string) {
    setSelectedId(id);
    const s = items.find((x) => x.id === id);
    if (s?.examDate) setExamDate(s.examDate);
    if (s?.routine?.timeSlots?.length) setSlots(s.routine.timeSlots);
  }

  const daysLeft = useMemo(() => {
    if (!examDate) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exam = new Date(examDate + "T00:00:00");
    return Math.max(0, Math.ceil((exam.getTime() - today.getTime()) / 86400000));
  }, [examDate]);

  const pacing = useMemo(() => {
    if (!selected || !daysLeft || daysLeft < 1) return null;
    const pending = selected.chapters.filter((c) => !c.completed).length;
    if (pending === 0) return null;
    return Math.ceil(pending / daysLeft);
  }, [selected, daysLeft]);

  function addSlot() {
    setSlots((s) => [
      ...s,
      { id: "s_" + Math.random().toString(36).slice(2, 8), startTime: "15:00", endTime: "17:00" },
    ]);
  }
  function updateSlot(id: string, patch: Partial<TimeSlot>) {
    setSlots((s) => s.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }
  function removeSlot(id: string) {
    setSlots((s) => s.filter((x) => x.id !== id));
  }

  function handleGenerate() {
    if (!selected) {
      toast.error("একটি syllabus বেছে নাও");
      return;
    }
    if (!examDate) {
      toast.error("পরীক্ষার তারিখ দাও");
      return;
    }
    if (slots.length === 0) {
      toast.error("কমপক্ষে একটি time slot যোগ করো");
      return;
    }
    generateRoutine(selected.id, { examDate, timeSlots: slots });
    toast.success("Daily lesson plan তৈরি হয়েছে");
  }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-border bg-muted/30 p-8 text-center">
        <Sparkles className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="mb-1 text-[15px] font-bold text-foreground">প্রথমে একটি Syllabus বানাও</p>
        <p className="mb-3 text-[13px] text-muted-foreground">
          Revision Routine শুরু করতে অন্তত একটি Exam Syllabus দরকার।
        </p>
        <Link to="/syllabus">
          <Button size="sm" className="bg-success text-success-foreground hover:bg-success/90">
            Syllabus তৈরি করো →
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Generator */}
      <section className="rounded-2xl border-2 border-success/30 bg-success/5 p-4">
        <h2 className="mb-3 flex items-center gap-2 text-[16px] font-bold text-foreground">
          <Wand2 className="h-4 w-4 text-success" /> Revision Plan তৈরি করো
        </h2>

        <label className="mb-1 block text-[12px] font-semibold text-muted-foreground">
          Syllabus বেছে নাও
        </label>
        <select
          value={selectedId}
          onChange={(e) => pickSyllabus(e.target.value)}
          className="mb-3 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="">— বেছে নাও —</option>
          {items.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.chapters.length} অধ্যায়)
            </option>
          ))}
        </select>

        <label className="mb-1 block text-[12px] font-semibold text-muted-foreground">
          🗓 পরীক্ষা পর্যন্ত কত দিন বাকি? (পরীক্ষার তারিখ)
        </label>
        <input
          type="date"
          value={examDate}
          onChange={(e) => setExamDate(e.target.value)}
          className="mb-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        {daysLeft !== null && (
          <p className="mb-3 text-[12px] font-semibold text-success">
            ⏳ বাকি আছে <span className="text-base">{daysLeft}</span> দিন
            {pacing && (
              <span className="ml-2 text-foreground">
                · প্রতিদিন ~<b>{pacing}</b>টি অধ্যায় শেষ করতে হবে
              </span>
            )}
          </p>
        )}

        <div className="mb-3">
          <div className="mb-1 flex items-center justify-between">
            <span className="flex items-center gap-1 text-[12px] font-semibold text-muted-foreground">
              <Clock className="h-3.5 w-3.5" /> Specific Study Slots
            </span>
            <Button size="sm" variant="ghost" onClick={addSlot} className="h-7 px-2 text-[12px]">
              <Plus className="mr-1 h-3 w-3" /> Slot যোগ করো
            </Button>
          </div>
          <ul className="space-y-2">
            {slots.map((sl) => (
              <li
                key={sl.id}
                className="flex items-center gap-2 rounded-md border border-border bg-background px-2 py-1.5"
              >
                <input
                  type="time"
                  value={sl.startTime}
                  onChange={(e) => updateSlot(sl.id, { startTime: e.target.value })}
                  className="flex-1 rounded border border-input bg-background px-2 py-1 text-sm"
                />
                <span className="text-muted-foreground">→</span>
                <input
                  type="time"
                  value={sl.endTime}
                  onChange={(e) => updateSlot(sl.id, { endTime: e.target.value })}
                  className="flex-1 rounded border border-input bg-background px-2 py-1 text-sm"
                />
                <button
                  onClick={() => removeSlot(sl.id)}
                  className="rounded-md p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  aria-label="মুছো"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
            {slots.length === 0 && (
              <li className="rounded-md border border-dashed border-border p-3 text-center text-[12px] text-muted-foreground">
                কোনো slot নেই — উপরে "Slot যোগ করো" চাপো।
              </li>
            )}
          </ul>
        </div>

        <Button
          onClick={handleGenerate}
          className="w-full bg-success text-success-foreground hover:bg-success/90"
          disabled={!selectedId}
        >
          <Wand2 className="mr-1 h-4 w-4" /> Plan Generate করো
        </Button>
        <p className="mt-2 text-[11px] text-muted-foreground">
          💡 সকালের slot-এ Science বিষয় priority পাবে। অধ্যায় বড় হলে নিজে থেকেই ৫০%/৩৩% portion-এ ভাগ হবে।
        </p>
      </section>

      {/* Your Routines (compact cards → modal table) */}
      <YourRoutinesSection />
    </div>
  );
}

// ============= YOUR ROUTINES =============
function YourRoutinesSection() {
  const { items } = useRevisionSyllabus();
  const withRoutine = items.filter((s) => s.routine && s.routine.dailyPlan.length > 0);
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = withRoutine.find((s) => s.id === openId) ?? null;

  if (withRoutine.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-border bg-muted/20 p-6 text-center">
        <BookOpen className="mx-auto mb-2 h-7 w-7 text-muted-foreground" />
        <p className="text-[14px] font-semibold text-foreground">Your Routines</p>
        <p className="mt-1 text-[12px] text-muted-foreground">
          এখনো কোনো routine বানানো হয়নি — উপরে syllabus বেছে "Plan Generate" করো।
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h2 className="mb-3 flex items-center gap-2 text-[15px] font-bold text-foreground">
        <BookOpen className="h-4 w-4 text-success" /> Your Routines
        <span className="ml-1 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-bold text-success">
          {withRoutine.length}
        </span>
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {withRoutine.map((s) => {
          const pct = progressPct(s);
          const dleft = daysRemaining(s);
          const created = s.routine?.generatedAt
            ? new Date(s.routine.generatedAt).toLocaleDateString("bn-BD", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : "—";
          return (
            <li key={s.id}>
              <button
                onClick={() => setOpenId(s.id)}
                className="group block w-full rounded-xl border border-border bg-background/60 p-3 text-left transition-all hover:border-success/50 hover:bg-success/5 hover:shadow-md"
              >
                <div className="mb-1.5 flex items-start justify-between gap-2">
                  <p className="line-clamp-2 text-[14px] font-bold text-foreground">
                    <MathText>{s.name}</MathText>
                  </p>
                  <Eye className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-success" />
                </div>
                <p className="mb-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <CalendarIcon className="h-3 w-3" /> তৈরি: {created}
                  {dleft !== null && (
                    <span className="ml-auto rounded bg-warning/15 px-1.5 py-0.5 font-bold text-warning">
                      ⏳ {dleft} দিন
                    </span>
                  )}
                </p>
                <div className="flex items-center gap-2">
                  <Progress value={pct} className="h-1.5 flex-1" />
                  <span className="text-[11px] font-bold text-success">{pct}%</span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      <Dialog open={!!openId} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          {opened && <RoutineTableView syllabus={opened} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function RoutineTableView({ syllabus }: { syllabus: ReturnType<typeof useRevisionSyllabus>["items"][number] }) {
  const pct = progressPct(syllabus);
  const dleft = daysRemaining(syllabus);

  // Group plan by date
  const byDate = useMemo(() => {
    const m = new Map<string, RevisionTask[]>();
    syllabus.routine!.dailyPlan.forEach((t) => {
      const arr = m.get(t.date) ?? [];
      arr.push(t);
      m.set(t.date, arr);
    });
    return Array.from(m.entries())
      .map(([d, arr]) => [d, arr.sort((a, b) => a.startTime.localeCompare(b.startTime))] as const)
      .sort((a, b) => a[0].localeCompare(b[0]));
  }, [syllabus]);

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-[16px]">
          <MathText>{syllabus.name}</MathText>
        </DialogTitle>
        <DialogDescription asChild>
          <div className="flex flex-wrap items-center gap-2 pt-1 text-[12px]">
            <span className="rounded-full bg-success/15 px-2 py-0.5 font-bold text-success">
              {pct}% সম্পন্ন
            </span>
            {dleft !== null && (
              <span className="rounded-full bg-warning/15 px-2 py-0.5 font-bold text-warning">
                ⏳ {dleft} দিন বাকি
              </span>
            )}
            <span className="text-muted-foreground">
              মোট {syllabus.routine!.dailyPlan.length} task · {syllabus.routine!.totalDays} দিন
            </span>
          </div>
        </DialogDescription>
      </DialogHeader>

      <div className="mt-2">
        <Progress value={pct} className="h-2" />
      </div>

      <div className="mt-3 space-y-4">
        {byDate.map(([date, tasks]) => (
          <div key={date} className="overflow-hidden rounded-xl border border-border">
            <div className="border-b border-border bg-muted/40 px-3 py-2 text-[12px] font-bold text-foreground">
              {formatDateBn(date)}
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[140px]">Time Slot</TableHead>
                  <TableHead className="w-[120px]">Subject</TableHead>
                  <TableHead>Daily Lesson</TableHead>
                  <TableHead className="w-[70px] text-center">Done</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map((t) => {
                  const subj = SCIENCE_SUBJECTS.find((x) => x.id === t.subjectId);
                  const ch = syllabus.chapters.find((c) => c.chapterId === t.chapterId);
                  const chapterName = ch?.name.split("—")[1]?.trim() ?? "অধ্যায়";
                  const portionLabel =
                    t.portionTotal > 1
                      ? ` — ${Math.round((100 * t.portionIndex) / t.portionTotal)}% (part ${t.portionIndex}/${t.portionTotal})`
                      : "";
                  return (
                    <TableRow key={t.id} className={t.done ? "bg-success/5" : ""}>
                      <TableCell className="whitespace-nowrap text-[12px] font-semibold text-foreground">
                        {t.startTime}
                        {t.endTime && <> – {t.endTime}</>}
                      </TableCell>
                      <TableCell className="text-[12px] font-semibold">
                        <span aria-hidden className="mr-1">{subj?.emoji}</span>
                        {subj?.name}
                      </TableCell>
                      <TableCell className={"text-[12px] " + (t.done ? "text-muted-foreground line-through" : "text-foreground")}>
                        <MathText>{chapterName + portionLabel}</MathText>
                      </TableCell>
                      <TableCell className="text-center">
                        <Checkbox
                          checked={t.done}
                          onCheckedChange={(v) => setTaskDone(syllabus.id, t.id, !!v)}
                          aria-label="Done"
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ))}
      </div>
    </>
  );
}

function TodayTasksCard({ syllabusId }: { syllabusId: string }) {
  const { items } = useRevisionSyllabus();
  const syllabus = items.find((s) => s.id === syllabusId);
  if (!syllabus?.routine) return null;
  const tasks = todayTasks(syllabus);

  if (tasks.length === 0) {
    return (
      <section className="rounded-2xl border border-border bg-card p-6 text-center">
        <CalendarIcon className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
        <p className="text-[14px] font-semibold text-foreground">আজকের জন্য কোনো task নেই 🎉</p>
        <p className="mt-1 text-[12px] text-muted-foreground">
          সম্পূর্ণ plan-এর জন্য নিচে স্ক্রল করো।
        </p>
        <FullPlanList syllabusId={syllabusId} />
      </section>
    );
  }

  const doneCount = tasks.filter((t) => t.done).length;

  return (
    <>
      <section className="rounded-2xl border-2 border-brand/30 bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[16px] font-bold text-foreground">
            📅 আজকের Task ({doneCount}/{tasks.length})
          </h2>
        </div>
        <ul className="space-y-2">
          {tasks.map((t) => (
            <TaskRow key={t.id} task={t} syllabusId={syllabusId} />
          ))}
        </ul>
      </section>
      <FullPlanList syllabusId={syllabusId} />
    </>
  );
}

function TaskRow({ task, syllabusId }: { task: RevisionTask; syllabusId: string }) {
  const subj = SCIENCE_SUBJECTS.find((s) => s.id === task.subjectId);
  const { items } = useRevisionSyllabus();
  const ch = items
    .find((s) => s.id === syllabusId)
    ?.chapters.find((c) => c.chapterId === task.chapterId);

  return (
    <li
      className={
        "flex items-center gap-3 rounded-xl border p-3 transition-colors " +
        (task.done
          ? "border-success/40 bg-success/10"
          : "border-border bg-background/50 hover:bg-accent/30")
      }
    >
      <button
        onClick={() => setTaskDone(syllabusId, task.id, !task.done)}
        aria-label={task.done ? "Undone" : "Done করো"}
        className="shrink-0"
      >
        {task.done ? (
          <CheckCircle2 className="h-5 w-5 text-success" />
        ) : (
          <Circle className="h-5 w-5 text-muted-foreground" />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <p className={"text-[14px] font-semibold " + (task.done ? "text-success line-through" : "text-foreground")}>
          <span aria-hidden className="mr-1">
            {subj?.emoji}
          </span>
          {subj?.name}
        </p>
        <p className="truncate text-[12px] text-muted-foreground">
          <MathText>{ch?.name.split("—")[1]?.trim() ?? "অধ্যায়"}</MathText>
          {task.portionTotal > 1 && (
            <span className="ml-1 rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-bold text-warning">
              Daily Lesson: {Math.round((100 * task.portionIndex) / task.portionTotal)}% (part {task.portionIndex}/{task.portionTotal})
            </span>
          )}
        </p>
      </div>

      <div className="shrink-0 text-right">
        <p className="text-[12px] font-bold text-foreground">
          {task.startTime}
          {task.endTime && <span className="text-muted-foreground"> – {task.endTime}</span>}
        </p>
        <p className="text-[10px] text-muted-foreground">{task.durationMin} মি</p>
      </div>
    </li>
  );
}

function FullPlanList({ syllabusId }: { syllabusId: string }) {
  const [expanded, setExpanded] = useState(false);
  const { items } = useRevisionSyllabus();
  const syllabus = items.find((s) => s.id === syllabusId);
  if (!syllabus?.routine) return null;

  // Group by date
  const byDate = useMemo(() => {
    const m = new Map<string, RevisionTask[]>();
    syllabus.routine!.dailyPlan.forEach((t) => {
      const arr = m.get(t.date) ?? [];
      arr.push(t);
      m.set(t.date, arr);
    });
    return Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [syllabus.routine]);

  return (
    <section className="mt-4 rounded-2xl border border-border bg-card p-4">
      <button
        onClick={() => setExpanded((s) => !s)}
        className="mb-2 flex w-full items-center justify-between text-[14px] font-bold text-foreground"
      >
        <span>সম্পূর্ণ Plan ({syllabus.routine.totalDays} দিন)</span>
        <span className="text-[12px] text-muted-foreground">
          {expanded ? "▲ গুটাও" : "▼ দেখো"}
        </span>
      </button>
      {expanded && (
        <div className="space-y-3">
          {byDate.map(([date, tasks]) => (
            <div key={date} className="rounded-lg border border-border/60 bg-background/40 p-2">
              <p className="mb-1 text-[12px] font-bold text-foreground">{formatDateBn(date)}</p>
              <ul className="space-y-1">
                {tasks.map((t) => (
                  <TaskRow key={t.id} task={t} syllabusId={syllabusId} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function formatDateBn(d: string) {
  try {
    const date = new Date(d + "T00:00:00");
    return new Intl.DateTimeFormat("bn-BD", {
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(date);
  } catch {
    return d;
  }
}

// ============= CUSTOM MODE (existing weekly routine) =============
function CustomMode() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const allQ = useAllRoutines();
  const applyTemplate = useApplyRoutineTemplate();
  const del = useDeleteRoutine();

  const [adding, setAdding] = useState(false);
  const [day, setDay] = useState(0);
  const [startTime, setStartTime] = useState("08:00");
  const [subjectName, setSubjectName] = useState("");
  const [topicName, setTopicName] = useState("");

  async function addOne() {
    if (!user) return;
    if (!subjectName.trim() || !topicName.trim()) {
      toast.error("বিষয় ও টপিক লিখুন");
      return;
    }
    const { error } = await supabase.from("routines").insert({
      user_id: user.id,
      day_of_week: day,
      start_time: startTime,
      subject_name: subjectName.trim(),
      topic_name: topicName.trim(),
    });
    if (error) {
      toast.error("যোগ করা যায়নি");
      return;
    }
    toast.success("রুটিন যোগ হয়েছে");
    setSubjectName("");
    setTopicName("");
    setAdding(false);
    qc.invalidateQueries({ queryKey: ["routines-all", user.id] });
    qc.invalidateQueries({ queryKey: ["routines", user.id] });
  }

  const rows: Routine[] = allQ.data ?? [];

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border-2 border-brand/30 bg-accent/40 p-4">
        <h2 className="mb-2 flex items-center gap-2 text-[15px] font-bold text-foreground">
          <Sparkles className="h-4 w-4 text-brand" /> Quick Template
        </h2>
        <p className="mb-3 text-[12px] text-muted-foreground">
          এক ক্লিকে একটি প্রস্তুত সাপ্তাহিক রুটিন যোগ করো।
        </p>
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={() => applyTemplate.mutate(ROUTINE_TEMPLATES.admission.items)}
            disabled={applyTemplate.isPending}
          >
            {applyTemplate.isPending ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}
            {ROUTINE_TEMPLATES.admission.label}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => applyTemplate.mutate(ROUTINE_TEMPLATES.hsc.items)}
            disabled={applyTemplate.isPending}
          >
            {ROUTINE_TEMPLATES.hsc.label}
          </Button>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-bold text-foreground">নতুন কাজ যোগ করো</h2>
          <Button size="sm" variant="ghost" onClick={() => setAdding((s) => !s)}>
            <Plus className="mr-1 h-4 w-4" /> {adding ? "বাতিল" : "নতুন"}
          </Button>
        </div>

        {adding && (
          <div className="space-y-3 animate-fade-in">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={day}
                onChange={(e) => setDay(Number(e.target.value))}
                className="rounded-md border border-input bg-background px-2 py-2 text-sm"
              >
                {DAYS_BN.map((d, i) => (
                  <option key={i} value={i}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="rounded-md border border-input bg-background px-2 py-2 text-sm"
              />
            </div>
            <input
              placeholder="বিষয়ের নাম"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-2 py-2 text-sm"
            />
            <input
              placeholder="টপিক"
              value={topicName}
              onChange={(e) => setTopicName(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-2 py-2 text-sm"
            />
            <Button size="sm" className="w-full" onClick={addOne}>
              যোগ করো
            </Button>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-2">
        <h2 className="px-2 pb-2 pt-1 text-[15px] font-bold text-foreground">পরিকল্পনা টেবিল</h2>
        {allQ.isLoading ? (
          <p className="p-4 text-sm text-muted-foreground">লোড হচ্ছে…</p>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center">
            <CalendarIcon className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">এখনো কোনো রুটিন নেই।</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>দিন</TableHead>
                <TableHead>সময়</TableHead>
                <TableHead>বিষয়</TableHead>
                <TableHead>টপিক</TableHead>
                <TableHead className="w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{DAYS_BN[r.day_of_week]}</TableCell>
                  <TableCell className="text-muted-foreground">{r.start_time}</TableCell>
                  <TableCell className="font-semibold">
                    <MathText>{r.subject_name}</MathText>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    <MathText>{r.topic_name}</MathText>
                  </TableCell>
                  <TableCell>
                    <button
                      onClick={() => del.mutate(r.id)}
                      className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      aria-label="মুছো"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
