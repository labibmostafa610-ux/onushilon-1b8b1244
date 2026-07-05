import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  FileText,
  Loader2,
  Printer,
  Radio,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { MathText } from "@/components/MathText";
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
import { generateOfflinePaper } from "@/lib/onushilon.functions";
import { isGeminiAbortError, useGeminiRequestGate } from "@/hooks/useGeminiRequestGate";

export const Route = createFileRoute("/teachers-content")({
  head: () => ({
    meta: [
      { title: "শিক্ষকের বিষয়বস্তু — অনুশীলন" },
      {
        name: "description",
        content:
          "শিক্ষকদের জন্য লেকচার শিট, অফলাইন প্রশ্নপত্র ও লাইভ এক্সাম রুমের প্রিমিয়াম টুলস।",
      },
    ],
  }),
  component: TeachersContentPage,
});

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
    "নিউটনিয়ান বলবিদ্যা",
    "কাজ, শক্তি ও ক্ষমতা",
    "মহাকর্ষ ও অভিকর্ষ",
    "পদার্থের গাঠনিক ধর্ম",
    "পর্যাবৃত্ত গতি",
    "তরঙ্গ",
    "আদর্শ গ্যাস ও গ্যাসের গতিধর্ম",
  ],
  "পদার্থবিজ্ঞান ২য় পত্র": [
    "তাপগতিবিদ্যা",
    "স্থির তড়িৎ",
    "চল তড়িৎ",
    "তড়িৎ প্রবাহের চৌম্বক ক্রিয়া ও চৌম্বকত্ব",
    "তাড়িতচৌম্বক আবেশ ও পরিবর্তী প্রবাহ",
    "জ্যামিতিক আলোকবিজ্ঞান",
    "ভৌত আলোকবিজ্ঞান",
    "আধুনিক পদার্থবিজ্ঞানের সূচনা",
    "পরমাণুর মডেল ও নিউক্লিয়ার পদার্থবিজ্ঞান",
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
    "ব্রায়োফাইটা ও টেরিডোফাইটা",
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
    "বঙ্গভাষা",
    "অপরিচিতা",
    "বিলাসী",
    "আমার পথ",
    "মাসি-পিসি",
    "বিড়াল",
    "আঠারো বছর বয়স",
    "তাহারেই পড়ে মনে",
    "ফেব্রুয়ারি ১৯৬৯",
    "সাম্যবাদী",
    "সেই অস্ত্র",
    "লালসালু",
    "সিরাজউদ্দৌলা",
    "রেইনকোট",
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
    "কমিউনিকেশন সিস্টেমস ও নেটওয়ার্কিং",
    "সংখ্যা পদ্ধতি ও ডিজিটাল ডিভাইস",
    "ওয়েব ডিজাইন পরিচিতি এবং HTML",
    "প্রোগ্রামিং ভাষা",
    "ডাটাবেজ ম্যানেজমেন্ট সিস্টেম",
  ],
};

const EXAM_TYPES = ["MCQ", "CQ (সৃজনশীল)", "MCQ + CQ মিশ্র", "মডেল টেস্ট"];
const QUESTION_COUNTS = [25, 50, 100] as const;

type View = "menu" | "lecture" | "paper" | "live";

function TeachersContentPage() {
  const [view, setView] = useState<View>("menu");

  const back = () => setView("menu");

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {view === "menu" ? (
              <Link
                to="/dashboard"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                aria-label="Back to dashboard"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={back}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                aria-label="Back to teachers menu"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold text-foreground sm:text-2xl">
                {view === "menu" && "শিক্ষকের বিষয়বস্তু"}
                {view === "lecture" && "লেকচার শিট"}
                {view === "paper" && "অফলাইন প্রশ্নপত্র তৈরি"}
                {view === "live" && "লাইভ এক্সাম রুম"}
              </h1>
              <p className="truncate text-[12px] text-muted-foreground sm:text-[13px]">
                {view === "menu" && "প্রিমিয়াম টিচিং টুলস — এক ট্যাপে"}
                {view === "lecture" && "অধ্যায়ভিত্তিক প্রিমিয়াম সিট"}
                {view === "paper" && "কাস্টম প্রশ্নপত্র — PDF রেডি"}
                {view === "live" && "রিয়েল-টাইম এক্সাম মনিটরিং"}
              </p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        {view === "menu" && <MenuGrid onSelect={setView} />}
        {view === "lecture" && (
          <LectureSheet
            subjects={SUBJECTS}
            chaptersBySubject={CHAPTERS_BY_SUBJECT}
          />
        )}
        {view === "paper" && (
          <OfflinePaperMaker
            subjects={SUBJECTS}
            chaptersBySubject={CHAPTERS_BY_SUBJECT}
          />
        )}
        {view === "live" && <LiveExamRoom />}
      </main>
      <BottomNav />
    </div>
  );
}

// ───────────────────────── Menu Grid ─────────────────────────

type MenuTone = {
  bg: string;
  ring: string;
  iconBg: string;
  iconColor: string;
  accent: string;
};

const TONES: Record<"green" | "blue" | "purple", MenuTone> = {
  green: {
    bg: "linear-gradient(135deg, #ecfdf5 0%, #d1fae5 60%, #a7f3d0 100%)",
    ring: "rgba(16,185,129,0.45)",
    iconBg: "linear-gradient(135deg, #10b981, #059669)",
    iconColor: "#ffffff",
    accent: "#047857",
  },
  blue: {
    bg: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 60%, #bfdbfe 100%)",
    ring: "rgba(37,99,235,0.45)",
    iconBg: "linear-gradient(135deg, #3b82f6, #1d4ed8)",
    iconColor: "#ffffff",
    accent: "#1d4ed8",
  },
  purple: {
    bg: "linear-gradient(135deg, #faf5ff 0%, #ede9fe 60%, #ddd6fe 100%)",
    ring: "rgba(124,58,237,0.45)",
    iconBg: "linear-gradient(135deg, #8b5cf6, #6d28d9)",
    iconColor: "#ffffff",
    accent: "#6d28d9",
  },
};

function MenuGrid({ onSelect }: { onSelect: (v: View) => void }) {
  const items: Array<{
    key: View;
    title: string;
    subtitle: string;
    icon: typeof BookOpen;
    tone: MenuTone;
    badge: string;
  }> = [
    {
      key: "lecture",
      title: "লেকচার শিট",
      subtitle:
        "অধ্যায়ভিত্তিক কনসেপ্ট, ইমপর্টেন্স স্টার রেটিং, গ্রাফ এবং প্র্যাকটিস পার্ট",
      icon: BookOpen,
      tone: TONES.green,
      badge: "প্রিমিয়াম",
    },
    {
      key: "paper",
      title: "অফলাইন প্রশ্নপত্র তৈরি",
      subtitle:
        "অফলাইন পরীক্ষার জন্য কাস্টমাইজড প্রশ্নপত্র তৈরি ও পিডিএফ ডাউনলোড",
      icon: Printer,
      tone: TONES.blue,
      badge: "PDF রেডি",
    },
    {
      key: "live",
      title: "লাইভ এক্সাম রুম",
      subtitle:
        "শিক্ষার্থীদের জন্য রিয়েল-টাইম লাইভ এক্সাম সেটআপ এবং লাইভ মনিটরিং",
      icon: Radio,
      tone: TONES.purple,
      badge: "লাইভ",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(({ key, title, subtitle, icon: Icon, tone, badge }) => (
        <button
          key={key}
          type="button"
          onClick={() => onSelect(key)}
          className="group relative overflow-hidden rounded-2xl p-5 text-left shadow-[0_10px_30px_-18px_rgba(15,23,42,0.45)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_20px_50px_-20px_rgba(15,23,42,0.55)] focus-visible:outline-none focus-visible:ring-2"
          style={{
            background: tone.bg,
            border: `1.5px solid ${tone.ring}`,
            color: "#0a0a0a",
          }}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-30 blur-2xl"
            style={{ background: tone.iconBg }}
          />
          <div className="relative flex items-start justify-between gap-3">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-md"
              style={{ background: tone.iconBg }}
            >
              <Icon className="h-6 w-6" style={{ color: tone.iconColor }} strokeWidth={2.4} />
            </span>
            <span
              className="rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide"
              style={{
                background: "rgba(255,255,255,0.7)",
                color: tone.accent,
                border: `1px solid ${tone.ring}`,
              }}
            >
              {badge}
            </span>
          </div>

          <div className="relative mt-4">
            <h3
              className="text-[18px] font-extrabold leading-tight"
              style={{ color: "#0a0a0a" }}
            >
              {title}
            </h3>
            <p
              className="mt-1.5 text-[13px] font-medium leading-snug"
              style={{ color: "#1f2937" }}
            >
              {subtitle}
            </p>
          </div>

          <div
            className="relative mt-5 flex items-center justify-between border-t pt-3 text-[12px] font-semibold"
            style={{ borderColor: tone.ring, color: tone.accent }}
          >
            <span>খুলুন</span>
            <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </div>
        </button>
      ))}
    </div>
  );
}

// ───────────────────────── Offline Paper Maker ─────────────────────────

type MCQ = { question: string; options: string[]; correctIndex: number };

function splitSubjectPaper(label: string): { subject: string; paper?: string } {
  // Labels like "পদার্থবিজ্ঞান ১ম পত্র" → subject + paper.
  const m = label.match(/^(.*?)\s+(১ম পত্র|২য় পত্র|1st Paper|2nd Paper)$/);
  if (m) return { subject: m[1].trim(), paper: m[2].trim() };
  return { subject: label.trim() };
}

function OfflinePaperMaker({
  subjects,
  chaptersBySubject,
}: {
  subjects: string[];
  chaptersBySubject: Record<string, string[]>;
}) {
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [count, setCount] = useState<25 | 50 | 100>(50);
  const [title, setTitle] = useState("");
  const [examType, setExamType] = useState(EXAM_TYPES[0]);
  const [loading, setLoading] = useState(false);
  const [paper, setPaper] = useState<MCQ[] | null>(null);

  const fetchPaper = useServerFn(generateOfflinePaper);
  const runGeminiRequest = useGeminiRequestGate();
  const chapters = subject ? (chaptersBySubject[subject] ?? []) : [];

  async function onGenerate() {
    if (!subject || !chapter) {
      toast.error("বিষয় ও অধ্যায় নির্বাচন করো");
      return;
    }
    if (!title.trim()) {
      toast.error("পরীক্ষার শিরোনাম দাও");
      return;
    }
    setLoading(true);
    setPaper(null);
    const tId = toast.loading(`${count} টি প্রশ্ন তৈরি হচ্ছে — কিছুক্ষণ অপেক্ষা করো…`);
    try {
      const { subject: subjectName, paper: paperName } = splitSubjectPaper(subject);
      const chapterId = `offline-paper:${subjectName}:${paperName ?? ""}:${chapter}`;
      const items = await runGeminiRequest(chapterId, (signal) =>
        fetchPaper({ data: { subject: subjectName, paper: paperName, chapter, count, chapterId }, signal }),
      );
      if (!items.length) {
        throw new Error("কোনো প্রশ্ন পাওয়া যায়নি");
      }
      const mapped: MCQ[] = items.map((q) => {
        const ci = Math.max(0, q.options.findIndex((o) => o.trim() === q.correctAnswer.trim()));
        return {
          question: q.question,
          options: q.options,
          correctIndex: ci >= 0 ? ci : 0,
        };
      });
      setPaper(mapped);
      toast.success(`${mapped.length} টি প্রশ্নের প্রশ্নপত্র তৈরি হয়েছে`, { id: tId });
    } catch (err: any) {
      if (isGeminiAbortError(err)) return;
      toast.error(err?.message ?? "প্রশ্নপত্র তৈরি করা যায়নি", { id: tId });
    } finally {
      setLoading(false);
    }
  }

  function downloadPDF() {
    if (!paper) return;
    const win = window.open("", "_blank", "width=900,height=1000");
    if (!win) {
      toast.error("পপ-আপ ব্লক করা — অনুমতি দাও");
      return;
    }
    const itemsHtml = paper
      .map(
        (q, i) => `
        <div class="q">
          <p class="qt"><b>${i + 1}.</b> ${escapeHtml(q.question)}</p>
          <ol class="opts">
            ${q.options.map((o) => `<li>${escapeHtml(o)}</li>`).join("")}
          </ol>
        </div>`,
      )
      .join("");
    const keyHtml = paper
      .map(
        (q, i) =>
          `<span class="key"><b>${i + 1}.</b> ${"কখগঘ"[q.correctIndex]}</span>`,
      )
      .join(" ");
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
  @page { size: A4; margin: 16mm 14mm; }
  body { font-family: 'SolaimanLipi','Hind Siliguri',system-ui,sans-serif; color:#111; font-size:12pt; line-height:1.55; }
  .hd { text-align:center; border-bottom:2px solid #111; padding-bottom:10px; margin-bottom:14px; }
  .hd h1 { margin:0; font-size:18pt; }
  .meta { display:flex; justify-content:space-between; font-size:11pt; margin-top:6px; color:#333; }
  .q { margin:10px 0; page-break-inside:avoid; }
  .qt { margin:0 0 4px; }
  .opts { margin:0 0 0 24px; padding:0; list-style-type:bengali; }
  .opts li { margin:2px 0; }
  .answer-key { margin-top:24px; padding-top:10px; border-top:1.5px dashed #555; }
  .answer-key h2 { font-size:14pt; margin:0 0 8px; }
  .key { display:inline-block; margin:2px 10px 2px 0; font-size:11pt; }
</style></head><body>
  <div class="hd">
    <h1>${escapeHtml(title)}</h1>
    <div class="meta">
      <span><b>বিষয়:</b> ${escapeHtml(subject)}</span>
      <span><b>অধ্যায়:</b> ${escapeHtml(chapter)}</span>
      <span><b>ধরন:</b> ${escapeHtml(examType)}</span>
      <span><b>মোট প্রশ্ন:</b> ${paper.length}</span>
    </div>
  </div>
  ${itemsHtml}
  <div class="answer-key">
    <h2>উত্তরমালা</h2>
    <div>${keyHtml}</div>
  </div>
  <script>window.onload=()=>{setTimeout(()=>window.print(),300);}</script>
</body></html>`);
    win.document.close();
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
            <Printer className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-[15px] font-extrabold text-foreground">
              অফলাইন প্রশ্নপত্র তৈরি
            </h3>
            <p className="text-[12px] font-medium text-foreground/70">
              শুধু অফলাইন প্রিন্টের জন্য — প্রিভিউ দেখো এবং A4 PDF ডাউনলোড
              করো
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-[12px] font-semibold text-foreground">
              বিষয়
            </Label>
            <Select
              value={subject}
              onValueChange={(v) => {
                setSubject(v);
                setChapter("");
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="বিষয় বেছে নাও" />
              </SelectTrigger>
              <SelectContent>
                {subjects.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-[12px] font-semibold text-foreground">
              অধ্যায়
            </Label>
            <Select value={chapter} onValueChange={setChapter} disabled={!subject}>
              <SelectTrigger>
                <SelectValue
                  placeholder={subject ? "অধ্যায় বেছে নাও" : "আগে বিষয়"}
                />
              </SelectTrigger>
              <SelectContent>
                {chapters.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-[12px] font-semibold text-foreground">
              মোট প্রশ্ন
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {QUESTION_COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCount(n)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-[13px] font-bold transition-all",
                    count === n
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-background text-foreground hover:border-primary/40 hover:bg-accent",
                  )}
                >
                  {n} টি
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-[12px] font-semibold text-foreground">
              পরীক্ষার শিরোনাম
            </Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="যেমন: এইচএসসি প্রথম সাময়িক পরীক্ষা ২০২৬"
              className="text-foreground placeholder:text-muted-foreground"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-[12px] font-semibold text-foreground">
              পরীক্ষার ধরন
            </Label>
            <Select value={examType} onValueChange={setExamType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXAM_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button
          onClick={onGenerate}
          disabled={loading}
          className="mt-5 w-full gap-2 shadow-sm hover:-translate-y-[1px]"
          size="lg"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              প্রশ্নপত্র তৈরি হচ্ছে…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              প্রশ্নপত্র তৈরি করুন
            </>
          )}
        </Button>
      </section>

      {paper && (
        <section className="rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="h-4 w-4 text-primary shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wide text-foreground/70">
                  প্রিভিউ — অফলাইন প্রশ্নপত্র
                </p>
                <p className="truncate text-[14px] font-bold text-foreground">
                  {title || "শিরোনামহীন"} • {paper.length} টি প্রশ্ন
                </p>
              </div>
            </div>
            <Button onClick={downloadPDF} size="sm" variant="outline" className="gap-1.5">
              <Printer className="h-4 w-4" />
              PDF ডাউনলোড
            </Button>
          </div>

          <div className="max-h-[60vh] overflow-y-auto px-5 py-5 sm:px-8">
            <div className="mx-auto max-w-3xl">
              <div className="mb-4 border-b border-border pb-3 text-center">
                <h4 className="text-lg font-extrabold text-foreground">
                  {title || "শিরোনামহীন"}
                </h4>
                <p className="mt-1 text-[12px] font-medium text-foreground/70">
                  {subject} • {chapter} • {examType}
                </p>
              </div>
              <ol className="space-y-3">
                {paper.slice(0, 10).map((q, i) => (
                  <li key={i} className="text-[13.5px] text-foreground">
                    <div className="font-semibold flex gap-1">
                      <span>{i + 1}.</span>
                      <MathText className="flex-1">{q.question}</MathText>
                    </div>
                    <ul className="ml-5 mt-1 grid grid-cols-1 gap-0.5 sm:grid-cols-2">
                      {q.options.map((o, j) => (
                        <li key={j} className="text-foreground/80 flex gap-1">
                          <span>({"কখগঘ"[j]})</span>
                          <MathText className="flex-1">{o}</MathText>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
              {paper.length > 10 && (
                <p className="mt-4 text-center text-[12px] font-medium text-foreground/70">
                  …এবং আরও {paper.length - 10} টি প্রশ্ন। সম্পূর্ণ প্রশ্নপত্র
                  PDF-এ পাবে।
                </p>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

// ───────────────────────── Live Exam Room ─────────────────────────

function LiveExamRoom() {
  const [examName, setExamName] = useState("");
  const [subject, setSubject] = useState("");
  const [duration, setDuration] = useState("60");
  const [started, setStarted] = useState(false);
  const [roomCode] = useState(
    () =>
      "ONUSHILON-" +
      Array.from({ length: 4 }, () => {
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        return chars[Math.floor(Math.random() * chars.length)];
      }).join(""),
  );

  function start() {
    if (!examName.trim() || !subject) {
      toast.error("পরীক্ষার নাম ও বিষয় দাও");
      return;
    }
    setStarted(true);
    toast.success("লাইভ এক্সাম রুম চালু হয়েছে");
  }

  return (
    <div className="space-y-5">
      <section
        className="rounded-2xl p-5 shadow-sm"
        style={{
          background:
            "linear-gradient(135deg, #faf5ff 0%, #f3e8ff 60%, #e9d5ff 100%)",
          border: "1.5px solid rgba(124,58,237,0.35)",
          color: "#0a0a0a",
        }}
      >
        <div className="mb-4 flex items-center gap-3">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-xl shadow-md"
            style={{ background: "linear-gradient(135deg,#8b5cf6,#6d28d9)" }}
          >
            <Video className="h-5 w-5 text-white" />
          </span>
          <div>
            <h3 className="text-[16px] font-extrabold" style={{ color: "#0a0a0a" }}>
              লাইভ এক্সাম রুম সেটআপ
            </h3>
            <p className="text-[12px] font-medium" style={{ color: "#1f2937" }}>
              রিয়েল-টাইম মনিটরিং সহ লাইভ ক্লাস পরীক্ষা
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-[12px] font-semibold" style={{ color: "#0a0a0a" }}>
              পরীক্ষার নাম
            </Label>
            <Input
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              placeholder="যেমন: সাপ্তাহিক লাইভ এক্সাম ০৫"
              className="bg-white text-foreground placeholder:text-muted-foreground"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-[12px] font-semibold" style={{ color: "#0a0a0a" }}>
              বিষয়
            </Label>
            <Select value={subject} onValueChange={setSubject}>
              <SelectTrigger className="bg-white">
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
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-[12px] font-semibold" style={{ color: "#0a0a0a" }}>
              সময়সীমা (মিনিট)
            </Label>
            <div className="grid grid-cols-4 gap-2">
              {["30", "45", "60", "90"].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDuration(d)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-[13px] font-bold transition-all",
                    duration === d
                      ? "border-purple-600 bg-purple-600 text-white shadow-sm"
                      : "border-purple-200 bg-white text-foreground hover:bg-purple-50",
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        <Button
          onClick={start}
          className="mt-5 w-full gap-2 shadow-sm"
          size="lg"
          style={{
            background: "linear-gradient(135deg,#8b5cf6,#6d28d9)",
            color: "#ffffff",
          }}
        >
          <Radio className="h-4 w-4" />
          {started ? "রুম চলছে — নতুন সেশন শুরু করো" : "লাইভ রুম শুরু করো"}
        </Button>
      </section>

      {started && (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-foreground/70">
                রুম কোড
              </p>
              <p className="font-mono text-2xl font-extrabold tracking-[0.25em] text-foreground">
                {roomCode}
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1.5 text-[12px] font-bold text-emerald-700">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              লাইভ
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            {[
              { label: "যোগ দিয়েছে", value: "0", icon: Users },
              { label: "সময়সীমা", value: `${duration} মি`, icon: Sparkles },
              { label: "অবস্থা", value: "চালু", icon: Radio },
            ].map(({ label, value, icon: I }) => (
              <div
                key={label}
                className="rounded-xl border border-border bg-background p-3"
              >
                <I className="mx-auto h-4 w-4 text-primary" />
                <p className="mt-1 text-[11px] font-semibold text-foreground/70">
                  {label}
                </p>
                <p className="text-[15px] font-extrabold text-foreground">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-4 rounded-lg border border-dashed border-border bg-muted/40 p-3 text-center text-[12px] font-medium text-foreground/80">
            শিক্ষার্থীদের রুম কোড <b>{roomCode}</b> দিয়ে যোগ দিতে বলো। লাইভ
            মনিটরিং ড্যাশবোর্ড এখানে আপডেট হবে।
          </p>
        </section>
      )}
    </div>
  );
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
