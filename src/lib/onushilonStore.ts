// Simple LocalStorage-backed store for Onushilon's redesigned
// Routine + Syllabus Tracker pages.
//
// Two collections:
//   - routines: { id, subject, topic, dayISO, time }  (time = "HH:MM" 24h)
//   - syllabusItems: { id, subject, topic, percent }
//
// All data is local-first; events ("onushilon:changed") notify listeners.

export type RoutineEntry = {
  id: string;
  subject: string;
  topic: string;
  dayISO: string; // YYYY-MM-DD
  time: string;   // "HH:MM" 24h
};

export type SyllabusEntry = {
  id: string;
  subject: string;
  topic: string;
  percent: number; // 0..100
};

const ROUTINE_KEY = "onushilon.routines.v1";
const SYLLABUS_KEY = "onushilon.syllabus.v1";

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

// ---------- Reactive helpers ----------
import { useEffect, useState } from "react";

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
  // e.g. "May 01, 2026"
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}
