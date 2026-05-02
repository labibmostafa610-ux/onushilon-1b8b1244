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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronLeft, Plus, Trash2, ChevronRight, Calendar } from "lucide-react";
import { toast } from "sonner";
import { MathText } from "@/components/MathText";
import {
  addGroup,
  addRoutineBulk,
  deleteGroup,
  useRoutineGroups,
  useRoutines,
  formatTimeLabel,
  formatDateLabel,
  type RoutineEntry,
  type RoutineGroup,
} from "@/lib/onushilonStore";
import { SCIENCE_SUBJECTS } from "@/data/scienceCatalog";

export const Route = createFileRoute("/routine")({
  head: () => ({
    meta: [
      { title: "রুটিন — অনুশীলন" },
      { name: "description", content: "নিজের পড়ার রুটিন তৈরি করো।" },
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

function addDays(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function RoutinePage() {
  const groups = useRoutineGroups();
  const routines = useRoutines();
  const [createOpen, setCreateOpen] = useState(false);
  const [viewGroup, setViewGroup] = useState<RoutineGroup | null>(null);

  return (
    <PageShell title="রুটিন">
      <div className="mb-3">
        <Button asChild variant="ghost" size="sm">
          <Link to="/dashboard">
            <ChevronLeft className="size-4" /> ড্যাশবোর্ড
          </Link>
        </Button>
      </div>

      <div className="space-y-6">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-foreground">আমার পড়ার রুটিন</h1>
            <p className="text-sm text-muted-foreground mt-1">
              রুটিন তৈরি করো এবং পরিচালনা করো।
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" /> Create Routine
          </Button>
        </div>

        {/* Your Routines section */}
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
            <Calendar className="size-5" /> আপনার রুটিনসমূহ
          </h2>
          {groups.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-8 text-center text-muted-foreground">
              এখনো কোনো রুটিন নেই। উপরের <span className="font-medium text-foreground">Create Routine</span> বাটন চাপো।
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {groups.map((g) => {
                const count = routines.filter((r) => r.groupId === g.id).length;
                return (
                  <div
                    key={g.id}
                    className="rounded-xl border border-border bg-card p-4 cursor-pointer hover:bg-accent/30 transition-colors"
                    onClick={() => setViewGroup(g)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-foreground truncate">{g.name}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {g.type === "revision" ? "রিভিশন রুটিন" : "কাস্টমাইজড রুটিন"} • {formatDateLabel(g.createdAt)}
                        </p>
                        <p className="text-xs text-muted-foreground">{count} টি এন্ট্রি</p>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteGroup(g.id);
                          toast.success("রুটিন মুছে ফেলা হয়েছে");
                        }}
                        aria-label="delete"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <CreateRoutineDialog open={createOpen} onOpenChange={setCreateOpen} />

      {viewGroup && (
        <RoutineTableDialog
          group={viewGroup}
          routines={routines.filter((r) => r.groupId === viewGroup.id)}
          onClose={() => setViewGroup(null)}
        />
      )}
    </PageShell>
  );
}

// ---------- 7-day table view dialog ----------
function RoutineTableDialog({
  group,
  routines,
  onClose,
}: {
  group: RoutineGroup;
  routines: RoutineEntry[];
  onClose: () => void;
}) {
  // Find earliest date
  const allDates = routines.map((r) => r.dayISO).sort();
  const earliest = allDates[0] ?? todayISO();
  const latest = allDates[allDates.length - 1] ?? todayISO();

  // Week offset
  const [weekOffset, setWeekOffset] = useState(0);

  const { weekDates, times, cellMap, hasNext, hasPrev } = useMemo(() => {
    const startDate = addDays(earliest, weekOffset * 7);
    const weekDates: string[] = [];
    for (let i = 0; i < 7; i++) weekDates.push(addDays(startDate, i));

    const timeSet = new Set<string>();
    routines.forEach((r) => timeSet.add(r.time));
    const times = Array.from(timeSet).sort();

    const cellMap = new Map<string, RoutineEntry[]>();
    routines.forEach((r) => {
      const key = `${r.dayISO}|${r.time}`;
      const arr = cellMap.get(key) ?? [];
      arr.push(r);
      cellMap.set(key, arr);
    });

    const hasNext = addDays(startDate, 7) <= addDays(latest, 6);
    const hasPrev = weekOffset > 0;

    return { weekDates, times, cellMap, hasNext, hasPrev };
  }, [routines, weekOffset, earliest, latest]);

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="sm:max-w-4xl max-h-[85vh] overflow-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground">{group.name}</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            সম্পূর্ণ সময়সূচী — ৭ দিনের ভিউ
          </DialogDescription>
        </DialogHeader>

        {times.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">এই রুটিনে কোনো এন্ট্রি নেই।</p>
        ) : (
          <>
            <div className="overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[100px] text-foreground font-semibold">সময়</TableHead>
                    {weekDates.map((d) => (
                      <TableHead key={d} className="text-center min-w-[110px] text-foreground font-semibold">
                        {formatDateLabel(d)}
                        {d === todayISO() && (
                          <span className="block text-[10px] text-primary font-bold">আজ</span>
                        )}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {times.map((t) => (
                    <TableRow key={t}>
                      <TableCell className="font-semibold text-foreground whitespace-nowrap">
                        {formatTimeLabel(t)}
                      </TableCell>
                      {weekDates.map((d) => {
                        const cell = cellMap.get(`${d}|${t}`) ?? [];
                        return (
                          <TableCell key={d} className="text-center align-top">
                            {cell.length === 0 ? (
                              <span className="text-muted-foreground">—</span>
                            ) : (
                              <div className="space-y-1">
                                {cell.map((c) => (
                                  <div key={c.id} className="rounded-md border border-border px-2 py-1 text-xs bg-accent/20">
                                    <div className="font-medium text-foreground">
                                      <MathText>{c.subject}</MathText>
                                    </div>
                                    {c.topic && (
                                      <div className="text-muted-foreground text-[11px] truncate">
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
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!hasPrev}
                onClick={() => setWeekOffset((o) => o - 1)}
              >
                <ChevronLeft className="size-4" /> পূর্ববর্তী সপ্তাহ
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!hasNext}
                onClick={() => setWeekOffset((o) => o + 1)}
              >
                পরবর্তী সপ্তাহ দেখুন <ChevronRight className="size-4" />
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ---------- Create Routine dialog with two modes ----------
function CreateRoutineDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [mode, setMode] = useState<"pick" | "revision" | "custom">("pick");

  function close() {
    setMode("pick");
    onOpenChange(false);
  }

  if (!open) return null;

  return (
    <Dialog open onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-foreground">নতুন রুটিন তৈরি করো</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {mode === "pick"
              ? "কোন ধরণের রুটিন তৈরি করতে চাও?"
              : mode === "revision"
                ? "রিভিশন রুটিন — পরীক্ষার তথ্য দাও।"
                : "কাস্টমাইজড রুটিন — বিষয় ও অধ্যায় নির্বাচন করো।"}
          </DialogDescription>
        </DialogHeader>

        {mode === "pick" && (
          <div className="space-y-3 py-2">
            <Button
              variant="outline"
              className="w-full justify-start h-auto py-3"
              onClick={() => setMode("revision")}
            >
              <div className="text-left">
                <p className="font-semibold">রিভিশন রুটিন</p>
                <p className="text-xs text-muted-foreground">পরীক্ষার সিলেবাস অনুযায়ী স্বয়ংক্রিয় রুটিন</p>
              </div>
            </Button>
            <Button
              variant="outline"
              className="w-full justify-start h-auto py-3"
              onClick={() => setMode("custom")}
            >
              <div className="text-left">
                <p className="font-semibold">কাস্টমাইজড রুটিন</p>
                <p className="text-xs text-muted-foreground">নিজের পছন্দ মতো বিষয় ও সময় দাও</p>
              </div>
            </Button>
          </div>
        )}

        {mode === "revision" && <RevisionForm onDone={close} />}
        {mode === "custom" && <CustomForm onDone={close} />}

        <DialogFooter>
          <Button variant="outline" onClick={close}>
            বাতিল
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Revision form ----------
function RevisionForm({ onDone }: { onDone: () => void }) {
  const [examName, setExamName] = useState("");
  const [daysRemaining, setDaysRemaining] = useState(14);
  const [studyHours, setStudyHours] = useState(4);
  const [startTime, setStartTime] = useState("18:00");

  // Select which subjects to include
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);

  function toggleSubject(id: string) {
    setSelectedSubjects((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id],
    );
  }

  function submit() {
    if (!examName.trim()) {
      toast.error("পরীক্ষার নাম দাও");
      return;
    }
    if (selectedSubjects.length === 0) {
      toast.error("অন্তত একটি বিষয় নির্বাচন করো");
      return;
    }

    // Gather all chapters from selected subjects
    const chapters: { subject: string; topic: string }[] = [];
    for (const sId of selectedSubjects) {
      const subj = SCIENCE_SUBJECTS.find((s) => s.id === sId);
      if (!subj) continue;
      for (const paper of subj.papers) {
        for (const ch of paper.chapters) {
          chapters.push({ subject: subj.name, topic: `${paper.name} — ${ch.name}` });
        }
      }
    }

    if (chapters.length === 0) return;

    // Create group
    const group = addGroup({
      name: examName.trim(),
      type: "revision",
      createdAt: todayISO(),
    });

    // Distribute chapters across days x time slots
    const slotsPerDay = Math.max(1, Math.floor(studyHours / 1.5));
    const entries: { groupId: string; subject: string; topic: string; dayISO: string; time: string }[] = [];

    let chIdx = 0;
    for (let day = 0; day < daysRemaining && chIdx < chapters.length; day++) {
      for (let slot = 0; slot < slotsPerDay && chIdx < chapters.length; slot++) {
        const [h, m] = startTime.split(":").map(Number);
        const slotH = h + Math.floor(slot * 1.5);
        const slotM = m + (slot % 2 === 1 ? 30 : 0);
        const time = `${String(slotH % 24).padStart(2, "0")}:${String(slotM % 60).padStart(2, "0")}`;
        entries.push({
          groupId: group.id,
          subject: chapters[chIdx].subject,
          topic: chapters[chIdx].topic,
          dayISO: addDays(todayISO(), day),
          time,
        });
        chIdx++;
      }
    }

    addRoutineBulk(entries);
    toast.success(`"${examName}" রুটিন তৈরি হয়েছে — ${entries.length} টি এন্ট্রি`);
    onDone();
  }

  return (
    <div className="space-y-3">
      <div>
        <Label>পরীক্ষার নাম (Syllabus Segment)</Label>
        <Input value={examName} onChange={(e) => setExamName(e.target.value)} placeholder="যেমনঃ HSC Test Exam" />
      </div>
      <div>
        <Label>বিষয় নির্বাচন করো</Label>
        <div className="flex flex-wrap gap-2 mt-1">
          {SCIENCE_SUBJECTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => toggleSubject(s.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                selectedSubjects.includes(s.id)
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border hover:bg-accent"
              }`}
            >
              {s.emoji} {s.name}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>পরীক্ষার আগে দিন বাকি</Label>
          <Input type="number" min={1} max={365} value={daysRemaining} onChange={(e) => setDaysRemaining(Number(e.target.value) || 1)} />
        </div>
        <div>
          <Label>দৈনিক পড়ার ঘণ্টা</Label>
          <Input type="number" min={1} max={16} value={studyHours} onChange={(e) => setStudyHours(Number(e.target.value) || 1)} />
        </div>
      </div>
      <div>
        <Label>শুরুর সময়</Label>
        <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
      </div>
      <Button className="w-full" onClick={submit}>
        সংরক্ষণ করুন
      </Button>
    </div>
  );
}

// ---------- Custom form with subject dropdown + chapter auto-populate ----------
function CustomForm({ onDone }: { onDone: () => void }) {
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);
  const [dayISO, setDayISO] = useState(todayISO());
  const [time, setTime] = useState("19:00");

  const subject = SCIENCE_SUBJECTS.find((s) => s.id === selectedSubjectId);
  const allChapters = useMemo(() => {
    if (!subject) return [];
    return subject.papers.flatMap((p) =>
      p.chapters.map((c) => ({ id: c.id, label: `${p.name} — ${c.name}` })),
    );
  }, [subject]);

  function toggleChapter(id: string) {
    setSelectedChapters((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id],
    );
  }

  function submit() {
    if (!subject) {
      toast.error("বিষয় নির্বাচন করো");
      return;
    }
    if (selectedChapters.length === 0) {
      toast.error("অন্তত একটি অধ্যায় নির্বাচন করো");
      return;
    }

    const group = addGroup({
      name: "দৈনিক রুটিন",
      type: "custom",
      createdAt: todayISO(),
    });

    const entries = selectedChapters.map((chId, idx) => {
      const ch = allChapters.find((c) => c.id === chId);
      const [h, m] = time.split(":").map(Number);
      const slotH = h + idx;
      return {
        groupId: group.id,
        subject: subject.name,
        topic: ch?.label ?? "",
        dayISO,
        time: `${String(slotH % 24).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
      };
    });

    addRoutineBulk(entries);
    toast.success(`দৈনিক রুটিন তৈরি হয়েছে — ${entries.length} টি এন্ট্রি`);
    onDone();
  }

  return (
    <div className="space-y-3">
      <div>
        <Label>বিষয় (Subject Name)</Label>
        <Select value={selectedSubjectId} onValueChange={(v) => { setSelectedSubjectId(v); setSelectedChapters([]); }}>
          <SelectTrigger><SelectValue placeholder="বিষয় নির্বাচন করো" /></SelectTrigger>
          <SelectContent>
            {SCIENCE_SUBJECTS.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.emoji} {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {allChapters.length > 0 && (
        <div>
          <Label>অধ্যায় ও ইউনিট (Chapter & Unit)</Label>
          <div className="max-h-48 overflow-y-auto rounded-md border border-border p-2 mt-1 space-y-1">
            {allChapters.map((ch) => (
              <label key={ch.id} className="flex items-center gap-2 cursor-pointer rounded px-2 py-1 hover:bg-accent/30 text-sm">
                <input
                  type="checkbox"
                  checked={selectedChapters.includes(ch.id)}
                  onChange={() => toggleChapter(ch.id)}
                  className="accent-primary"
                />
                <MathText>{ch.label}</MathText>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>তারিখ</Label>
          <Input type="date" value={dayISO} onChange={(e) => setDayISO(e.target.value)} />
        </div>
        <div>
          <Label>শুরুর সময়</Label>
          <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>

      <Button className="w-full" onClick={submit}>
        সংরক্ষণ করুন
      </Button>
    </div>
  );
}
