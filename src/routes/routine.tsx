import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { useRevisionSyllabus } from "@/hooks/useRevisionSyllabus";
import {
  generateRoutine,
  setTaskDone,
  todayTasks,
  progressPct,
  type RevisionTask,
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
  Sun,
  Moon,
  Trash2,
  Plus,
  Loader2,
  Wand2,
  CheckCircle2,
  Circle,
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
function RevisionMode() {
  const { items } = useRevisionSyllabus();
  const [selectedId, setSelectedId] = useState<string>("");
  const [dayHours, setDayHours] = useState(3);
  const [nightHours, setNightHours] = useState(2);

  const selected = useMemo(() => items.find((s) => s.id === selectedId), [items, selectedId]);

  function handleGenerate() {
    if (!selected) {
      toast.error("একটি syllabus বেছে নাও");
      return;
    }
    if (dayHours + nightHours <= 0) {
      toast.error("কমপক্ষে কিছু study hours দিতে হবে");
      return;
    }
    generateRoutine(selected.id, { dayHours, nightHours });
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
          onChange={(e) => setSelectedId(e.target.value)}
          className="mb-3 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="">— বেছে নাও —</option>
          {items.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.chapters.length} অধ্যায়)
            </option>
          ))}
        </select>

        <div className="mb-3 grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 flex items-center gap-1 text-[12px] font-semibold text-muted-foreground">
              <Sun className="h-3.5 w-3.5" /> Daytime (ঘন্টা)
            </span>
            <input
              type="number"
              min={0}
              max={12}
              step={0.5}
              value={dayHours}
              onChange={(e) => setDayHours(Number(e.target.value))}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1 flex items-center gap-1 text-[12px] font-semibold text-muted-foreground">
              <Moon className="h-3.5 w-3.5" /> Nighttime (ঘন্টা)
            </span>
            <input
              type="number"
              min={0}
              max={12}
              step={0.5}
              value={nightHours}
              onChange={(e) => setNightHours(Number(e.target.value))}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </label>
        </div>

        <Button
          onClick={handleGenerate}
          className="w-full bg-success text-success-foreground hover:bg-success/90"
          disabled={!selectedId}
        >
          <Wand2 className="mr-1 h-4 w-4" /> Plan Generate করো
        </Button>
        <p className="mt-2 text-[11px] text-muted-foreground">
          💡 Science বিষয়ে স্বয়ংক্রিয়ভাবে ১.৫× বেশি সময় বরাদ্দ হবে।
        </p>
      </section>

      {/* Selected syllabus progress */}
      {selected && (
        <section className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[15px] font-bold text-foreground">
              <MathText>{selected.name}</MathText>
            </h3>
            <span className="text-[12px] font-bold text-success">{progressPct(selected)}%</span>
          </div>
          <Progress value={progressPct(selected)} className="h-2" />
        </section>
      )}

      {/* Today's tasks */}
      {selected?.routine && <TodayTasksCard syllabusId={selected.id} />}
    </div>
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
        </p>
      </div>

      <div className="shrink-0 text-right">
        <p className="text-[12px] font-bold text-foreground">{task.startTime}</p>
        <p className="text-[10px] text-muted-foreground">
          {task.slot === "day" ? "দিন" : "রাত"} · {task.durationMin} মি
        </p>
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
