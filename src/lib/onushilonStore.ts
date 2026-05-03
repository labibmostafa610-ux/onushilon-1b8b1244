// LocalStorage-backed store for Onushilon Routine + Syllabus Tracker.
//
// Collections:
//   - routineGroups: { id, name, type, createdAt }
//   - routines: { id, groupId, subject, topic, dayISO, time }
//   - syllabusItems: { id, subject, topic, percent }

export type RoutineGroup = {
  id: string;
  name: string;               // e.g. exam name or "দৈনিক রুটিন"
  type: "revision" | "custom"; // revision or customized
  createdAt: string;           // ISO date
};

export type RoutineEntry = {
  id: string;
  groupId: string;             // links to RoutineGroup
  subject: string;
  topic: string;
  dayISO: string;              // YYYY-MM-DD
  time: string;                // "HH:MM" 24h
};

export type SyllabusEntry = {
  id: string;
  subject: string;
  topic: string;
  percent: number; // 0..100
};

export type SyllabusSelection = {
  subjectId: string;
  paperId: string;
  chapterIds: string[];
};

export type SavedSyllabus = {
  id: string;
  examName: string;
  createdAt: string; // ISO
  selections: SyllabusSelection[];
};

const GROUP_KEY = "onushilon.routineGroups.v1";
const ROUTINE_KEY = "onushilon.routines.v1";
const SYLLABUS_KEY = "onushilon.syllabus.v1";
const SAVED_SYLLABUS_KEY = "onushilon.savedSyllabus.v1";

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function notify() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("onushilon:changed"));
}

function readJSON<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJSON<T>(key: string, list: T[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(list));
  } catch (e) {
    console.warn("[onushilonStore] write failed", e);
  }
  notify();
}

// ---------- Routine Groups ----------
export function loadGroups(): RoutineGroup[] {
  return readJSON<RoutineGroup>(GROUP_KEY);
}

export function addGroup(input: Omit<RoutineGroup, "id">): RoutineGroup {
  const list = loadGroups();
  const item: RoutineGroup = { id: uid(), ...input };
  list.push(item);
  writeJSON(GROUP_KEY, list);
  return item;
}

export function deleteGroup(id: string) {
  writeJSON(GROUP_KEY, loadGroups().filter((g) => g.id !== id));
  // Also delete all routines in this group
  writeJSON(ROUTINE_KEY, loadRoutines().filter((r) => r.groupId !== id));
}

// ---------- Routines ----------
export function loadRoutines(): RoutineEntry[] {
  return readJSON<RoutineEntry>(ROUTINE_KEY);
}

export function addRoutine(input: Omit<RoutineEntry, "id">): RoutineEntry {
  const list = loadRoutines();
  const item: RoutineEntry = { id: uid(), ...input };
  list.push(item);
  writeJSON(ROUTINE_KEY, list);
  return item;
}

export function addRoutineBulk(entries: Omit<RoutineEntry, "id">[]) {
  const list = loadRoutines();
  const newItems = entries.map((e) => ({ id: uid(), ...e }));
  list.push(...newItems);
  writeJSON(ROUTINE_KEY, list);
  return newItems;
}

export function deleteRoutine(id: string) {
  writeJSON(ROUTINE_KEY, loadRoutines().filter((r) => r.id !== id));
}

// ---------- Syllabus ----------
export function loadSyllabus(): SyllabusEntry[] {
  return readJSON<SyllabusEntry>(SYLLABUS_KEY);
}

export function upsertSyllabus(input: Omit<SyllabusEntry, "id"> & { id?: string }): SyllabusEntry {
  const list = loadSyllabus();
  const pct = Math.max(0, Math.min(100, Math.round(input.percent)));
  if (input.id) {
    const idx = list.findIndex((s) => s.id === input.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], subject: input.subject, topic: input.topic, percent: pct };
      writeJSON(SYLLABUS_KEY, list);
      return list[idx];
    }
  }
  const item: SyllabusEntry = { id: uid(), subject: input.subject, topic: input.topic, percent: pct };
  list.push(item);
  writeJSON(SYLLABUS_KEY, list);
  return item;
}

export function deleteSyllabusEntry(id: string) {
  writeJSON(SYLLABUS_KEY, loadSyllabus().filter((s) => s.id !== id));
}

// ---------- Saved Syllabus ----------
export function loadSavedSyllabi(): SavedSyllabus[] {
  return readJSON<SavedSyllabus>(SAVED_SYLLABUS_KEY);
}

export function addSavedSyllabus(input: Omit<SavedSyllabus, "id">): SavedSyllabus {
  const list = loadSavedSyllabi();
  const item: SavedSyllabus = { id: uid(), ...input };
  list.push(item);
  writeJSON(SAVED_SYLLABUS_KEY, list);
  return item;
}

export function updateSavedSyllabus(id: string, updates: Partial<Omit<SavedSyllabus, "id">>) {
  const list = loadSavedSyllabi();
  const idx = list.findIndex((s) => s.id === id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...updates };
    writeJSON(SAVED_SYLLABUS_KEY, list);
  }
}

export function deleteSavedSyllabus(id: string) {
  writeJSON(SAVED_SYLLABUS_KEY, loadSavedSyllabi().filter((s) => s.id !== id));
}

// ---------- Reactive helpers ----------
import { useEffect, useState } from "react";

export function useRoutineGroups() {
  const [items, setItems] = useState<RoutineGroup[]>(() => loadGroups());
  useEffect(() => {
    const on = () => setItems(loadGroups());
    window.addEventListener("onushilon:changed", on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener("onushilon:changed", on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return items;
}

export function useRoutines() {
  const [items, setItems] = useState<RoutineEntry[]>(() => loadRoutines());
  useEffect(() => {
    const on = () => setItems(loadRoutines());
    window.addEventListener("onushilon:changed", on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener("onushilon:changed", on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return items;
}

export function useSyllabus() {
  const [items, setItems] = useState<SyllabusEntry[]>(() => loadSyllabus());
  useEffect(() => {
    const on = () => setItems(loadSyllabus());
    window.addEventListener("onushilon:changed", on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener("onushilon:changed", on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return items;
}

// ---------- Schedule grid helpers ----------
export function formatTimeLabel(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  const hr12 = ((h + 11) % 12) + 1;
  return `${hr12}:${String(m || 0).padStart(2, "0")} ${period}`;
}

export function formatDateLabel(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}

export function formatDateLabelBn(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("bn-BD", { month: "long", day: "numeric", year: "numeric" });
}

export function useSavedSyllabi() {
  const [items, setItems] = useState<SavedSyllabus[]>(() => loadSavedSyllabi());
  useEffect(() => {
    const on = () => setItems(loadSavedSyllabi());
    window.addEventListener("onushilon:changed", on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener("onushilon:changed", on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return items;
}
