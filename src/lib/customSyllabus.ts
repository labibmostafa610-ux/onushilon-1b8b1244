// Local-storage-backed custom syllabus (per device).
// Lets students plan their own subjects/topics independent of the DB chapters.

export type TopicStatus = "not_started" | "in_progress" | "done";

export type CustomTopic = {
  id: string;
  name: string;
  status: TopicStatus;
};

export type CustomSubject = {
  id: string;
  name: string;
  level: "hsc" | "admission";
  topics: CustomTopic[];
};

const KEY = "anushilon.customSyllabus.v1";

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function loadCustomSyllabus(): CustomSubject[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as CustomSubject[];
  } catch {
    return [];
  }
}

export function saveCustomSyllabus(data: CustomSubject[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(data));
  // Notify same-tab listeners
  window.dispatchEvent(new Event("customSyllabus:changed"));
}

export function addSubject(name: string, level: "hsc" | "admission"): CustomSubject {
  const list = loadCustomSyllabus();
  const subj: CustomSubject = { id: uid(), name: name.trim(), level, topics: [] };
  list.push(subj);
  saveCustomSyllabus(list);
  return subj;
}

export function removeSubject(id: string) {
  saveCustomSyllabus(loadCustomSyllabus().filter((s) => s.id !== id));
}

export function addTopic(subjectId: string, name: string) {
  const list = loadCustomSyllabus();
  const s = list.find((x) => x.id === subjectId);
  if (!s) return;
  s.topics.push({ id: uid(), name: name.trim(), status: "not_started" });
  saveCustomSyllabus(list);
}

export function setTopicStatus(subjectId: string, topicId: string, status: TopicStatus) {
  const list = loadCustomSyllabus();
  const s = list.find((x) => x.id === subjectId);
  const t = s?.topics.find((y) => y.id === topicId);
  if (t) {
    t.status = status;
    saveCustomSyllabus(list);
  }
}

export function removeTopic(subjectId: string, topicId: string) {
  const list = loadCustomSyllabus();
  const s = list.find((x) => x.id === subjectId);
  if (!s) return;
  s.topics = s.topics.filter((t) => t.id !== topicId);
  saveCustomSyllabus(list);
}
