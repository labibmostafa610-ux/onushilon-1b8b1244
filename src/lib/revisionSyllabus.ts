// Revision Syllabus + Routine store.
// Single source of truth = localStorage. Auto-syncs (debounced) to Lovable Cloud
// `revision_syllabus` table when the user is signed in.
//
// Data model:
//   RevisionSyllabus { id, name, chapters[], routine }
//   - chapters[]: every chapter the student picked for this exam, with completion.
//   - routine: study config + generated daily plan; tasks reference chapter ids,
//              and marking a task done flips the chapter's `completed` flag here.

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

export type RevisionTask = {
  id: string;            // task uuid
  chapterId: string;
  subjectId: string;
  date: string;          // YYYY-MM-DD
  slot: "day" | "night";
  startTime: string;     // HH:MM (24h)
  durationMin: number;
  done: boolean;
  doneAt?: string;
};

export type RevisionRoutine = {
  dayHours: number;       // study hours during day
  nightHours: number;     // study hours during night
  startDate: string;      // YYYY-MM-DD
  totalDays: number;      // plan length in days
  dailyPlan: RevisionTask[];
  generatedAt?: string;
};

export type RevisionSyllabus = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  chapters: RevisionChapter[];
  routine?: RevisionRoutine;
};

const KEY = "anushilan.revision.v1";

function uid() {
  // RFC4122-ish; good enough for client ids.
  return (
    Math.random().toString(36).slice(2, 10) +
    Math.random().toString(36).slice(2, 10)
  );
}

function notify() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("revisionSyllabus:changed"));
}

export function loadAll(): RevisionSyllabus[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RevisionSyllabus[]) : [];
  } catch {
    return [];
  }
}

export function saveAll(list: RevisionSyllabus[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(list));
  notify();
}

export function findById(id: string) {
  return loadAll().find((s) => s.id === id);
}

// ---------- CRUD ----------
export function createSyllabus(name: string, chapterIds: string[]): RevisionSyllabus {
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
  // Also reflect in routine tasks for that chapter.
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
  // Sync chapter completion: chapter is done when ALL its tasks are done.
  const chapterTasks = s.routine.dailyPlan.filter((t) => t.chapterId === task.chapterId);
  const allDone = chapterTasks.every((t) => t.done);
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

// ---------- Routine generator ----------
// Builds a science-biased daily plan that walks through pending chapters.
// `dayHours` & `nightHours` are total hours the student can study per day.
// Each chapter takes ~60 min (90 min for science-biased subjects). Plan stops
// when all chapters are covered. Day slot fills first, then night slot.
export function generateRoutine(
  syllabusId: string,
  opts: { dayHours: number; nightHours: number; startDate?: string },
) {
  const list = loadAll();
  const s = list.find((x) => x.id === syllabusId);
  if (!s) return;

  const SCIENCE_SET = new Set<string>(SCIENCE_SUBJECT_IDS);
  const BASE_MIN = 60;
  const SCIENCE_MIN = 90; // 1.5x

  const startDate = opts.startDate ?? new Date().toISOString().slice(0, 10);
  const dayCapacityMin = Math.max(0, Math.round(opts.dayHours * 60));
  const nightCapacityMin = Math.max(0, Math.round(opts.nightHours * 60));

  // Pending chapters first, then completed (for re-revision); preserve NCTB order.
  const ordered = [...s.chapters].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (a.subjectId !== b.subjectId) return a.subjectId.localeCompare(b.subjectId);
    if (a.paperId !== b.paperId) return a.paperId.localeCompare(b.paperId);
    return a.index - b.index;
  });

  const tasks: RevisionTask[] = [];
  let dayOffset = 0;
  let usedDay = 0;
  let usedNight = 0;

  function dateAt(offset: number): string {
    const d = new Date(startDate + "T00:00:00");
    d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  }

  function nextSlot(min: number): { slot: "day" | "night"; startTime: string } | null {
    // Try day first
    if (usedDay + min <= dayCapacityMin) {
      const startMin = 8 * 60 + usedDay; // anchor day study at 08:00
      return { slot: "day", startTime: fmt(startMin) };
    }
    if (usedNight + min <= nightCapacityMin) {
      const startMin = 19 * 60 + usedNight; // anchor night at 19:00
      return { slot: "night", startTime: fmt(startMin) };
    }
    return null;
  }

  function fmt(totalMin: number) {
    const h = Math.floor(totalMin / 60) % 24;
    const m = totalMin % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  for (const ch of ordered) {
    const min = SCIENCE_SET.has(ch.subjectId) ? SCIENCE_MIN : BASE_MIN;
    let slot = nextSlot(min);
    while (!slot) {
      // roll to next day
      dayOffset += 1;
      usedDay = 0;
      usedNight = 0;
      slot = nextSlot(min);
      if (dayOffset > 365) break; // safety
    }
    if (!slot) break;
    tasks.push({
      id: uid(),
      chapterId: ch.chapterId,
      subjectId: ch.subjectId,
      date: dateAt(dayOffset),
      slot: slot.slot,
      startTime: slot.startTime,
      durationMin: min,
      done: ch.completed,
      doneAt: ch.completed ? new Date().toISOString() : undefined,
    });
    if (slot.slot === "day") usedDay += min;
    else usedNight += min;
  }

  s.routine = {
    dayHours: opts.dayHours,
    nightHours: opts.nightHours,
    startDate,
    totalDays: dayOffset + 1,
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

// Convenience: all subjects exposed, as a frozen list for the builder UI.
export const SCIENCE_CATALOG = SCIENCE_SUBJECTS;
