import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChevronLeft, Plus, Trash2, CalendarDays, Clock } from "lucide-react";
import { toast } from "sonner";
import { MathText } from "@/components/MathText";
import {
  addRoutine,
  deleteRoutine,
  useRoutines,
  formatTimeLabel,
  formatDateLabel,
  type RoutineEntry,
} from "@/lib/onushilonStore";

export const Route = createFileRoute("/routine")({
  head: () => ({
    meta: [
      { title: "রুটিন — অনুশীলন" },
      { name: "description", content: "নিজের পড়ার রুটিন তৈরি করো এবং আজকের সময়সূচী দেখো।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <RoutinePage />
    </RequireAuth>
  ),
});

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function RoutinePage() {
  const routines = useRoutines();
  const [open, setOpen] = useState(false);

  return (
    <PageShell title="রুটিন">
      <div className="mb-3">
        <Button asChild variant="ghost" size="sm">
          <Link to="/dashboard">
            <ChevronLeft className="size-4" /> ড্যাশবোর্ড
          </Link>
        </Button>
      </div>

      <div className="onushilon-dark space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-3xl font-bold gold-text">আমার পড়ার রুটিন</h1>
            <p className="text-sm opacity-80 mt-1">
              নিজের সময়সূচী তৈরি করো — বিষয়, টপিক এবং সময় নির্বাচন করো।
            </p>
          </div>
          <Button className="gold-btn" onClick={() => setOpen(true)}>
            <Plus className="size-4" /> Create Routine
          </Button>
        </div>

        {/* Today's Schedule grid */}
        <TodayScheduleGrid routines={routines} />

        {/* All routines list */}
        <AllRoutinesList routines={routines} />
      </div>

      <CreateRoutineDialog open={open} onOpenChange={setOpen} />
    </PageShell>
  );
}

// ---------- Today's Schedule Grid ----------
function TodayScheduleGrid({ routines }: { routines: RoutineEntry[] }) {
  // Rows = unique dates (sorted asc, today first if present).
  // Columns = unique time slots derived from all routines (sorted by HH:MM).
  const { dates, times, cellMap } = useMemo(() => {
    const dateSet = new Set<string>();
    const timeSet = new Set<string>();
    routines.forEach((r) => {
      dateSet.add(r.dayISO);
      timeSet.add(r.time);
    });
    // Always include today as a row so the grid is meaningful
    dateSet.add(todayISO());
    const dates = Array.from(dateSet).sort();
    const times = Array.from(timeSet).sort();
    const cellMap = new Map<string, RoutineEntry[]>();
    routines.forEach((r) => {
      const key = `${r.dayISO}|${r.time}`;
      const arr = cellMap.get(key) ?? [];
      arr.push(r);
      cellMap.set(key, arr);
    });
    return { dates, times, cellMap };
  }, [routines]);

  return (
    <section>
      <div className="flex items-center gap-2 mb-3">
        <CalendarDays className="size-5 gold-text" />
        <h2 className="text-xl font-semibold gold-text">আজকের সময়সূচী</h2>
      </div>

      {times.length === 0 ? (
        <div className="glass-card p-6 text-center opacity-80">
          এখনো কোনো রুটিন নেই। উপরের <span className="gold-text font-medium">Create Routine</span> বাটন চাপো।
        </div>
      ) : (
        <div className="neon-table">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[140px]">তারিখ</TableHead>
                {times.map((t) => (
                  <TableHead key={t} className="text-center min-w-[140px]">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="size-3.5" />
                      {formatTimeLabel(t)}
                    </span>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {dates.map((d) => {
                const isToday = d === todayISO();
                return (
                  <TableRow key={d}>
                    <TableCell className="font-semibold">
                      <div className="flex flex-col">
                        <span>{formatDateLabel(d)}</span>
                        {isToday && (
                          <span className="text-[10px] uppercase tracking-wider gold-text">
                            আজ
                          </span>
                        )}
                      </div>
                    </TableCell>
                    {times.map((t) => {
                      const cell = cellMap.get(`${d}|${t}`) ?? [];
                      return (
                        <TableCell key={t} className="text-center align-top">
                          {cell.length === 0 ? (
                            <span className="opacity-40">—</span>
                          ) : (
                            <div className="space-y-1">
                              {cell.map((c) => (
                                <div
                                  key={c.id}
                                  className="rounded-md px-2 py-1 text-xs glass-card"
                                  title={c.topic}
                                >
                                  <div className="font-medium">
                                    <MathText>{c.subject}</MathText>
                                  </div>
                                  {c.topic && (
                                    <div className="opacity-80 text-[11px] truncate">
                                      <MathText>{c.topic}</MathText>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

// ---------- All routines list ----------
function AllRoutinesList({ routines }: { routines: RoutineEntry[] }) {
  if (routines.length === 0) return null;
  const sorted = [...routines].sort(
    (a, b) => a.dayISO.localeCompare(b.dayISO) || a.time.localeCompare(b.time),
  );
  return (
    <section>
      <h2 className="text-xl font-semibold gold-text mb-3">সব রুটিন</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {sorted.map((r) => (
          <div key={r.id} className="glass-card p-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs opacity-70">
                {formatDateLabel(r.dayISO)} • {formatTimeLabel(r.time)}
              </div>
              <div className="font-semibold gold-text truncate">
                <MathText>{r.subject}</MathText>
              </div>
              {r.topic && (
                <div className="text-sm opacity-90 truncate">
                  <MathText>{r.topic}</MathText>
                </div>
              )}
            </div>
            <Button
              size="icon"
              variant="ghost"
              className="ghost-btn"
              onClick={() => {
                deleteRoutine(r.id);
                toast.success("রুটিন মুছে ফেলা হয়েছে");
              }}
              aria-label="delete"
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------- Create dialog ----------
function CreateRoutineDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [dayISO, setDayISO] = useState(todayISO());
  const [time, setTime] = useState("19:00");

  function reset() {
    setSubject("");
    setTopic("");
    setDayISO(todayISO());
    setTime("19:00");
  }

  function submit() {
    if (!subject.trim()) {
      toast.error("বিষয়ের নাম দাও");
      return;
    }
    if (!time) {
      toast.error("সময় নির্বাচন করো");
      return;
    }
    addRoutine({
      subject: subject.trim(),
      topic: topic.trim(),
      dayISO,
      time,
    });
    toast.success("রুটিন যোগ হয়েছে");
    reset();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-dialog sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="gold-text">নতুন রুটিন তৈরি করো</DialogTitle>
          <DialogDescription className="opacity-80">
            বিষয়, টপিক ও সময় লিখে যোগ করো।
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="r-subject">বিষয় (Subject)</Label>
            <Input
              id="r-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="যেমনঃ Physics 1st Paper"
              autoFocus
            />
          </div>
          <div>
            <Label htmlFor="r-topic">টপিক (Topic)</Label>
            <Input
              id="r-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="যেমনঃ ভেক্টর — অধ্যায় ২"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="r-date">তারিখ</Label>
              <Input
                id="r-date"
                type="date"
                value={dayISO}
                onChange={(e) => setDayISO(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="r-time">সময়</Label>
              <Input
                id="r-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" className="ghost-btn" onClick={() => onOpenChange(false)}>
            বাতিল
          </Button>
          <Button className="gold-btn" onClick={submit}>
            <Plus className="size-4" /> যোগ করো
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
