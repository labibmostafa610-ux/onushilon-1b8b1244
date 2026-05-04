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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronLeft, Plus, Trash2, ChevronRight, Calendar, Sparkles, BookOpen, Clock } from "lucide-react";
import { toast } from "sonner";
import { MathText } from "@/components/MathText";
import {
  addGroup,
  addRoutineBulk,
  deleteGroup,
  useRoutineGroups,
  useRoutines,
  useSavedSyllabi,
  formatTimeLabel,
  formatDateLabel,
  type RoutineEntry,
  type RoutineGroup,
  type SavedSyllabus,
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

/* ───── Paper options for Custom form ───── */
function buildPaperOptions() {
  const opts: { value: string; label: string; subjectId: string; paperId: string }[] = [];
  for (const s of SCIENCE_SUBJECTS) {
    if (s.papers.length === 1) {
      opts.push({ value: `${s.id}|${s.papers[0].id}`, label: `${s.emoji} ${s.name}`, subjectId: s.id, paperId: s.papers[0].id });
    } else {
      for (const p of s.papers) {
        opts.push({ value: `${s.id}|${p.id}`, label: `${s.emoji} ${s.name} ${p.name}`, subjectId: s.id, paperId: p.id });
      }
    }
  }
  return opts;
}
const PAPER_OPTIONS = buildPaperOptions();

const CARD_GRADIENTS = [
  "linear-gradient(135deg, #38bdf8, #818cf8)",
  "linear-gradient(135deg, #34d399, #2dd4bf)",
  "linear-gradient(135deg, #fb923c, #f472b6)",
  "linear-gradient(135deg, #a78bfa, #f472b6)",
  "linear-gradient(135deg, #fbbf24, #f97316)",
];

/* ───── Slot type ───── */
type TimeSlot = { start: string; end: string }; // "HH:MM"

function formatSlotLabel(slot: TimeSlot) {
  return `${formatTimeLabel(slot.start)} - ${formatTimeLabel(slot.end)}`;
}

function slotKey(slot: TimeSlot) {
  return `${slot.start}-${slot.end}`;
}

function slotDurationMin(slot: TimeSlot): number {
  const [sh, sm] = slot.start.split(":").map(Number);
  const [eh, em] = slot.end.split(":").map(Number);
  return (eh * 60 + em) - (sh * 60 + sm);
}

function addMinutesToTime(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

const LARGE_REVISION_CHAPTER_IDS = new Set([
  "phy_p1_c3", "phy_p1_c4", "phy_p1_c5", "phy_p2_c2", "phy_p2_c3", "phy_p2_c6", "phy_p2_c9",
  "chem_p1_c3", "chem_p2_c2", "chem_p2_c3",
  "hmath_p1_c4", "hmath_p1_c9", "hmath_p1_c10", "hmath_p2_c6", "hmath_p2_c8", "hmath_p2_c9",
  "bio_p1_c1", "bio_p1_c9", "bio_p2_c3", "bio_p2_c4", "bio_p2_c8",
  "ict_c4", "ict_c5",
  "bn_p2_c1", "bn_p2_c2", "en_p1_c1", "en_p1_c3", "en_p2_c1", "en_p2_c3",
]);

function chapterPartCount(chapterId: string, topic: string): number {
  const bigTopicHints = [
    "নিউটনিয়ান", "চল তড়িৎ", "জ্যামিতিক", "পরমাণুর মডেল", "জৈব রসায়ন", "পরিমাণগত",
    "অন্তরীকরণ", "যোগজীকরণ", "স্থিতিবিদ্যা", "সমতলে বস্তুকণার গতি", "মানব শারীরতত্ত্ব",
    "প্রোগ্রামিং", "HTML", "Grammar", "Composition", "Seen Comprehension",
  ];
  return LARGE_REVISION_CHAPTER_IDS.has(chapterId) || bigTopicHints.some((hint) => topic.includes(hint)) ? 3 : 2;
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
            <p className="text-sm text-muted-foreground mt-1">রুটিন তৈরি করো এবং পরিচালনা করো।</p>
          </div>
          <Button
            onClick={() => setCreateOpen(true)}
            className="bg-gradient-to-r from-sky-500 to-indigo-500 text-white border-0 shadow-md hover:shadow-lg transition-shadow"
          >
            <Plus className="size-4" /> রুটিন তৈরি করো
          </Button>
        </div>

        <section>
          <h2 className="text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-blue-500 text-white">
              <Calendar className="size-4" />
            </span>
            আপনার রুটিনসমূহ
          </h2>
          {groups.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-sky-200 bg-sky-50/50 p-8 text-center text-muted-foreground">
              এখনো কোনো রুটিন নেই। উপরের <span className="font-semibold text-sky-600">রুটিন তৈরি করো</span> বাটন চাপো।
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {groups.map((g, idx) => {
                const count = routines.filter((r) => r.groupId === g.id).length;
                const gradient = CARD_GRADIENTS[idx % CARD_GRADIENTS.length];
                return (
                  <div
                    key={g.id}
                    className="rounded-2xl p-4 cursor-pointer hover:scale-[1.02] transition-all shadow-md text-white relative overflow-hidden"
                    style={{ background: gradient }}
                    onClick={() => setViewGroup(g)}
                  >
                    <div className="absolute inset-0 bg-white/10 backdrop-blur-[1px]" />
                    <div className="relative z-10 flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-white truncate text-base">{g.name}</p>
                        <p className="text-xs text-white/80 mt-1">
                          {g.type === "revision" ? "📚 রিভিশন রুটিন" : "✏️ কাস্টমাইজড রুটিন"} • {formatDateLabel(g.createdAt)}
                        </p>
                        <p className="text-xs text-white/70 mt-0.5">{count} টি এন্ট্রি</p>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-white/80 hover:text-white hover:bg-white/20"
                        onClick={(e) => { e.stopPropagation(); deleteGroup(g.id); toast.success("রুটিন মুছে ফেলা হয়েছে"); }}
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

/* ═══════════ 7-Day Table ═══════════ */
const ROW_COLORS = ["bg-sky-50/60", "bg-white"];

function RoutineTableDialog({
  group,
  routines,
  onClose,
}: {
  group: RoutineGroup;
  routines: RoutineEntry[];
  onClose: () => void;
}) {
  const allDates = routines.map((r) => r.dayISO).sort();
  const earliest = allDates[0] ?? todayISO();
  const latest = allDates[allDates.length - 1] ?? todayISO();
  const [weekOffset, setWeekOffset] = useState(0);

  const { weekDates, timeSlots, cellMap, hasNext, hasPrev } = useMemo(() => {
    const startDate = addDays(earliest, weekOffset * 7);
    const weekDates: string[] = [];
    for (let i = 0; i < 7; i++) weekDates.push(addDays(startDate, i));

    // The "time" field stores "HH:MM-HH:MM" for slot-based or "HH:MM" for legacy
    const slotSet = new Set<string>();
    routines.forEach((r) => slotSet.add(r.time));
    const timeSlots = Array.from(slotSet).sort();

    const cellMap = new Map<string, RoutineEntry[]>();
    routines.forEach((r) => {
      const key = `${r.dayISO}|${r.time}`;
      const arr = cellMap.get(key) ?? [];
      arr.push(r);
      cellMap.set(key, arr);
    });

    const hasNext = addDays(startDate, 7) <= addDays(latest, 6);
    const hasPrev = weekOffset > 0;
    return { weekDates, timeSlots, cellMap, hasNext, hasPrev };
  }, [routines, weekOffset, earliest, latest]);

  function formatSlotHeader(slot: string) {
    // slot is "HH:MM-HH:MM" or legacy "HH:MM"
    if (slot.includes("-")) {
      const [s, e] = slot.split("-");
      return `${formatTimeLabel(s)} - ${formatTimeLabel(e)}`;
    }
    return formatTimeLabel(slot);
  }

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="sm:max-w-5xl max-h-[90vh] overflow-auto p-4">
        <DialogHeader>
          <DialogTitle className="text-foreground flex items-center gap-2">
            <Sparkles className="size-5 text-sky-500" /> {group.name}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">৭ দিনের সময়সূচী</DialogDescription>
        </DialogHeader>

        {timeSlots.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">এই রুটিনে কোনো এন্ট্রি নেই।</p>
        ) : (
          <>
            <div className="overflow-auto rounded-xl border border-sky-200">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr>
                    <th className="border border-sky-200 bg-gradient-to-r from-sky-100 to-indigo-100 px-2 py-2 text-left font-bold text-sky-800 min-w-[90px] rounded-tl-xl">
                      📅 তারিখ
                    </th>
                    {timeSlots.map((t) => (
                      <th key={t} className="border border-sky-200 bg-gradient-to-r from-sky-100 to-indigo-100 px-2 py-2 text-center font-bold text-sky-800 min-w-[100px]">
                        🕐 {formatSlotHeader(t)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {weekDates.map((d, rowIdx) => {
                    const isToday = d === todayISO();
                    return (
                      <tr key={d} className={isToday ? "bg-amber-50" : ROW_COLORS[rowIdx % 2]}>
                        <td className="border border-sky-200 px-2 py-1.5 font-semibold text-foreground whitespace-nowrap">
                          {formatDateLabel(d)}
                          {isToday && <span className="ml-1 text-[10px] text-amber-600 font-bold">(আজ)</span>}
                        </td>
                        {timeSlots.map((t) => {
                          const cell = cellMap.get(`${d}|${t}`) ?? [];
                          return (
                            <td key={t} className="border border-sky-200 px-1 py-1 align-top">
                              {cell.length === 0 ? (
                                <span className="text-muted-foreground">—</span>
                              ) : (
                                <div className="flex flex-wrap gap-0.5">
                                  {cell.map((c) => (
                                    <span key={c.id} className="inline-block rounded-lg bg-gradient-to-r from-sky-100 to-blue-100 border border-sky-200 px-1.5 py-0.5 text-[11px] leading-tight text-sky-900">
                                      <MathText>{c.topic || c.subject}</MathText>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button variant="outline" size="sm" disabled={!hasPrev} onClick={() => setWeekOffset((o) => o - 1)} className="border-sky-300 text-sky-700 hover:bg-sky-50">
                <ChevronLeft className="size-4" /> পূর্ববর্তী সপ্তাহ
              </Button>
              <Button variant="outline" size="sm" disabled={!hasNext} onClick={() => setWeekOffset((o) => o + 1)} className="border-sky-300 text-sky-700 hover:bg-sky-50">
                পরবর্তী সপ্তাহ দেখুন <ChevronRight className="size-4" />
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ═══════════ Create Routine Dialog ═══════════ */
function CreateRoutineDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [mode, setMode] = useState<"pick" | "revision" | "custom">("pick");
  function close() { setMode("pick"); onOpenChange(false); }
  if (!open) return null;

  return (
    <Dialog open onOpenChange={close}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground flex items-center gap-2">
            <Sparkles className="size-5 text-indigo-500" /> নতুন রুটিন তৈরি করো
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {mode === "pick" ? "কোন ধরণের রুটিন তৈরি করতে চাও?" : mode === "revision" ? "সিলেবাস থেকে রিভিশন রুটিন তৈরি করো।" : "কাস্টমাইজড রুটিন — বিষয় ও অধ্যায় নির্বাচন করো।"}
          </DialogDescription>
        </DialogHeader>

        {mode === "pick" && (
          <div className="space-y-3 py-2">
            <button
              className="w-full rounded-xl border-2 border-sky-200 bg-gradient-to-r from-sky-50 to-blue-50 p-4 text-left hover:border-sky-400 hover:shadow-md transition-all"
              onClick={() => setMode("revision")}
            >
              <p className="font-bold text-sky-800 text-base">📚 রিভিশন রুটিন</p>
              <p className="text-xs text-sky-600 mt-0.5">সিলেবাস ট্র্যাকার থেকে পরীক্ষার রুটিন তৈরি</p>
            </button>
            <button
              className="w-full rounded-xl border-2 border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 p-4 text-left hover:border-emerald-400 hover:shadow-md transition-all"
              onClick={() => setMode("custom")}
            >
              <p className="font-bold text-emerald-800 text-base">✏️ কাস্টমাইজড রুটিন</p>
              <p className="text-xs text-emerald-600 mt-0.5">নিজের পছন্দ মতো বিষয় ও সময় দাও</p>
            </button>
          </div>
        )}

        {mode === "revision" && <RevisionForm onDone={close} />}
        {mode === "custom" && <CustomForm onDone={close} />}

        <DialogFooter>
          <Button variant="outline" onClick={close} className="border-gray-300">বাতিল</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ═══════════ Daily Study Slots Editor ═══════════ */
function DailySlotEditor({ slots, onChange }: { slots: TimeSlot[]; onChange: (s: TimeSlot[]) => void }) {
  function addSlot() {
    // Default next slot: if last slot exists, start 30min after its end
    const last = slots[slots.length - 1];
    let start = "19:00";
    let end = "20:30";
    if (last) {
      const [h, m] = last.end.split(":").map(Number);
      const startMin = h * 60 + m + 30;
      const endMin = startMin + 90;
      start = `${String(Math.floor(startMin / 60) % 24).padStart(2, "0")}:${String(startMin % 60).padStart(2, "0")}`;
      end = `${String(Math.floor(endMin / 60) % 24).padStart(2, "0")}:${String(endMin % 60).padStart(2, "0")}`;
    }
    onChange([...slots, { start, end }]);
  }

  function removeSlot(idx: number) {
    onChange(slots.filter((_, i) => i !== idx));
  }

  function updateSlot(idx: number, field: "start" | "end", val: string) {
    const next = slots.map((s, i) => i === idx ? { ...s, [field]: val } : s);
    onChange(next);
  }

  return (
    <div className="space-y-2">
      <Label className="text-foreground font-semibold flex items-center gap-1.5">
        <Clock className="size-4 text-sky-500" /> দৈনিক পড়ার স্লট (Daily Study Slots)
      </Label>
      {slots.map((slot, idx) => (
        <div key={idx} className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50/40 px-2 py-1.5">
          <span className="text-xs text-sky-700 font-medium shrink-0">স্লট {idx + 1}</span>
          <Input type="time" value={slot.start} onChange={(e) => updateSlot(idx, "start", e.target.value)} className="h-8 text-xs border-sky-200 w-[100px]" />
          <span className="text-xs text-muted-foreground">—</span>
          <Input type="time" value={slot.end} onChange={(e) => updateSlot(idx, "end", e.target.value)} className="h-8 text-xs border-sky-200 w-[100px]" />
          <Button size="icon" variant="ghost" className="size-7 text-red-400 hover:text-red-600 hover:bg-red-50" onClick={() => removeSlot(idx)}>
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      ))}
      <Button variant="outline" size="sm" onClick={addSlot} className="border-sky-300 text-sky-700 hover:bg-sky-50 w-full">
        <Plus className="size-3.5" /> স্লট যোগ করো
      </Button>
    </div>
  );
}

/* ═══════════ Revision Form — linked to SavedSyllabus ═══════════ */
function RevisionForm({ onDone }: { onDone: () => void }) {
  const savedSyllabi = useSavedSyllabi();
  const [selectedSyllabusId, setSelectedSyllabusId] = useState("");
  const [daysRemaining, setDaysRemaining] = useState(14);
  const [slots, setSlots] = useState<TimeSlot[]>([
    { start: "19:00", end: "20:30" },
    { start: "21:00", end: "23:00" },
  ]);

  const selectedSyllabus: SavedSyllabus | undefined = savedSyllabi.find((s) => s.id === selectedSyllabusId);

  function submit() {
    if (!selectedSyllabus) {
      toast.error("পরীক্ষার সিলেবাস নির্বাচন করো");
      return;
    }
    if (slots.length === 0) {
      toast.error("অন্তত একটি পড়ার স্লট যোগ করো");
      return;
    }

    // Gather chapters grouped by subject
    const subjectMap = new Map<string, { subject: string; chapters: string[] }>();
    for (const sel of selectedSyllabus.selections) {
      const subj = SCIENCE_SUBJECTS.find((s) => s.id === sel.subjectId);
      if (!subj) continue;
      const paper = subj.papers.find((p) => p.id === sel.paperId);
      if (!paper) continue;
      const displayName = subj.papers.length > 1 ? `${subj.name} ${paper.name}` : subj.name;
      for (const chId of sel.chapterIds) {
        const ch = paper.chapters.find((c) => c.id === chId);
        if (ch) {
          const existing = subjectMap.get(displayName);
          if (existing) {
            existing.chapters.push(ch.name);
          } else {
            subjectMap.set(displayName, { subject: displayName, chapters: [ch.name] });
          }
        }
      }
    }

    const subjects = Array.from(subjectMap.values());
    if (subjects.length === 0) {
      toast.error("এই সিলেবাসে কোনো অধ্যায় পাওয়া যায়নি");
      return;
    }

    // Smart slot splitting: if subjects > slots, split long slots
    let effectiveSlots = [...slots];
    if (subjects.length > effectiveSlots.length) {
      while (effectiveSlots.length < subjects.length) {
        // Find the longest slot and split it
        let longestIdx = 0;
        let longestDur = 0;
        for (let i = 0; i < effectiveSlots.length; i++) {
          const dur = slotDurationMin(effectiveSlots[i]);
          if (dur > longestDur) { longestDur = dur; longestIdx = i; }
        }
        if (longestDur < 30) break; // can't split further
        const s = effectiveSlots[longestIdx];
        const mid = addMinutesToTime(s.start, Math.floor(longestDur / 2));
        effectiveSlots.splice(longestIdx, 1, { start: s.start, end: mid }, { start: mid, end: s.end });
      }
    }

    const slotsPerDay = effectiveSlots.length;
    const totalSlots = daysRemaining * slotsPerDay;

    // Calculate total units needed: each chapter = 1 unit base, distribute extra proportionally
    const allChapters: { subject: string; topic: string }[] = [];
    for (const s of subjects) {
      for (const ch of s.chapters) {
        allChapters.push({ subject: s.subject, topic: ch });
      }
    }

    // Each chapter gets totalSlots/totalChapters units (at least 1)
    const unitsPerChapter = new Array(allChapters.length).fill(1);
    let remaining = totalSlots - allChapters.length;
    if (remaining > 0) {
      let ri = 0;
      while (remaining > 0) {
        unitsPerChapter[ri % allChapters.length]++;
        remaining--;
        ri++;
      }
    }

    // Build a queue per subject: list of { topic, partIndex, totalParts }
    type UnitEntry = { subject: string; topic: string; partIndex: number; totalParts: number };
    const subjectQueues = new Map<string, UnitEntry[]>();
    let chIdx = 0;
    for (const s of subjects) {
      const queue: UnitEntry[] = [];
      for (const ch of s.chapters) {
        const n = unitsPerChapter[chIdx];
        for (let p = 0; p < n; p++) {
          queue.push({ subject: s.subject, topic: ch, partIndex: p + 1, totalParts: n });
        }
        chIdx++;
      }
      subjectQueues.set(s.subject, queue);
    }

    // Round-robin subjects across days, each day gets variety
    const subjectOrder = subjects.map((s) => s.subject);
    const queuePointers = new Map<string, number>();
    for (const s of subjectOrder) queuePointers.set(s, 0);

    const group = addGroup({
      name: selectedSyllabus.examName,
      type: "revision",
      createdAt: todayISO(),
    });

    const entries: { groupId: string; subject: string; topic: string; dayISO: string; time: string }[] = [];
    let subjectRotation = 0; // tracks which subject starts each day

    for (let dayIdx = 0; dayIdx < daysRemaining; dayIdx++) {
      const dayISO = addDays(todayISO(), dayIdx);
      const usedSubjectsToday = new Set<string>();

      for (let slotIdx = 0; slotIdx < slotsPerDay; slotIdx++) {
        // Pick subject: round-robin, skip subjects already used today unless all used
        let picked: string | null = null;
        for (let attempt = 0; attempt < subjectOrder.length; attempt++) {
          const candidate = subjectOrder[(subjectRotation + attempt) % subjectOrder.length];
          const queue = subjectQueues.get(candidate)!;
          const ptr = queuePointers.get(candidate)!;
          if (ptr < queue.length && !usedSubjectsToday.has(candidate)) {
            picked = candidate;
            subjectRotation = (subjectRotation + attempt + 1) % subjectOrder.length;
            break;
          }
        }
        // If all subjects used today or exhausted, pick any with remaining units
        if (!picked) {
          for (let attempt = 0; attempt < subjectOrder.length; attempt++) {
            const candidate = subjectOrder[(subjectRotation + attempt) % subjectOrder.length];
            const queue = subjectQueues.get(candidate)!;
            const ptr = queuePointers.get(candidate)!;
            if (ptr < queue.length) {
              picked = candidate;
              subjectRotation = (subjectRotation + attempt + 1) % subjectOrder.length;
              break;
            }
          }
        }
        if (!picked) continue; // all done

        const queue = subjectQueues.get(picked)!;
        const ptr = queuePointers.get(picked)!;
        const unit = queue[ptr];

        // Check slot duration for proportional labeling
        const slotDur = slotDurationMin(effectiveSlots[slotIdx]);
        const baseUnit = 60; // 1 hour = 1 unit
        const slotUnits = Math.max(1, Math.round(slotDur / baseUnit));

        // Consume multiple queue entries if slot is long (>1 unit) and same chapter continues
        let consumed = 1;
        if (slotUnits > 1) {
          while (consumed < slotUnits && ptr + consumed < queue.length) {
            const next = queue[ptr + consumed];
            if (next.topic === unit.topic) {
              consumed++;
            } else break;
          }
        }

        const topicLabel = unit.totalParts > 1
          ? `${unit.topic} (${unit.partIndex} of ${unit.totalParts})`
          : unit.topic;

        entries.push({
          groupId: group.id,
          subject: unit.subject,
          topic: topicLabel,
          dayISO,
          time: `${effectiveSlots[slotIdx].start}-${effectiveSlots[slotIdx].end}`,
        });

        queuePointers.set(picked, ptr + consumed);
        usedSubjectsToday.add(picked);
      }
    }

    addRoutineBulk(entries);
    toast.success(`রিভিশন রুটিন তৈরি হয়েছে — ${entries.length} টি এন্ট্রি`);
    onDone();
  }

  return (
    <div className="space-y-3">
      <div>
        <Label className="text-foreground font-semibold">সংরক্ষিত সিলেবাস নির্বাচন করো</Label>
        {savedSyllabi.length === 0 ? (
          <div className="mt-2 rounded-xl border-2 border-dashed border-amber-200 bg-amber-50/50 p-4 text-center">
            <BookOpen className="mx-auto size-8 text-amber-400 mb-2" />
            <p className="text-sm text-amber-700">
              প্রথমে{" "}
              <Link to="/syllabus" className="text-sky-600 underline font-semibold">
                সিলেবাস ট্র্যাকার
              </Link>{" "}
              এ একটি সিলেবাস সংরক্ষণ করো।
            </p>
          </div>
        ) : (
          <Select value={selectedSyllabusId} onValueChange={setSelectedSyllabusId}>
            <SelectTrigger className="mt-1 border-sky-200 focus:ring-sky-400">
              <SelectValue placeholder="পরীক্ষার নাম নির্বাচন করো" />
            </SelectTrigger>
            <SelectContent>
              {savedSyllabi.map((s) => {
                const totalChapters = s.selections.reduce((sum, sel) => sum + sel.chapterIds.length, 0);
                return (
                  <SelectItem key={s.id} value={s.id}>
                    📝 {s.examName} ({totalChapters} টি অধ্যায়)
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        )}
        {savedSyllabi.length > 0 && (
          <p className="text-xs text-muted-foreground mt-1">
            আরও সিলেবাস যোগ করতে{" "}
            <Link to="/syllabus" className="text-sky-500 underline">সিলেবাস ট্র্যাকার</Link> ব্যবহার করো।
          </p>
        )}
      </div>

      {selectedSyllabus && (
        <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-3">
          <p className="text-xs font-semibold text-sky-800 mb-1">নির্বাচিত বিষয়সমূহ:</p>
          <div className="flex flex-wrap gap-1">
            {selectedSyllabus.selections.map((sel) => {
              const subj = SCIENCE_SUBJECTS.find((s) => s.id === sel.subjectId);
              const paper = subj?.papers.find((p) => p.id === sel.paperId);
              if (!subj) return null;
              const label = subj.papers.length > 1 ? `${subj.emoji} ${subj.name} ${paper?.name ?? ""}` : `${subj.emoji} ${subj.name}`;
              return (
                <span key={`${sel.subjectId}-${sel.paperId}`} className="inline-block rounded-full bg-sky-200 text-sky-800 px-2 py-0.5 text-[11px] font-medium">
                  {label} ({sel.chapterIds.length})
                </span>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <Label className="text-foreground">পরীক্ষার আগে দিন বাকি</Label>
        <Input type="number" min={1} max={365} value={daysRemaining} onChange={(e) => setDaysRemaining(Number(e.target.value) || 1)} className="border-sky-200 focus:ring-sky-400" />
      </div>

      <DailySlotEditor slots={slots} onChange={setSlots} />

      <Button className="w-full bg-gradient-to-r from-sky-500 to-indigo-500 text-white border-0 shadow-md hover:shadow-lg" onClick={submit}>
        সংরক্ষণ করুন
      </Button>
    </div>
  );
}

/* ═══════════ Custom Form ═══════════ */
function CustomForm({ onDone }: { onDone: () => void }) {
  const [selectedPaper, setSelectedPaper] = useState("");
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);
  const [daysRemaining, setDaysRemaining] = useState(7);
  const [slots, setSlots] = useState<TimeSlot[]>([
    { start: "19:00", end: "20:30" },
  ]);

  const paperOpt = PAPER_OPTIONS.find((p) => p.value === selectedPaper);
  const subject = paperOpt ? SCIENCE_SUBJECTS.find((s) => s.id === paperOpt.subjectId) : undefined;
  const paper = subject?.papers.find((p) => p.id === paperOpt?.paperId);

  const chapters = useMemo(() => {
    if (!paper) return [];
    return paper.chapters.map((c) => ({ id: c.id, label: c.name }));
  }, [paper]);

  function toggleChapter(id: string) {
    setSelectedChapters((prev) => prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]);
  }

  function submit() {
    if (!subject || !paper) { toast.error("বিষয় নির্বাচন করো"); return; }
    if (selectedChapters.length === 0) { toast.error("অন্তত একটি অধ্যায় নির্বাচন করো"); return; }
    if (slots.length === 0) { toast.error("অন্তত একটি পড়ার স্লট যোগ করো"); return; }

    const displayName = subject.papers.length > 1 ? `${subject.name} ${paper.name}` : subject.name;
    const group = addGroup({ name: `দৈনিক রুটিন — ${displayName}`, type: "custom", createdAt: todayISO() });

    const totalSlots = daysRemaining * slots.length;
    const slotsPerChapter = new Array(selectedChapters.length).fill(0);
    let rem = totalSlots;
    for (let i = 0; i < selectedChapters.length; i++) { slotsPerChapter[i] = 1; rem--; }
    let ri = 0;
    while (rem > 0) { slotsPerChapter[ri % selectedChapters.length]++; rem--; ri++; }

    type SlotAssignment = { topic: string; partIndex: number; totalParts: number };
    const allAssignments: SlotAssignment[] = [];
    for (let i = 0; i < selectedChapters.length; i++) {
      const ch = chapters.find((c) => c.id === selectedChapters[i]);
      const n = slotsPerChapter[i];
      for (let p = 0; p < n; p++) {
        allAssignments.push({ topic: ch?.label ?? "", partIndex: p + 1, totalParts: n });
      }
    }

    const entries: { groupId: string; subject: string; topic: string; dayISO: string; time: string }[] = [];
    for (let dayIdx = 0; dayIdx < daysRemaining; dayIdx++) {
      for (let slotIdx = 0; slotIdx < slots.length; slotIdx++) {
        const assignIdx = dayIdx * slots.length + slotIdx;
        if (assignIdx >= allAssignments.length) break;
        const a = allAssignments[assignIdx];
        const topicLabel = a.totalParts > 1 ? `${a.topic} (${a.partIndex}/${a.totalParts})` : a.topic;
        entries.push({
          groupId: group.id,
          subject: displayName,
          topic: topicLabel,
          dayISO: addDays(todayISO(), dayIdx),
          time: `${slots[slotIdx].start}-${slots[slotIdx].end}`,
        });
      }
    }

    addRoutineBulk(entries);
    toast.success(`দৈনিক রুটিন তৈরি হয়েছে — ${entries.length} টি এন্ট্রি`);
    onDone();
  }

  return (
    <div className="space-y-3">
      <div>
        <Label className="text-foreground font-semibold">বিষয় (Subject — Paper)</Label>
        <Select value={selectedPaper} onValueChange={(v) => { setSelectedPaper(v); setSelectedChapters([]); }}>
          <SelectTrigger className="mt-1 border-emerald-200 focus:ring-emerald-400">
            <SelectValue placeholder="বিষয় নির্বাচন করো" />
          </SelectTrigger>
          <SelectContent>
            {PAPER_OPTIONS.map((p) => (
              <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {chapters.length > 0 && (
        <div>
          <Label className="text-foreground font-semibold">অধ্যায় ও ইউনিট (Chapter & Unit)</Label>
          <div className="max-h-48 overflow-y-auto rounded-xl border-2 border-emerald-200 bg-emerald-50/30 p-2 mt-1 space-y-1">
            {chapters.map((ch) => (
              <label key={ch.id} className="flex items-center gap-2 cursor-pointer rounded-lg px-2 py-1.5 hover:bg-emerald-100/60 text-sm text-foreground">
                <input type="checkbox" checked={selectedChapters.includes(ch.id)} onChange={() => toggleChapter(ch.id)} className="accent-emerald-500 h-4 w-4" />
                <MathText>{ch.label}</MathText>
              </label>
            ))}
          </div>
        </div>
      )}

      <div>
        <Label className="text-foreground">দিন বাকি (Remaining Days)</Label>
        <Input type="number" min={1} max={365} value={daysRemaining} onChange={(e) => setDaysRemaining(Number(e.target.value) || 1)} className="border-emerald-200 focus:ring-emerald-400" />
      </div>

      <DailySlotEditor slots={slots} onChange={setSlots} />

      <Button className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-0 shadow-md hover:shadow-lg" onClick={submit}>
        সংরক্ষণ করুন
      </Button>
    </div>
  );
}
