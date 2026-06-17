import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, useEffect, useRef } from "react";
import {
  Plus,
  Sparkles,
  Copy,
  Check,
  Play,
  Square,
  Pencil,
  RefreshCcw,
  Download,
  Users,
  Trophy,
  ArrowLeft,
  Loader2,
  FileText,
  ChevronDown,
  X,
  BookOpen,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { BottomNav } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { LectureSheet } from "@/components/LectureSheet";

export const Route = createFileRoute("/teachers-content")({
  head: () => ({
    meta: [
      { title: "শিক্ষকের বিষয়বস্তু — অনুশীলন" },
      {
        name: "description",
        content: "শিক্ষকদের জন্য স্বয়ংক্রিয় পরীক্ষা তৈরি ও লাইভ মূল্যায়ন কেন্দ্র।",
      },
    ],
  }),
  component: TeachersContentPage,
});

// ───────────────────────── Types & mock data ─────────────────────────

type Difficulty = "easy" | "medium" | "hard";
type RoomStatus = "idle" | "configuring" | "active_live" | "completed";

type MCQ = {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
};

type StudentEntry = {
  id: string;
  studentId: string;
  name: string;
  score: number;
  total: number;
  timeSec: number;
  status: "live" | "submitted";
};

const CLASSES = ["নবম শ্রেণি", "দশম শ্রেণি", "এইচএসসি ১ম বর্ষ", "এইচএসসি ২য় বর্ষ"];
const SUBJECTS = [
  "পদার্থবিজ্ঞান ১ম পত্র",
  "পদার্থবিজ্ঞান ২য় পত্র",
  "রসায়ন ১ম পত্র",
  "রসায়ন ২য় পত্র",
  "উচ্চতর গণিত ১ম পত্র",
  "উচ্চতর গণিত ২য় পত্র",
  "জীববিজ্ঞান ১ম পত্র",
  "জীববিজ্ঞান ২য় পত্র",
  "ইংরেজি ১ম পত্র",
  "ইংরেজি ২য় পত্র",
  "বাংলা ১ম পত্র",
  "বাংলা ২য় পত্র",
  "তথ্য ও যোগাযোগ প্রযুক্তি (ICT)",
];
const CHAPTERS_BY_SUBJECT: Record<string, string[]> = {
  "পদার্থবিজ্ঞান ১ম পত্র": [
    "ভেক্টর",
    "গতিবিদ্যা",
    "নিউটনিয়ান বলবিদ্যা",
    "কাজ, শক্তি ও ক্ষমতা",
    "মহাকর্ষ ও অভিকর্ষ",
    "পদার্থের গাঠনিক ধর্ম",
    "পর্যাবৃত্ত গতি",
    "তরঙ্গ",
    "আদর্শ গ্যাস ও গ্যাসের গতিধর্ম",
  ],
  "পদার্থবিজ্ঞান ২য় পত্র": [
    "তাপগতিবিদ্যা",
    "স্থির তড়িৎ",
    "চল তড়িৎ",
    "তড়িৎ প্রবাহের চৌম্বক ক্রিয়া ও চৌম্বকত্ব",
    "তাড়িতচৌম্বক আবেশ ও পরিবর্তী প্রবাহ",
    "জ্যামিতিক আলোকবিজ্ঞান",
    "ভৌত আলোকবিজ্ঞান",
    "আধুনিক পদার্থবিজ্ঞানের সূচনা",
    "পরমাণুর মডেল ও নিউক্লিয়ার পদার্থবিজ্ঞান",
    "সেমিকন্ডাক্টর ও ইলেকট্রনিক্স",
    "জ্যোতির্বিজ্ঞান",
  ],
  "রসায়ন ১ম পত্র": [
    "ল্যাবরেটরির নিরাপদ ব্যবহার",
    "গুণগত রসায়ন",
    "মৌলের পর্যায়বৃত্ত ধর্ম ও রাসায়নিক বন্ধন",
    "রাসায়নিক পরিবর্তন",
    "কর্মমুখী রসায়ন",
  ],
  "রসায়ন ২য় পত্র": [
    "পরিবেশ রসায়ন",
    "জৈব রসায়ন",
    "পরিমাণগত রসায়ন",
    "তড়িৎ রসায়ন",
    "অর্থনৈতিক রসায়ন",
  ],
  "উচ্চতর গণিত ১ম পত্র": [
    "ম্যাট্রিক্স ও নির্ণায়ক",
    "ভেক্টর",
    "সরলরেখা",
    "বৃত্ত",
    "ত্রিকোণমিতিক অনুপাত",
    "সংযুক্ত কোণের ত্রিকোণমিতিক অনুপাত",
    "সংযুক্ত কোণের ত্রিকোণমিতিক ফাংশন",
    "ফাংশন ও ফাংশনের লেখচিত্র",
    "অন্তরীকরণ",
    "যৌগজীকরণ",
  ],
  "উচ্চতর গণিত ২য় পত্র": [
    "বাস্তব সংখ্যা ও অসমতা",
    "যোগাশ্রয়ী প্রোগ্রাম",
    "জটিল সংখ্যা",
    "বহুপদী ও বহুপদী সমীকরণ",
    "দ্বিপদী বিস্তৃতি",
    "কনিক",
    "বিপরীত ত্রিকোণমিতিক ফাংশন ও ত্রিকোণমিতিক সমীকরণ",
    "স্থিতিবিদ্যা",
    "গতিবিদ্যা",
    "বিস্তার পরিমাপ ও সম্ভাবনা",
  ],
  "জীববিজ্ঞান ১ম পত্র": [
    "কোষ ও এর গঠন",
    "কোষ বিভাজন",
    "কোষ রসায়ন",
    "অণুজীব",
    "শৈবাল ও ছত্রাক",
    "ব্রায়োফাইটা ও টেরিডোফাইটা",
    "নগ্নবীজী ও আবৃতবীজী উদ্ভিদ",
    "টিস্যু ও টিস্যুতন্ত্র",
    "উদ্ভিদ শারীরতত্ত্ব",
    "উদ্ভিদ প্রজনন",
    "জীবপ্রযুক্তি",
    "জীবের পরিবেশ, বিস্তার ও সংরক্ষণ",
  ],
  "জীববিজ্ঞান ২য় পত্র": [
    "প্রাণীর পরিচিতি",
    "প্রাণীর শ্রেণীবিন্যাস",
    "মানব শারীরতত্ত্ব: পরিপাক ও শোষণ",
    "মানব শারীরতত্ত্ব: রক্ত ও সংবহন",
    "মানব শারীরতত্ত্ব: শ্বাসক্রিয়া ও শ্বসন",
    "মানব শারীরতত্ত্ব: বর্জ্য ও নিষ্কাশন",
    "মানব শারীরতত্ত্ব: চলন ও অঙ্গচালনা",
    "মানব শারীরতত্ত্ব: সমন্বয় ও নিয়ন্ত্রণ",
    "মানব শারীরতত্ত্ব: মানব জীবনের ধারাবাহিকতা",
    "মানব প্রতিরক্ষা",
    "জিনতত্ত্ব ও বিবর্তন",
    "প্রাণীর আচরণ",
  ],
  "ইংরেজি ১ম পত্র": [
    "Reading Test (Seen Comprehension)",
    "Vocabulary Test",
    "Information Transfer/Flow Chart",
    "Summarizing",
    "Cloze Test with Clues",
    "Cloze Test without Clues",
    "Rearranging",
    "Writing Paragraph",
    "Story Writing",
    "Informal Letter/E-mail",
    "Analyzing Maps/Graphs/Charts",
    "Appreciating Poems",
  ],
  "ইংরেজি ২য় পত্র": [
    "Articles",
    "Prepositions",
    "Words and Phrases",
    "Right Forms of Verbs",
    "Narrative Style",
    "Modifier",
    "Sentence Connectors",
    "Synonyms and Antonyms",
    "Punctuation",
    "Formal Letter/E-mail Writing",
    "Report Writing",
    "Paragraph Writing (Descriptive/Listing/Cause and Effect)",
    "Composition Writing",
  ],
  "বাংলা ১ম পত্র": [
    "গদ্য/প্রবন্ধ",
    "কবিতা",
    "সহপাঠ: লালসালু",
    "সহপাঠ: সিরাজউদ্দৌলা",
  ],
  "বাংলা ২য় পত্র": [
    "বাংলা উচ্চারণের নিয়ম",
    "বাংলা বানানের নিয়ম",
    "বাংলা ভাষার ব্যাকরণিক শব্দশ্রেণী",
    "বাংলা শব্দ গঠন: উপসর্গ ও সমাস",
    "বাক্য তত্ত্ব",
    "বাংলা ভাষার অপপ্রয়োগ ও শুদ্ধ প্রয়োগ",
    "পারিভাষিক শব্দ ও অনুবাদ",
    "দিনলিপি লিখন ও প্রতিবেদন রচনা",
    "বৈদ্যুতিন চিঠি ও আবেদনপত্র",
    "সারাংশ ও সারসংক্ষেপ",
    "ভাবসম্প্রসারণ",
    "সংলাপ ও ক্ষুদে গল্প রচনা",
    "প্রবন্ধ রচনা",
  ],
  "তথ্য ও যোগাযোগ প্রযুক্তি (ICT)": [
    "তথ্য ও যোগাযোগ প্রযুক্তি: বিশ্ব ও বাংলাদেশ প্রেক্ষিত",
    "কমিউনিকেশন সিস্টেমস ও নেটওয়ার্কিং",
    "সংখ্যা পদ্ধতি ও ডিজিটাল ডিভাইস",
    "ওয়েব ডিজাইন পরিচিতি এবং HTML",
    "প্রোগ্রামিং ভাষা",
    "ডাটাবেজ ম্যানেজমেন্ট সিস্টেম",
  ],
};

const SAMPLE_STUDENT_NAMES = [
  "Arif Hossain",
  "Nusrat Jahan",
  "Tahmid Rahman",
  "Sumaiya Akter",
  "Rafiul Islam",
  "Mehedi Hasan",
  "Fariha Khan",
  "Sajid Karim",
  "Lamia Chowdhury",
  "Tanvir Ahmed",
];

// Deterministic-ish mock question generator
function generateMockQuestions(opts: {
  subject: string;
  chapters: string[];
  count: number;
  difficulty: Difficulty;
}): MCQ[] {
  const { subject, chapters, count, difficulty } = opts;
  const arr: MCQ[] = [];
  const ch = chapters.length ? chapters : ["General"];
  for (let i = 0; i < count; i++) {
    const chapter = ch[i % ch.length];
    const correctIndex = i % 4;
    const options = [
      `${chapter} answer A`,
      `${chapter} answer B`,
      `${chapter} answer C`,
      `${chapter} answer D`,
    ];
    arr.push({
      id: `q-${Date.now()}-${i}`,
      question: `[${difficulty.toUpperCase()}] ${subject} • ${chapter} — Sample question ${i + 1}: Which of the following statements is correct?`,
      options,
      correctIndex,
    });
  }
  return arr;
}

function genRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return `ONUSHILON-${s}`;
}

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s.toString().padStart(2, "0")}s`;
}

// ───────────────────────── Page ─────────────────────────

function TeachersContentPage() {
  const [tab, setTab] = useState<"lecture" | "exam">("lecture");
  const [status, setStatus] = useState<RoomStatus>("idle");
  const [roomCode, setRoomCode] = useState<string>("");

  // form
  const [classLevel, setClassLevel] = useState<string>("");
  const [subject, setSubject] = useState<string>("");
  const [chapters, setChapters] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [totalQuestions, setTotalQuestions] = useState<number>(10);
  const [timeLimit, setTimeLimit] = useState<number>(20);
  const [generating, setGenerating] = useState(false);

  // questions
  const [questions, setQuestions] = useState<MCQ[]>([]);
  const [published, setPublished] = useState(false);
  const [copied, setCopied] = useState(false);

  // leaderboard
  const [students, setStudents] = useState<StudentEntry[]>([]);
  const simRef = useRef<number | null>(null);

  // reset chapters when subject changes
  useEffect(() => {
    setChapters([]);
  }, [subject]);

  const availableChapters = subject ? (CHAPTERS_BY_SUBJECT[subject] ?? []) : [];

  function openConfigurator() {
    setStatus("configuring");
    setQuestions([]);
    setPublished(false);
    setStudents([]);
    if (!roomCode) setRoomCode(genRoomCode());
  }

  function handleGenerate() {
    if (!subject || chapters.length === 0) {
      toast.error("Select a subject and at least one chapter");
      return;
    }
    setGenerating(true);
    setTimeout(() => {
      const qs = generateMockQuestions({
        subject,
        chapters,
        count: Math.max(1, Math.min(50, totalQuestions)),
        difficulty,
      });
      setQuestions(qs);
      setGenerating(false);
      if (!roomCode) setRoomCode(genRoomCode());
      toast.success(`অনুশীলন দিয়ে ${qs.length} টি প্রশ্ন তৈরি হয়েছে`);
    }, 1100);
  }

  function regenerateQuestion(id: string) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== id) return q;
        const chapter = chapters[Math.floor(Math.random() * Math.max(1, chapters.length))] ?? "General";
        const correctIndex = Math.floor(Math.random() * 4);
        return {
          ...q,
          question: `[${difficulty.toUpperCase()}] ${subject} • ${chapter} — Regenerated question: Which option is correct?`,
          options: [
            `${chapter} option A'`,
            `${chapter} option B'`,
            `${chapter} option C'`,
            `${chapter} option D'`,
          ],
          correctIndex,
        };
      }),
    );
    toast.success("প্রশ্ন পুনরায় তৈরি হয়েছে");
  }

  function editQuestion(id: string) {
    const q = questions.find((x) => x.id === id);
    if (!q) return;
    const next = window.prompt("প্রশ্ন এডিট করো", q.question);
    if (next === null) return;
    setQuestions((prev) => prev.map((x) => (x.id === id ? { ...x, question: next } : x)));
  }

  function copyCode() {
    if (!roomCode) return;
    navigator.clipboard.writeText(roomCode).then(() => {
      setCopied(true);
      toast.success("রুম কোড কপি হয়েছে");
      setTimeout(() => setCopied(false), 1500);
    });
  }

  function togglePublish() {
    if (!published) {
      if (questions.length === 0) {
        toast.error("পাবলিশ করার আগে প্রশ্ন তৈরি করো");
        return;
      }
      setPublished(true);
      setStatus("active_live");
      toast.success(`পরীক্ষা ${roomCode} এখন লাইভ`);
      startSimulation();
    } else {
      setPublished(false);
      stopSimulation();
      setStatus("completed");
      toast("পরীক্ষা শেষ। চূড়ান্ত ফলাফল সংরক্ষিত।", { icon: "🏆" });
    }
  }

  // ── live student simulation ──
  function startSimulation() {
    stopSimulation();
    // seed live students
    const seeded: StudentEntry[] = SAMPLE_STUDENT_NAMES.slice(0, 6).map((name, i) => ({
      id: `s-${i}-${Date.now()}`,
      studentId: `STU-${1000 + i}`,
      name,
      score: 0,
      total: questions.length,
      timeSec: 0,
      status: "live",
    }));
    setStudents(seeded);

    simRef.current = window.setInterval(() => {
      setStudents((prev) => {
        const next = prev.map((s) => {
          if (s.status === "submitted") return s;
          // auto-evaluate: random correct guess increments
          const gained = Math.random() < 0.55 ? 1 : 0;
          const newScore = Math.min(s.total, s.score + gained);
          const newTime = s.timeSec + 5;
          const shouldSubmit = newScore >= s.total || Math.random() < 0.08;
          return {
            ...s,
            score: newScore,
            timeSec: newTime,
            status: (shouldSubmit ? "submitted" : "live") as "submitted" | "live",
          };
        });
        // occasionally add a new student joining
        if (Math.random() < 0.25 && next.length < SAMPLE_STUDENT_NAMES.length) {
          const idx = next.length;
          next.push({
            id: `s-${idx}-${Date.now()}`,
            studentId: `STU-${1000 + idx}`,
            name: SAMPLE_STUDENT_NAMES[idx],
            score: 0,
            total: questions.length,
            timeSec: 0,
            status: "live",
          });
        }
        // when all submitted -> trigger completion
        if (next.length > 0 && next.every((s) => s.status === "submitted")) {
          stopSimulation();
          setPublished(false);
          setStatus("completed");
          toast.success("🏆 All students have submitted — exam complete!");
        }
        return next;
      });
    }, 1500);
  }

  function stopSimulation() {
    if (simRef.current) {
      window.clearInterval(simRef.current);
      simRef.current = null;
    }
  }

  useEffect(() => () => stopSimulation(), []);

  const ranked = useMemo(() => {
    return [...students].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.timeSec - b.timeSec;
    });
  }, [students]);

  const liveCount = students.filter((s) => s.status === "live").length;

  function exportCSV() {
    if (ranked.length === 0) {
      toast.error("No results to export");
      return;
    }
    const header = ["Rank", "Student Name", "Student ID", "Completed In", "Score", "Status"];
    const rows = ranked.map((s, i) => [
      String(i + 1),
      s.name,
      s.studentId,
      formatTime(s.timeSec),
      `${s.score}/${s.total}`,
      s.status,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${roomCode || "exam"}-results.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Result sheet exported");
  }

  return (
    <div className="min-h-screen bg-background pb-28">
      {/* Top header */}
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/dashboard"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold text-foreground sm:text-2xl">
                শিক্ষকের বিষয়বস্তু
              </h1>
              <p className="truncate text-[12px] text-muted-foreground sm:text-[13px]">
                স্বয়ংক্রিয় পরীক্ষা তৈরি ও লাইভ মূল্যায়ন কেন্দ্র
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            {tab === "exam" && (
              <Button
                onClick={openConfigurator}
                className="gap-1.5 bg-primary text-primary-foreground shadow-sm transition-all hover:bg-primary/90 hover:shadow-md hover:-translate-y-[1px]"
                size="sm"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">নতুন এক্সাম রুম তৈরি করো</span>
                <span className="sm:hidden">নতুন রুম</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
        <div className="mb-5 inline-flex rounded-xl border border-border bg-card p-1 shadow-sm">
          {([
            { id: "lecture", label: "লেকচার শিট", icon: BookOpen },
            { id: "exam", label: "এক্সাম রুম", icon: FileText },
          ] as const).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition-all",
                tab === id
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {tab === "lecture" ? (
          <LectureSheet subjects={SUBJECTS} chaptersBySubject={CHAPTERS_BY_SUBJECT} />
        ) : status === "idle" ? (
          <EmptyHero onStart={openConfigurator} />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[35%_minmax(0,1fr)]">
              <ConfigCard
                classLevel={classLevel}
                setClassLevel={setClassLevel}
                subject={subject}
                setSubject={setSubject}
                chapters={chapters}
                setChapters={setChapters}
                availableChapters={availableChapters}
                difficulty={difficulty}
                setDifficulty={setDifficulty}
                totalQuestions={totalQuestions}
                setTotalQuestions={setTotalQuestions}
                timeLimit={timeLimit}
                setTimeLimit={setTimeLimit}
                generating={generating}
                onGenerate={handleGenerate}
              />
              <PaperPreview
                questions={questions}
                roomCode={roomCode}
                published={published}
                copied={copied}
                onCopy={copyCode}
                onTogglePublish={togglePublish}
                onEdit={editQuestion}
                onRegenerate={regenerateQuestion}
                generating={generating}
              />
            </div>

            {(status === "active_live" || status === "completed") && (
              <LiveAnalytics
                ranked={ranked}
                liveCount={liveCount}
                onExport={exportCSV}
                roomCode={roomCode}
                completed={status === "completed"}
              />
            )}
          </>
        )}
      </main>
      <BottomNav />
    </div>
  );
}

// ───────────────────────── Empty hero ─────────────────────────

function EmptyHero({ onStart }: { onStart: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-border bg-card/40 px-6 py-20 text-center">
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary/60 text-primary-foreground shadow-lg">
        <Sparkles className="h-8 w-8" />
      </div>
      <h2 className="text-2xl font-bold text-foreground">তোমার প্রথম লাইভ এক্সাম রুম তৈরি করো</h2>
      <p className="mt-2 max-w-md text-[14px] text-muted-foreground">
        প্যারামিটার সেট করো, অনুশীলন দিয়ে স্বয়ংক্রিয়ভাবে প্রশ্ন তৈরি করো, তারপর একটি লাইভ রুম
        পাবলিশ করো যেখানে তোমার শিক্ষার্থীরা যোগ দিতে পারবে।
      </p>
      <Button onClick={onStart} className="mt-6 gap-2 shadow-sm hover:-translate-y-[1px]">
        <Plus className="h-4 w-4" />
        নতুন এক্সাম রুম তৈরি করো
      </Button>
    </div>
  );
}

// ───────────────────────── Configuration card ─────────────────────────

function ConfigCard(props: {
  classLevel: string;
  setClassLevel: (v: string) => void;
  subject: string;
  setSubject: (v: string) => void;
  chapters: string[];
  setChapters: (v: string[]) => void;
  availableChapters: string[];
  difficulty: Difficulty;
  setDifficulty: (v: Difficulty) => void;
  totalQuestions: number;
  setTotalQuestions: (v: number) => void;
  timeLimit: number;
  setTimeLimit: (v: number) => void;
  generating: boolean;
  onGenerate: () => void;
}) {
  const {
    classLevel,
    setClassLevel,
    subject,
    setSubject,
    chapters,
    setChapters,
    availableChapters,
    difficulty,
    setDifficulty,
    totalQuestions,
    setTotalQuestions,
    timeLimit,
    setTimeLimit,
    generating,
    onGenerate,
  } = props;

  return (
    <section className="h-fit rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <FileText className="h-4 w-4" />
        </span>
        <div>
          <h3 className="text-[15px] font-semibold text-foreground">পরীক্ষার কনফিগারেশন</h3>
          <p className="text-[12px] text-muted-foreground">তোমার পরীক্ষার প্যারামিটার নির্ধারণ করো</p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label className="text-[12px] font-medium text-foreground">শ্রেণী নির্বাচন করো</Label>
          <Select value={classLevel} onValueChange={setClassLevel}>
            <SelectTrigger>
              <SelectValue placeholder="শ্রেণী বেছে নাও" />
            </SelectTrigger>
            <SelectContent>
              {CLASSES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-[12px] font-medium text-foreground">বিষয় নির্বাচন করো</Label>
          <Select value={subject} onValueChange={setSubject}>
            <SelectTrigger>
              <SelectValue placeholder="বিষয় বেছে নাও" />
            </SelectTrigger>
            <SelectContent>
              {SUBJECTS.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-[12px] font-medium text-foreground">
            অধ্যায় নির্বাচন করো {chapters.length > 0 && (
              <span className="text-muted-foreground">— {chapters.length} টি নির্বাচিত</span>
            )}
          </Label>
          <MultiChapterSelect
            options={availableChapters}
            selected={chapters}
            onChange={setChapters}
            disabled={!subject}
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-[12px] font-medium text-foreground">কঠিনতা স্তর</Label>
          <div className="grid grid-cols-3 gap-2">
            {(["easy", "medium", "hard"] as Difficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={cn(
                  "rounded-lg border px-3 py-2 text-[12px] font-medium transition-all",
                  difficulty === d
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-border bg-background text-foreground hover:border-primary/40 hover:bg-accent",
                )}
              >
                {d === "easy" ? "সহজ" : d === "medium" ? "মাঝারি" : "কঠিন"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-[12px] font-medium text-foreground">মোট প্রশ্ন</Label>
            <Input
              type="number"
              min={1}
              max={50}
              value={totalQuestions}
              onChange={(e) => setTotalQuestions(Number(e.target.value) || 0)}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-[12px] font-medium text-foreground">সময়সীমা (মিনিট)</Label>
            <Input
              type="number"
              min={1}
              max={180}
              value={timeLimit}
              onChange={(e) => setTimeLimit(Number(e.target.value) || 0)}
            />
          </div>
        </div>

        <Button
          onClick={onGenerate}
          disabled={generating}
          className="w-full gap-2 shadow-sm transition-all hover:-translate-y-[1px]"
        >
          {generating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              তৈরি হচ্ছে…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              অনুশীলন দিয়ে প্রশ্ন তৈরি করো
            </>
          )}
        </Button>
      </div>
    </section>
  );
}

function MultiChapterSelect({
  options,
  selected,
  onChange,
  disabled,
}: {
  options: string[];
  selected: string[];
  onChange: (v: string[]) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function toggle(opt: string) {
    if (selected.includes(opt)) onChange(selected.filter((x) => x !== opt));
    else onChange([...selected, opt]);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex h-9 w-full items-center justify-between rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm transition-colors",
          "focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
        )}
      >
        <span className={cn("truncate", selected.length === 0 && "text-muted-foreground")}>
          {selected.length === 0
            ? disabled
              ? "Pick a subject first"
              : "Select chapters"
            : selected.join(", ")}
        </span>
        <ChevronDown className="h-4 w-4 opacity-50" />
      </button>
      {selected.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {selected.map((s) => (
            <span
              key={s}
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary"
            >
              {s}
              <button type="button" onClick={() => toggle(s)} className="hover:text-primary/70">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      {open && !disabled && (
        <div className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-md border border-border bg-popover p-1 shadow-md">
          {options.length === 0 ? (
            <p className="px-2 py-2 text-[12px] text-muted-foreground">No chapters available</p>
          ) : (
            options.map((opt) => {
              const checked = selected.includes(opt);
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => toggle(opt)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-sm transition-colors",
                    checked
                      ? "bg-accent text-accent-foreground"
                      : "hover:bg-accent hover:text-accent-foreground",
                  )}
                >
                  <span>{opt}</span>
                  {checked && <Check className="h-4 w-4 text-primary" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

// ───────────────────────── Paper preview ─────────────────────────

function PaperPreview(props: {
  questions: MCQ[];
  roomCode: string;
  published: boolean;
  copied: boolean;
  onCopy: () => void;
  onTogglePublish: () => void;
  onEdit: (id: string) => void;
  onRegenerate: (id: string) => void;
  generating: boolean;
}) {
  const {
    questions,
    roomCode,
    published,
    copied,
    onCopy,
    onTogglePublish,
    onEdit,
    onRegenerate,
    generating,
  } = props;

  return (
    <section className="flex h-fit min-h-[500px] flex-col rounded-2xl border border-border bg-card shadow-sm">
      {/* Sticky header */}
      <div className="sticky top-[64px] z-10 flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-border bg-card/95 px-5 py-3 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "inline-flex h-2 w-2 shrink-0 rounded-full",
              published ? "animate-pulse bg-emerald-500" : "bg-muted-foreground/40",
            )}
          />
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
              লাইভ এক্সাম রুম
            </p>
            <div className="flex items-center gap-1.5">
              <p className="truncate text-[14px] font-mono font-semibold text-foreground">
                {roomCode || "—"}
              </p>
              <button
                type="button"
                onClick={onCopy}
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                aria-label="কোড কপি করো"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>
        <Button
          onClick={onTogglePublish}
          variant={published ? "destructive" : "default"}
          size="sm"
          className="gap-1.5 shadow-sm"
          disabled={questions.length === 0 && !published}
        >
          {published ? (
            <>
              <Square className="h-3.5 w-3.5" />
              লাইভ এক্সাম বন্ধ করো
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" />
              পাবলিশ করে লাইভ শুরু করো
            </>
          )}
        </Button>
      </div>

      {/* Body */}
      <div className="flex-1 p-5">
        {generating ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Loader2 className="mb-3 h-8 w-8 animate-spin text-primary" />
            <p className="text-[14px] font-medium text-foreground">প্রশ্ন তৈরি হচ্ছে…</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              অনুশীলন তোমার পেপার তৈরি করছে
            </p>
          </div>
        ) : questions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <FileText className="h-7 w-7" />
            </div>
            <p className="max-w-sm text-[14px] text-muted-foreground">
              বাঁ পাশে পরীক্ষার বিস্তারিত কনফিগার করে প্রশ্নপত্র তৈরি করো।
            </p>
          </div>
        ) : (
          <div className="max-h-[70vh] space-y-3 overflow-auto pr-1">
            {questions.map((q, idx) => (
              <article
                key={q.id}
                className="group rounded-xl border border-border bg-background p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium leading-snug text-foreground">
                      <span className="mr-1.5 font-bold text-primary">{idx + 1}.</span>
                      {q.question}
                    </p>
                    <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {q.options.map((opt, i) => (
                        <div
                          key={i}
                          className={cn(
                            "flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-[12px]",
                            i === q.correctIndex
                              ? "border-emerald-400/50 bg-emerald-500/5 text-foreground"
                              : "border-border bg-card text-muted-foreground",
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                              i === q.correctIndex
                                ? "bg-emerald-500 text-white"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            {String.fromCharCode(65 + i)}
                          </span>
                          <span className="truncate">{opt}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      onClick={() => onEdit(q.id)}
                      className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                      title="Edit"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => onRegenerate(q.id)}
                      className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                      title="Regenerate"
                    >
                      <RefreshCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

// ───────────────────────── Live analytics ─────────────────────────

function LiveAnalytics({
  ranked,
  liveCount,
  onExport,
  roomCode,
  completed,
}: {
  ranked: StudentEntry[];
  liveCount: number;
  onExport: () => void;
  roomCode: string;
  completed: boolean;
}) {
  return (
    <section className="mt-6 rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Trophy className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-[15px] font-semibold text-foreground">
              {completed ? "চূড়ান্ত ফলাফল" : "রিয়েল-টাইম লাইভ অ্যানালিটিক্স ও ফলাফল"}
            </h3>
            <p className="text-[12px] text-muted-foreground">
              রুম <span className="font-mono">{roomCode}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-[12px]">
            <Users className="h-3.5 w-3.5 text-emerald-500" />
            <span className="text-muted-foreground">লাইভ:</span>
            <span className="font-semibold text-foreground">{liveCount}</span>
          </div>
          <Button onClick={onExport} size="sm" variant="outline" className="gap-1.5">
            <Download className="h-3.5 w-3.5" />
            CSV এক্সপোর্ট
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
              <th className="px-5 py-2.5 font-medium">র‍্যাঙ্ক</th>
              <th className="px-3 py-2.5 font-medium">শিক্ষার্থীর নাম</th>
              <th className="px-3 py-2.5 font-medium">স্টুডেন্ট আইডি</th>
              <th className="px-3 py-2.5 font-medium">সময় লেগেছে</th>
              <th className="px-3 py-2.5 font-medium">স্কোর</th>
              <th className="px-5 py-2.5 font-medium">স্ট্যাটাস</th>
            </tr>
          </thead>
          <tbody>
            {ranked.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-muted-foreground">
                  শিক্ষার্থীদের যোগ দেওয়ার অপেক্ষায়…
                </td>
              </tr>
            ) : (
              ranked.map((s, i) => (
                <tr
                  key={s.id}
                  className="border-b border-border/60 transition-colors hover:bg-accent/40"
                >
                  <td className="px-5 py-2.5">
                    <span
                      className={cn(
                        "inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold",
                        i === 0
                          ? "bg-amber-500 text-white"
                          : i === 1
                            ? "bg-slate-400 text-white"
                            : i === 2
                              ? "bg-orange-500 text-white"
                              : "bg-muted text-foreground",
                      )}
                    >
                      {i + 1}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-medium text-foreground">{s.name}</td>
                  <td className="px-3 py-2.5 font-mono text-muted-foreground">{s.studentId}</td>
                  <td className="px-3 py-2.5 text-muted-foreground">{formatTime(s.timeSec)}</td>
                  <td className="px-3 py-2.5 font-semibold text-foreground">
                    {s.score}/{s.total}
                  </td>
                  <td className="px-5 py-2.5">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
                        s.status === "live"
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          s.status === "live" ? "animate-pulse bg-emerald-500" : "bg-muted-foreground/60",
                        )}
                      />
                      {s.status === "live" ? "লাইভ" : "জমা দিয়েছে"}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
