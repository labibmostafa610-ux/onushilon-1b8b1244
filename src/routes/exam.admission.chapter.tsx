import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { PageShell } from "@/components/PageShell";
import { PageTransition } from "@/components/PageTransition";
import { RequireAuth } from "@/components/RequireAuth";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ArrowLeft, BookOpen, Play, AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { getAdmissionChapters } from "@/data/admissionCatalog";
import {
  generateAdmissionChapterPractice,
  PRACTICE_SUBJECTS,
  type AdmissionType,
} from "@/lib/onushilon.functions";
import { saveExam } from "@/lib/examSession";
import type { MCQ } from "@/data/mockTestData";
import { isGeminiAbortError, useGeminiRequestGate } from "@/hooks/useGeminiRequestGate";

interface SearchParams { type: AdmissionType; subject: string }

const ADMISSION_LABEL: Record<AdmissionType, string> = {
  varsity: "ভার্সিটি",
  engineering: "ইঞ্জিনিয়ারিং",
  medical: "মেডিকেল",
};

const PER_CHAPTER = 15;

export const Route = createFileRoute("/exam/admission/chapter")({
  validateSearch: (search: Record<string, unknown>): SearchParams => {
    const t = String(search.type ?? "varsity");
    const type: AdmissionType =
      t === "medical" || t === "engineering" ? t : "varsity";
    return { type, subject: String(search.subject ?? "") };
  },
  head: () => ({
    meta: [
      { title: "অ্যাডমিশন প্র্যাকটিস — অধ্যায় নির্বাচন" },
      { name: "description", content: "অ্যাডমিশন প্র্যাকটিসের জন্য এক বা একাধিক অধ্যায় বেছে নাও।" },
      { property: "og:title", content: "অ্যাডমিশন প্র্যাকটিস — অধ্যায় নির্বাচন" },
      { property: "og:description", content: "সাবজেক্ট ও অধ্যায় বেছে নিয়ে অ্যাডমিশন স্ট্যান্ডার্ড প্র্যাকটিস দাও।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <AdmissionChapterPage />
    </RequireAuth>
  ),
});

function AdmissionChapterPage() {
  const { type, subject } = Route.useSearch();
  const navigate = useNavigate();
  const [picked, setPicked] = useState<string[]>([]);
  const [starting, setStarting] = useState(false);
  const fetchChapterPractice = useServerFn(generateAdmissionChapterPractice);
  const runGeminiRequest = useGeminiRequestGate();

  const catalog = useMemo(() => getAdmissionChapters(subject), [subject]);
  const valid = PRACTICE_SUBJECTS[type]?.includes(subject) && catalog.chapters.length > 0;

  if (!valid) {
    return (
      <PageShell title="অ্যাডমিশন প্র্যাকটিস">
        <PageTransition>
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-destructive" />
            <p className="text-[15px] text-foreground">এই সাবজেক্টের অধ্যায় তালিকা পাওয়া যায়নি।</p>
            <Link to="/exam" className="mt-4 inline-block rounded-full bg-brand px-5 py-2 text-[14px] font-semibold text-brand-foreground">
              পরীক্ষা কেন্দ্রে ফেরো
            </Link>
          </div>
        </PageTransition>
      </PageShell>
    );
  }

  const allIds = catalog.chapters.map((c) => c.id);
  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const chosen = catalog.chapters.filter((c) => picked.includes(c.id));
  const totalQuestions = chosen.length * PER_CHAPTER;

  async function handleStart() {
    if (chosen.length === 0 || starting) return;
    if (chosen.length > 12) {
      toast.error("সর্বোচ্চ ১২টি অধ্যায় একসাথে বেছে নেওয়া যাবে।");
      return;
    }
    setStarting(true);
    const tId = toast.loading(`${subject} — ${chosen.length}টি অধ্যায়ের প্রশ্ন আনা হচ্ছে…`);
    try {
      const key = `adm-chapter:${type}:${subject}:${[...picked].sort().join("|")}`;
      const qs = await runGeminiRequest(key, (signal) =>
        fetchChapterPractice({
          data: {
            admissionType: type,
            subject,
            chapters: chosen.map((c) => ({ id: c.id, name: c.name })),
            perChapter: PER_CHAPTER,
          },
          signal,
        }),
      );
      if (!qs?.length) throw new Error("কোনো প্রশ্ন পাওয়া যায়নি");
      const questions: MCQ[] = qs.map((q, i) => {
        const idx = Math.max(0, q.options.findIndex((o) => o.trim() === q.correctAnswer.trim()));
        return {
          id: `adm-${type}-${subject}-${i + 1}`,
          question: q.question,
          options: [
            q.options[0] ?? "",
            q.options[1] ?? "",
            q.options[2] ?? "",
            q.options[3] ?? "",
          ] as [string, string, string, string],
          correctIndex: Math.min(3, idx) as 0 | 1 | 2 | 3,
          explanation: q.explanation ?? "",
        };
      });
      saveExam({
        subjectId: `adm-${type}-${subject}`,
        subjectName: subject,
        paperId: "practice",
        paperName: `${ADMISSION_LABEL[type]} প্র্যাকটিস`,
        chapterIds: picked,
        chapterNames: chosen.map((c) => c.name),
        questions,
        answers: {},
        startedAt: Date.now(),
        durationSec: questions.length * 60,
      });
      toast.success("পরীক্ষা শুরু হচ্ছে…", { id: tId });
      navigate({ to: "/exam/run" });
    } catch (err: any) {
      if (isGeminiAbortError(err)) return;
      toast.error(err?.message ?? "প্রশ্ন আনতে সমস্যা হয়েছে", { id: tId });
    } finally {
      setStarting(false);
    }
  }

  return (
    <PageShell title={subject}>
      <PageTransition>
        <div className="mb-4 flex items-center gap-2">
          <Link
            to="/exam"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
            aria-label="ফেরত"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <p className="truncate text-[15px] text-muted-foreground">ধাপ ২ — অধ্যায় বেছে নাও</p>
        </div>

        <div
          className="mb-5 rounded-2xl border-2 bg-card p-4"
          style={{ borderColor: `color-mix(in oklab, ${catalog.color} 40%, transparent)` }}
        >
          <div className="flex items-start gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{ background: `color-mix(in oklab, ${catalog.color} 18%, transparent)`, color: catalog.color }}
            >
              <BookOpen className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[16px] font-bold leading-tight text-foreground">{subject}</p>
                <span
                  className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                  style={{ background: `color-mix(in oklab, ${catalog.color} 22%, transparent)`, color: catalog.color }}
                >
                  {ADMISSION_LABEL[type]}
                </span>
              </div>
              <p className="mt-1 text-[14px] text-muted-foreground">
                প্রতি অধ্যায়ে <span className="font-semibold text-foreground">{PER_CHAPTER}</span>টি প্রশ্ন · একসাথে একাধিক অধ্যায় নেওয়া যাবে
              </p>
              {chosen.length > 0 && (
                <p className="mt-1 text-[13px] text-muted-foreground">
                  মোট <span className="font-semibold text-foreground">{totalQuestions}</span>টি প্রশ্ন · {totalQuestions} মিনিট
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[18px] font-bold text-foreground">অধ্যায়সমূহ</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPicked(allIds.slice(0, 12))}
              className="rounded-full border border-border bg-card px-3 py-1 text-[12px] font-medium text-foreground hover:bg-accent/40"
            >
              প্রথম ১২
            </button>
            <button
              type="button"
              onClick={() => setPicked([])}
              className="rounded-full border border-border bg-card px-3 py-1 text-[12px] font-medium text-muted-foreground hover:bg-accent/40"
            >
              মুছো
            </button>
          </div>
        </div>

        <div className="space-y-2.5 pb-28">
          {catalog.chapters.map((c, idx) => {
            const checked = picked.includes(c.id);
            return (
              <Label
                key={c.id}
                htmlFor={`a-${c.id}`}
                className={
                  "flex cursor-pointer items-center gap-3 rounded-xl border-2 p-4 transition-colors " +
                  (checked ? "border-brand bg-accent/40" : "border-border bg-card hover:bg-accent/20")
                }
              >
                <Checkbox id={`a-${c.id}`} checked={checked} onCheckedChange={() => toggle(c.id)} />
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-[13px] font-bold text-foreground">
                  {idx + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold leading-tight text-foreground">{c.name}</span>
                  <span className="mt-0.5 block text-[12px] text-muted-foreground">{c.paperName}</span>
                </span>
              </Label>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleStart}
          disabled={picked.length === 0 || starting}
          className="fixed inset-x-0 bottom-20 z-30 mx-auto flex max-w-md items-center justify-center gap-2 rounded-full bg-brand px-6 py-3.5 text-[16px] font-semibold text-brand-foreground shadow-lg transition-all disabled:cursor-not-allowed disabled:opacity-40"
          style={{ width: "calc(100% - 2.5rem)" }}
        >
          {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          {starting ? "প্রশ্ন তৈরি হচ্ছে…" : `পরীক্ষা শুরু করো (${picked.length})`}
        </button>
      </PageTransition>
    </PageShell>
  );
}
