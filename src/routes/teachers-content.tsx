import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowLeft,
  FileText,
  Loader2,
  Printer,
  Sparkles,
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
        content:
          "শিক্ষকদের জন্য লেকচার শিট ও অফলাইন প্রশ্নপত্র তৈরির প্রিমিয়াম টুলস।",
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
    "কমিউনিকেশন সিস্টেমস ও নেটওয়ার্কিং",
    "সংখ্যা পদ্ধতি ও ডিজিটাল ডিভাইস",
    "ওয়েব ডিজাইন পরিচিতি এবং HTML",
    "প্রোগ্রামিং ভাষা",
    "ডাটাবেজ ম্যানেজমেন্ট সিস্টেম",
  ],
};

const EXAM_TYPES = ["MCQ", "CQ (সৃজনশীল)", "MCQ + CQ মিশ্র", "মডেল টেস্ট"];
const QUESTION_COUNTS = [25, 50, 100] as const;

function TeachersContentPage() {
  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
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
                লেকচার শিট ও অফলাইন প্রশ্নপত্র — এক পাতায় সবকিছু
              </p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-6">
        {/* Segment 1: Lecture Sheets */}
        <section aria-labelledby="seg-lecture">
          <div className="mb-3 flex items-center gap-2">
            <span className="inline-flex h-6 items-center rounded-full bg-primary/10 px-2.5 text-[11px] font-bold uppercase tracking-wide text-primary">
              ১
            </span>
            <h2
              id="seg-lecture"
              className="text-[17px] font-bold text-foreground"
            >
              লেকচার শিট
            </h2>
          </div>
          <LectureSheet
            subjects={SUBJECTS}
            chaptersBySubject={CHAPTERS_BY_SUBJECT}
          />
        </section>

        {/* Segment 2: Offline Question Paper Maker */}
        <section aria-labelledby="seg-paper">
          <div className="mb-3 flex items-center gap-2">
            <span className="inline-flex h-6 items-center rounded-full bg-primary/10 px-2.5 text-[11px] font-bold uppercase tracking-wide text-primary">
              ২
            </span>
            <h2 id="seg-paper" className="text-[17px] font-bold text-foreground">
              অফলাইন প্রশ্নপত্র তৈরি
            </h2>
          </div>
          <OfflinePaperMaker
            subjects={SUBJECTS}
            chaptersBySubject={CHAPTERS_BY_SUBJECT}
          />
        </section>
      </main>
      <BottomNav />
    </div>
  );
}

// ───────────────────────── Offline Paper Maker ─────────────────────────

type MCQ = { question: string; options: string[]; correctIndex: number };

function generateMockMCQs(subject: string, chapter: string, count: number): MCQ[] {
  const arr: MCQ[] = [];
  for (let i = 0; i < count; i++) {
    arr.push({
      question: `${subject} • ${chapter} — প্রশ্ন ${i + 1}: নিচের কোনটি সঠিক?`,
      options: [
        `${chapter} বিকল্প ক`,
        `${chapter} বিকল্প খ`,
        `${chapter} বিকল্প গ`,
        `${chapter} বিকল্প ঘ`,
      ],
      correctIndex: i % 4,
    });
  }
  return arr;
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

  const chapters = subject ? (chaptersBySubject[subject] ?? []) : [];

  function onGenerate() {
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
    setTimeout(() => {
      setPaper(generateMockMCQs(subject, chapter, count));
      setLoading(false);
      toast.success(`${count} টি প্রশ্নের প্রশ্নপত্র তৈরি হয়েছে`);
    }, 700);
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
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Printer className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-[15px] font-semibold text-foreground">
              অফলাইন প্রশ্নপত্র তৈরি
            </h3>
            <p className="text-[12px] text-muted-foreground">
              শুধু অফলাইন প্রিন্টের জন্য — প্রিভিউ দেখো এবং A4 PDF ডাউনলোড
              করো
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-[12px] font-medium text-foreground">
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
            <Label className="text-[12px] font-medium text-foreground">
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
            <Label className="text-[12px] font-medium text-foreground">
              মোট প্রশ্ন
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {QUESTION_COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCount(n)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-[13px] font-semibold transition-all",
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
            <Label className="text-[12px] font-medium text-foreground">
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
            <Label className="text-[12px] font-medium text-foreground">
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
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  প্রিভিউ — অফলাইন প্রশ্নপত্র
                </p>
                <p className="truncate text-[14px] font-semibold text-foreground">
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
                <h4 className="text-lg font-bold text-foreground">
                  {title || "শিরোনামহীন"}
                </h4>
                <p className="mt-1 text-[12px] text-muted-foreground">
                  {subject} • {chapter} • {examType}
                </p>
              </div>
              <ol className="space-y-3">
                {paper.slice(0, 10).map((q, i) => (
                  <li key={i} className="text-[13.5px] text-foreground">
                    <p className="font-medium">
                      {i + 1}. {q.question}
                    </p>
                    <ul className="ml-5 mt-1 grid grid-cols-1 gap-0.5 sm:grid-cols-2">
                      {q.options.map((o, j) => (
                        <li key={j} className="text-muted-foreground">
                          ({"কখগঘ"[j]}) {o}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
              {paper.length > 10 && (
                <p className="mt-4 text-center text-[12px] text-muted-foreground">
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

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
