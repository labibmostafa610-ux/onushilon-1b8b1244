// Revision Syllabus + Routine store.
// Single source of truth = localStorage (robust JSON serialization).
// Auto-syncs (debounced) to Lovable Cloud `revision_syllabus` when signed in.
//
// v2 model adds:
//   - examDate (YYYY-MM-DD) → drives "days remaining" countdown
//   - timeSlots[] → user-defined study windows (e.g. 08:00–10:00)
//   - smart pacing: chaptersPerDay computed from (pendingChapters / daysLeft)
//   - lesson tasks split a chapter into N portions across days when needed
//     (e.g. "Physics Ch-3 — Daily Lesson: 50% of the chapter")

import { SCIENCE_SUBJECTS, SCIENCE_SUBJECT_IDS, getChapterMeta } from "@/data/scienceCatalog";

export type RevisionChapter = {
  subjectId: string;
  paperId: string;
  chapterId: string;
  name: string;
  index: number;
  completed: boolean;
  completedAt?: string;
};

export type TimeSlot = {
  id: string;
  startTime: string; // "HH:MM"
  endTime: string;   // "HH:MM"
};

export type RevisionTask = {
  id: string;
  chapterId: string;
  subjectId: string;
  date: string;          // YYYY-MM-DD
  slotId?: string;       // references TimeSlot.id
  startTime: string;     // HH:MM (24h)
  endTime?: string;      // HH:MM
  durationMin: number;
  // Lesson portion (e.g. "50% of the chapter"): part i of n.
  portionIndex: number;  // 1-based
  portionTotal: number;  // total parts the chapter is split into
  done: boolean;
  doneAt?: string;
};

export type RevisionRoutine = {
  // legacy fields kept for backward-compat reads
  dayHours?: number;
  nightHours?: number;
  // new fields
  examDate?: string;     // YYYY-MM-DD
  timeSlots: TimeSlot[];
  startDate: string;     // YYYY-MM-DD
  totalDays: number;
  chaptersPerDay: number;
  dailyPlan: RevisionTask[];
  generatedAt?: string;
};

export type RevisionSyllabus = {
  id: string;
  name: string;
  examDate?: string;     // mirrored at top-level for countdown card
  createdAt: string;
  updatedAt: string;
  chapters: RevisionChapter[];
  routine?: RevisionRoutine;
};

const KEY = "anushilan.revision.v1";

function uid() {
  return (
    Math.random().toString(36).slice(2, 10) +
    Math.random().toString(36).slice(2, 10)
  );
}

function notify() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("revisionSyllabus:changed"));
}

// ---------- Robust localStorage I/O ----------
export function loadAll(): RevisionSyllabus[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Defensive normalisation so old entries keep working.
    return (parsed as RevisionSyllabus[]).map((s) => ({
      ...s,
      chapters: Array.isArray(s.chapters) ? s.chapters : [],
      routine: s.routine
        ? {
            ...s.routine,
            timeSlots: Array.isArray(s.routine.timeSlots) ? s.routine.timeSlots : [],
            dailyPlan: Array.isArray(s.routine.dailyPlan) ? s.routine.dailyPlan : [],
          }
        : undefined,
    }));
  } catch (e) {
    console.warn("[revisionSyllabus] loadAll failed", e);
    return [];
  }
}

export function saveAll(list: RevisionSyllabus[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch (e) {
    console.warn("[revisionSyllabus] saveAll failed", e);
  }
  notify();
}

export function findById(id: string) {
  return loadAll().find((s) => s.id === id);
}

// ---------- CRUD ----------
export function createSyllabus(
  name: string,
  chapterIds: string[],
  opts?: { examDate?: string },
): RevisionSyllabus {
  const list = loadAll();
  const chapters: RevisionChapter[] = chapterIds
    .map((cid) => {
      const meta = getChapterMeta(cid);
      if (!meta) return undefined;
      return {
        subjectId: meta.subject.id,
        paperId: meta.paper.id,
        chapterId: meta.chapter.id,
        name: `${meta.subject.name} • ${meta.paper.name} — অধ্যায় ${meta.chapter.index}: ${meta.chapter.name}`,
        index: meta.chapter.index,
        completed: false,
      };
    })
    .filter(Boolean) as RevisionChapter[];

  const now = new Date().toISOString();
  const item: RevisionSyllabus = {
    id: uid(),
    name: name.trim() || "নতুন সিলেবাস",
    examDate: opts?.examDate,
    createdAt: now,
    updatedAt: now,
    chapters,
  };
  list.push(item);
  saveAll(list);
  return item;
}

export function deleteSyllabus(id: string) {
  saveAll(loadAll().filter((s) => s.id !== id));
}

export function renameSyllabus(id: string, name: string) {
  const list = loadAll();
  const s = list.find((x) => x.id === id);
  if (!s) return;
  s.name = name.trim() || s.name;
  s.updatedAt = new Date().toISOString();
  saveAll(list);
}

export function setChapterCompleted(syllabusId: string, chapterId: string, done: boolean) {
  const list = loadAll();
  const s = list.find((x) => x.id === syllabusId);
  if (!s) return;
  const ch = s.chapters.find((c) => c.chapterId === chapterId);
  if (!ch) return;
  ch.completed = done;
  ch.completedAt = done ? new Date().toISOString() : undefined;
  if (s.routine) {
    s.routine.dailyPlan.forEach((t) => {
      if (t.chapterId === chapterId) {
        t.done = done;
        t.doneAt = done ? new Date().toISOString() : undefined;
      }
    });
  }
  s.updatedAt = new Date().toISOString();
  saveAll(list);
}

export function setTaskDone(syllabusId: string, taskId: string, done: boolean) {
  const list = loadAll();
  const s = list.find((x) => x.id === syllabusId);
  if (!s?.routine) return;
  const task = s.routine.dailyPlan.find((t) => t.id === taskId);
  if (!task) return;
  task.done = done;
  task.doneAt = done ? new Date().toISOString() : undefined;
  // Sync chapter completion: chapter is done when ALL its lesson portions are done.
  const chapterTasks = s.routine.dailyPlan.filter((t) => t.chapterId === task.chapterId);
  const allDone = chapterTasks.length > 0 && chapterTasks.every((t) => t.done);
  const ch = s.chapters.find((c) => c.chapterId === task.chapterId);
  if (ch) {
    ch.completed = allDone;
    ch.completedAt = allDone ? new Date().toISOString() : undefined;
  }
  s.updatedAt = new Date().toISOString();
  saveAll(list);
}

// ---------- Progress ----------
export function progressPct(s: RevisionSyllabus): number {
  if (s.chapters.length === 0) return 0;
  const done = s.chapters.filter((c) => c.completed).length;
  return Math.round((done * 100) / s.chapters.length);
}

export function daysRemaining(s: RevisionSyllabus): number | null {
  const ed = s.examDate ?? s.routine?.examDate;
  if (!ed) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exam = new Date(ed + "T00:00:00");
  const diff = Math.ceil((exam.getTime() - today.getTime()) / 86400000);
  return diff;
}

// ---------- Time helpers ----------
function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}
function fromMin(total: number): string {
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
function slotMinutes(s: TimeSlot): number {
  return Math.max(0, toMin(s.endTime) - toMin(s.startTime));
}

// ---------- Routine generator (smart pacing + slots) ----------
// Inputs:
//   examDate (required) → days until exam = ceil(examDate - today)
//   timeSlots[] → daily study windows
// Algorithm:
//   1. ordered = pending chapters (NCTB order, science prioritised first), then completed.
//   2. chaptersPerDay = ceil(pendingChapters / daysLeft).
//   3. Each day, fill timeSlots in order. Morning slots receive science first.
//   4. If a chapter doesn't fit in remaining slot time, split into N portions
//      (50% / 33% / 25% …) so each portion fits within one slot.
export function generateRoutine(
  syllabusId: string,
  opts: {
    examDate: string;        // YYYY-MM-DD
    timeSlots: TimeSlot[];   // user-defined
    startDate?: string;
  },
) {
  const list = loadAll();
  const s = list.find((x) => x.id === syllabusId);
  if (!s) return;

  const SCIENCE_SET = new Set<string>(SCIENCE_SUBJECT_IDS);
  const startDate = opts.startDate ?? new Date().toISOString().slice(0, 10);
  const slots = opts.timeSlots.filter((t) => slotMinutes(t) > 0);
  if (slots.length === 0) return;

  // Days remaining (inclusive of today, at least 1)
  const today = new Date(startDate + "T00:00:00");
  const exam = new Date(opts.examDate + "T00:00:00");
  const rawDays = Math.ceil((exam.getTime() - today.getTime()) / 86400000);
  const daysLeft = Math.max(1, rawDays);

  // Order chapters: pending → completed; within each, science first then NCTB order.
  const ordered = [...s.chapters].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    const aSci = SCIENCE_SET.has(a.subjectId) ? 0 : 1;
    const bSci = SCIENCE_SET.has(b.subjectId) ? 0 : 1;
    if (aSci !== bSci) return aSci - bSci;
    if (a.subjectId !== b.subjectId) return a.subjectId.localeCompare(b.subjectId);
    if (a.paperId !== b.paperId) return a.paperId.localeCompare(b.paperId);
    return a.index - b.index;
  });

  const pending = ordered.filter((c) => !c.completed);
  const chaptersPerDay = Math.max(1, Math.ceil(pending.length / daysLeft));

  // Build per-day slot capacities (in minutes), tagged by morning/evening.
  // We treat slots before 12:00 as "morning" → science priority.
  type SlotInstance = { slot: TimeSlot; remaining: number; isMorning: boolean };
  function slotsForDay(): SlotInstance[] {
    return slots.map((t) => ({
      slot: t,
      remaining: slotMinutes(t),
      isMorning: toMin(t.startTime) < 12 * 60,
    }));
  }

  function dateAt(offset: number): string {
    const d = new Date(startDate + "T00:00:00");
    d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  }

  const tasks: RevisionTask[] = [];
  let dayOffset = 0;
  let daySlots = slotsForDay();
  let chaptersPlacedToday = 0;
  let subjectsPlacedToday = new Set<string>(); // track subjects per day

  const BASE_MIN_PER_CHAPTER = 90;
  const SMALL_CHAPTER_THRESHOLD = 60; // chapters <= this get max 2 parts
  const MIN_PORTION = 25;

  // Total available minutes per day across all slots
  const totalDailyMin = slots.reduce((sum, t) => sum + slotMinutes(t), 0);

  // Helper: place a single portion (of given duration) into today's slots.
  // Returns true if placed, false if no room.
  function placePortion(
    ch: RevisionChapter,
    portionMin: number,
    portionIndex: number,
    portionTotal: number,
  ): boolean {
    const isScience = SCIENCE_SET.has(ch.subjectId);

    // Order slots: science → morning first, otherwise chronological
    const slotOrder = [...daySlots]
      .map((s, idx) => ({ s, idx }))
      .sort((a, b) => {
        if (isScience) {
          if (a.s.isMorning !== b.s.isMorning) return a.s.isMorning ? -1 : 1;
        }
        return a.idx - b.idx;
      });

    for (const entry of slotOrder) {
      const sl = daySlots[entry.idx];
      if (sl.remaining >= portionMin) {
        // Compute start strictly within the slot boundaries
        const consumed = slotMinutes(sl.slot) - sl.remaining;
        const startMin = toMin(sl.slot.startTime) + consumed;
        const endMin = startMin + portionMin;
        // Safety: clamp endTime to slot boundary (should never exceed due to remaining check)
        const slotEndMin = toMin(sl.slot.endTime);
        const clampedEnd = Math.min(endMin, slotEndMin);

        tasks.push({
          id: uid(),
          chapterId: ch.chapterId,
          subjectId: ch.subjectId,
          date: dateAt(dayOffset),
          slotId: sl.slot.id,
          startTime: fromMin(startMin),
          endTime: fromMin(clampedEnd),
          durationMin: clampedEnd - startMin,
          portionIndex,
          portionTotal,
          done: ch.completed,
          doneAt: ch.completed ? new Date().toISOString() : undefined,
        });
        sl.remaining -= portionMin;
        return true;
      }
    }
    return false;
  }

  // Advance to next day, reset slots
  function advanceDay(): boolean {
    dayOffset += 1;
    if (dayOffset > 365) return false;
    daySlots = slotsForDay();
    chaptersPlacedToday = 0;
    subjectsPlacedToday = new Set<string>();
    return true;
  }

  // Find the largest single slot remaining today
  function largestSlotRemaining(): number {
    return Math.max(0, ...daySlots.map((s) => s.remaining));
  }

  for (const ch of ordered) {
    const total = BASE_MIN_PER_CHAPTER;

    // Determine portion size: use the largest slot's capacity as the max portion.
    const maxSlot = Math.max(0, ...slots.map((t) => slotMinutes(t)));
    const portionDur = total <= maxSlot
      ? total
      : Math.max(MIN_PORTION, Math.min(maxSlot, total));
    let totalPortions = Math.max(1, Math.ceil(total / portionDur));

    // Cap portions: max 3 days for large chapters, max 2 for small
    const maxParts = total <= SMALL_CHAPTER_THRESHOLD ? 2 : 3;
    totalPortions = Math.min(totalPortions, maxParts);

    // Recalculate even portion duration so all portions are equal
    const evenPortionDur = Math.max(MIN_PORTION, Math.ceil(total / totalPortions));

    let portionsPlaced = 0;

    while (portionsPlaced < totalPortions) {
      if (dayOffset > 365) break;

      // Check pacing: if we've hit the daily chapter target, advance
      if (chaptersPlacedToday >= chaptersPerDay && portionsPlaced === 0) {
        if (!advanceDay()) break;
        continue;
      }

      // Rule: no same subject twice in one day
      if (subjectsPlacedToday.has(ch.subjectId)) {
        if (!advanceDay()) break;
        continue;
      }

      // Try to place next portion today
      const placed = placePortion(ch, evenPortionDur, portionsPlaced + 1, totalPortions);
      if (placed) {
        portionsPlaced += 1;
        subjectsPlacedToday.add(ch.subjectId);
      } else {
        // No room today, advance to next day
        if (!advanceDay()) break;
      }
    }

    // Count this chapter as placed for pacing (even if multi-day)
    if (portionsPlaced > 0) chaptersPlacedToday += 1;
    if (dayOffset > 365) break;
  }

  s.examDate = opts.examDate;
  s.routine = {
    examDate: opts.examDate,
    timeSlots: slots,
    startDate,
    totalDays: dayOffset + 1,
    chaptersPerDay,
    dailyPlan: tasks,
    generatedAt: new Date().toISOString(),
  };
  s.updatedAt = new Date().toISOString();
  saveAll(list);
}

export function todayTasks(s: RevisionSyllabus): RevisionTask[] {
  if (!s.routine) return [];
  const today = new Date().toISOString().slice(0, 10);
  return s.routine.dailyPlan
    .filter((t) => t.date === today)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

// Today's tasks across ALL syllabuses (for dashboard).
export function allTodayTasks(): Array<{ syllabus: RevisionSyllabus; task: RevisionTask }> {
  const today = new Date().toISOString().slice(0, 10);
  const out: Array<{ syllabus: RevisionSyllabus; task: RevisionTask }> = [];
  for (const s of loadAll()) {
    if (!s.routine) continue;
    for (const t of s.routine.dailyPlan) {
      if (t.date === today) out.push({ syllabus: s, task: t });
    }
  }
  return out.sort((a, b) => a.task.startTime.localeCompare(b.task.startTime));
}

export const SCIENCE_CATALOG = SCIENCE_SUBJECTS;
