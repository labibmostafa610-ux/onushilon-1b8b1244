// Local-storage-backed custom syllabus (per device).
// Structure: Exam → Subject → Topic
// Lets students plan their own exams (e.g. "Model Test 1") with subjects and topics,
// independent of the DB chapters. Used as suggestion source in the Routine builder.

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
  // Optional — present when subject belongs to an exam group.
  examId?: string;
};

export type CustomExam = {
  id: string;
  name: string;
  level: "hsc" | "admission";
  subjects: CustomSubject[];
};

const KEY = "anushilon.customSyllabus.v2";
const LEGACY_KEY = "anushilon.customSyllabus.v1";

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function notify() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("customSyllabus:changed"));
}

export function loadCustomExams(): CustomExam[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as CustomExam[];
    }
    // Migrate legacy flat-subject store into a single "আমার সিলেবাস" exam per level.
    const legacyRaw = localStorage.getItem(LEGACY_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as CustomSubject[];
      if (Array.isArray(legacy) && legacy.length > 0) {
        const byLevel = new Map<"hsc" | "admission", CustomSubject[]>();
        legacy.forEach((s) => {
          const arr = byLevel.get(s.level) ?? [];
          arr.push(s);
          byLevel.set(s.level, arr);
        });
        const exams: CustomExam[] = Array.from(byLevel.entries()).map(([level, subjects]) => ({
          id: uid(),
          name: level === "admission" ? "Admission প্রস্তুতি" : "HSC সিলেবাস",
          level,
          subjects: subjects.map((s) => ({ ...s })),
        }));
        localStorage.setItem(KEY, JSON.stringify(exams));
        return exams;
      }
    }
    return [];
  } catch {
    return [];
  }
}

export function saveCustomExams(data: CustomExam[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(data));
  notify();
}

// ---------- Exam ----------
export function addExam(name: string, level: "hsc" | "admission"): CustomExam {
  const list = loadCustomExams();
  const exam: CustomExam = { id: uid(), name: name.trim(), level, subjects: [] };
  list.push(exam);
  saveCustomExams(list);
  return exam;
}
export function removeExam(examId: string) {
  saveCustomExams(loadCustomExams().filter((e) => e.id !== examId));
}
export function renameExam(examId: string, name: string) {
  const list = loadCustomExams();
  const e = list.find((x) => x.id === examId);
  if (!e) return;
  e.name = name.trim();
  saveCustomExams(list);
}

// ---------- Subject ----------
export function addSubject(examId: string, name: string): CustomSubject | undefined {
  const list = loadCustomExams();
  const e = list.find((x) => x.id === examId);
  if (!e) return;
  const subj: CustomSubject = { id: uid(), name: name.trim(), level: e.level, topics: [], examId };
  e.subjects.push(subj);
  saveCustomExams(list);
  return subj;
}
export function removeSubject(examId: string, subjectId: string) {
  const list = loadCustomExams();
  const e = list.find((x) => x.id === examId);
  if (!e) return;
  e.subjects = e.subjects.filter((s) => s.id !== subjectId);
  saveCustomExams(list);
}

// ---------- Topic ----------
export function addTopic(examId: string, subjectId: string, name: string) {
  const list = loadCustomExams();
  const e = list.find((x) => x.id === examId);
  const s = e?.subjects.find((y) => y.id === subjectId);
  if (!s) return;
  s.topics.push({ id: uid(), name: name.trim(), status: "not_started" });
  saveCustomExams(list);
}
export function setTopicStatus(
  examId: string,
  subjectId: string,
  topicId: string,
  status: TopicStatus,
) {
  const list = loadCustomExams();
  const t = list
    .find((e) => e.id === examId)
    ?.subjects.find((s) => s.id === subjectId)
    ?.topics.find((x) => x.id === topicId);
  if (t) {
    t.status = status;
    saveCustomExams(list);
  }
}
export function removeTopic(examId: string, subjectId: string, topicId: string) {
  const list = loadCustomExams();
  const s = list.find((e) => e.id === examId)?.subjects.find((y) => y.id === subjectId);
  if (!s) return;
  s.topics = s.topics.filter((t) => t.id !== topicId);
  saveCustomExams(list);
}

// ---------- Flattened subject view (for Routine suggestions) ----------
export function flattenSubjects(exams: CustomExam[]): CustomSubject[] {
  return exams.flatMap((e) => e.subjects.map((s) => ({ ...s, level: e.level, examId: e.id })));
}
