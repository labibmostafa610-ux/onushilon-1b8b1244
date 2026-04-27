import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import {
  useAllRoutines,
  useApplyRoutineTemplate,
  useDeleteRoutine,
  ROUTINE_TEMPLATES,
  type Routine,
} from "@/hooks/useDashboardData";
import { useCustomSyllabus } from "@/hooks/useCustomSyllabus";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  Sparkles,
  Trash2,
  Loader2,
  Plus,
  GraduationCap,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/personal";
import { useAuth } from "@/lib/auth";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/routine")({
  head: () => ({
    meta: [
      { title: "আমার রুটিন — অনুশীলন" },
      { name: "description", content: "তোমার সাপ্তাহিক পড়ার রুটিন তৈরি ও পরিচালনা করো।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <RoutinePage />
    </RequireAuth>
  ),
});

const DAYS_BN = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];
type Level = "hsc" | "admission";

function RoutinePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const allQ = useAllRoutines();
  const applyTemplate = useApplyRoutineTemplate();
  const del = useDeleteRoutine();
  const { data: customSyllabus } = useCustomSyllabus();

  const [level, setLevel] = useState<Level>("admission");
  const [adding, setAdding] = useState(false);
  const [date, setDate] = useState<Date>(new Date());
  const [startTime, setStartTime] = useState("08:00");
  const [subjectName, setSubjectName] = useState("");
  const [topicName, setTopicName] = useState("");
  const [showTopicSuggestions, setShowTopicSuggestions] = useState(false);

  const subjectsForLevel = useMemo(
    () => customSyllabus.filter((s) => s.level === level),
    [customSyllabus, level],
  );

  const selectedSubject = useMemo(
    () => subjectsForLevel.find((s) => s.name === subjectName),
    [subjectsForLevel, subjectName],
  );

  const topicSuggestions = useMemo(
    () => selectedSubject?.topics ?? [],
    [selectedSubject],
  );

  async function applyTpl(kind: Level) {
    try {
      await applyTemplate.mutateAsync(ROUTINE_TEMPLATES[kind].items);
      toast.success(`${ROUTINE_TEMPLATES[kind].label} যোগ হয়েছে`);
    } catch (e) {
      toast.error("টেমপ্লেট যোগ করা যায়নি");
      console.error(e);
    }
  }

  async function addOne() {
    if (!user) return;
    if (!subjectName.trim() || !topicName.trim()) {
      toast.error("বিষয় ও টপিক লিখুন");
      return;
    }
    const { error } = await supabase.from("routines").insert({
      user_id: user.id,
      day_of_week: date.getDay(),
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

  // Build planner rows (sorted by day_of_week, start_time already)
  const rows: Routine[] = allQ.data ?? [];

  return (
    <PageShell title="আমার রুটিন">
      <Link
        to="/dashboard"
        className="mb-4 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> ড্যাশবোর্ডে ফিরে যাও
      </Link>

      {/* Level segment toggle (green active) */}
      <div
        role="tablist"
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

      {/* Templates */}
      <section className="mb-5 animate-fade-in rounded-2xl border-2 border-brand/30 bg-accent/40 p-4">
        <h2 className="mb-2 flex items-center gap-2 text-[16px] font-bold text-foreground">
          <Sparkles className="h-4 w-4 text-brand" /> টেমপ্লেট থেকে শুরু করো
        </h2>
        <p className="mb-3 text-[12px] text-muted-foreground">
          এক ক্লিকে {level === "admission" ? "Admission" : "HSC"} রুটিন যোগ করো।
        </p>
        <Button
          size="sm"
          onClick={() => applyTpl(level)}
          disabled={applyTemplate.isPending}
        >
          {applyTemplate.isPending ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}
          {ROUTINE_TEMPLATES[level].label} যোগ করো
        </Button>
      </section>

      {/* Smart Add Form */}
      <section className="mb-5 rounded-2xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[16px] font-bold text-foreground">নতুন কাজ যোগ করো</h2>
          <Button size="sm" variant="ghost" onClick={() => setAdding((s) => !s)}>
            <Plus className="mr-1 h-4 w-4" /> {adding ? "বাতিল" : "নতুন"}
          </Button>
        </div>

        {adding && (
          <div className="space-y-3 animate-fade-in">
            {/* Date + Time */}
            <div className="grid grid-cols-2 gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("justify-start text-left font-normal", !date && "text-muted-foreground")}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {date ? format(date, "PPP") : "তারিখ"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={(d) => d && setDate(d)}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
              <input
                type="time"
                className="rounded-md border border-input bg-background px-2 py-2 text-sm"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>

            {/* Subject from syllabus */}
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-muted-foreground">
                বিষয় (সিলেবাস থেকে)
              </label>
              {subjectsForLevel.length > 0 ? (
                <select
                  className="w-full rounded-md border border-input bg-background px-2 py-2 text-sm"
                  value={subjectName}
                  onChange={(e) => {
                    setSubjectName(e.target.value);
                    setTopicName("");
                  }}
                >
                  <option value="">— বিষয় বেছে নাও —</option>
                  {subjectsForLevel.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                  <option value="__custom">+ অন্য বিষয়…</option>
                </select>
              ) : (
                <div className="rounded-md border border-dashed border-border bg-muted/40 p-2 text-[12px] text-muted-foreground">
                  সিলেবাস ফাঁকা। প্রথমে{" "}
                  <Link to="/syllabus" className="font-bold text-success underline">
                    সিলেবাসে
                  </Link>{" "}
                  বিষয় যোগ করো।
                </div>
              )}
              {(subjectName === "__custom" || subjectsForLevel.length === 0) && (
                <input
                  className="mt-2 w-full rounded-md border border-input bg-background px-2 py-2 text-sm"
                  placeholder="বিষয়ের নাম লিখো"
                  value={subjectName === "__custom" ? "" : subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                />
              )}
            </div>

            {/* Topic with suggestions */}
            <div className="relative">
              <label className="mb-1 block text-[12px] font-semibold text-muted-foreground">
                টপিক
              </label>
              <input
                className="w-full rounded-md border border-input bg-background px-2 py-2 text-sm"
                placeholder="টপিক লিখো বা suggestion বেছে নাও"
                value={topicName}
                onChange={(e) => setTopicName(e.target.value)}
                onFocus={() => setShowTopicSuggestions(true)}
                onBlur={() => setTimeout(() => setShowTopicSuggestions(false), 150)}
              />

              {showTopicSuggestions && topicSuggestions.length > 0 && (
                <div className="mt-2 max-h-48 overflow-auto rounded-lg border border-border bg-popover p-1.5 shadow-lg">
                  <p className="px-2 py-1 text-[11px] font-semibold uppercase text-muted-foreground">
                    সিলেবাস থেকে suggestions
                  </p>
                  {topicSuggestions.map((t) => {
                    const notStarted = t.status === "not_started";
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setTopicName(t.name);
                          setShowTopicSuggestions(false);
                        }}
                        className={
                          "flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent " +
                          (notStarted ? "bg-destructive/5" : "")
                        }
                      >
                        <span className={notStarted ? "font-bold text-destructive" : "text-foreground"}>
                          {t.name}
                        </span>
                        {notStarted && (
                          <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-bold text-destructive">
                            শুরু হয়নি
                          </span>
                        )}
                        {t.status === "in_progress" && (
                          <span className="rounded-full bg-warning/20 px-2 py-0.5 text-[10px] font-bold text-warning-foreground">
                            চলছে
                          </span>
                        )}
                        {t.status === "done" && (
                          <span className="rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold text-success">
                            সম্পন্ন
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <Button size="sm" className="w-full" onClick={addOne}>
              যোগ করো
            </Button>
          </div>
        )}
      </section>

      {/* Planner Table */}
      <section className="rounded-2xl border border-border bg-card p-2">
        <h2 className="px-2 pb-2 pt-1 text-[16px] font-bold text-foreground">পরিকল্পনা টেবিল</h2>
        {allQ.isLoading ? (
          <p className="p-4 text-sm text-muted-foreground">লোড হচ্ছে…</p>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center">
            <CalendarIcon className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              এখনো কোনো রুটিন নেই। উপরে টেমপ্লেট বেছে নাও বা নতুন কাজ যোগ করো।
            </p>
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
                  <TableCell className="font-semibold">{r.subject_name}</TableCell>
                  <TableCell className="text-muted-foreground">{r.topic_name}</TableCell>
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
    </PageShell>
  );
}
