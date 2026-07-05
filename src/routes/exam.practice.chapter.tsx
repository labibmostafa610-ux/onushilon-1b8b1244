import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { PageTransition } from "@/components/PageTransition";
import { RequireAuth } from "@/components/RequireAuth";
import { findSubject, findPaper, type MCQ } from "@/data/mockTestData";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ArrowLeft, BookOpen, Play, AlertCircle, Loader2 } from "lucide-react";
import { savePractice } from "@/lib/practiceSession";
import { getRandomQuestionsFromFile } from "@/data/getQuestionsFromFile";
import { getRandomMcqs } from "@/lib/mcq.functions";
import { generateAcademicQuestions } from "@/lib/academic.functions";
import { addSeenIds, clearSeenIds, getSeenIds, pickUnseenShuffled } from "@/lib/seenQuestions";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { hasRealOptionsRaw, filterPlaceholderQuestions } from "@/lib/mcqUtils";
import { isGeminiAbortError, useGeminiRequestGate } from "@/hooks/useGeminiRequestGate";

interface SearchParams { subject: string; paper: string }

export const Route = createFileRoute("/exam/practice/chapter")({
  validateSearch: (search: Record<string, unknown>): SearchParams => ({
    subject: String(search.subject ?? ""),
    paper: String(search.paper ?? ""),
  }),
  head: () => ({
    meta: [
      { title: "প্র্যাকটিস — অধ্যায় নির্বাচন" },
      { name: "description", content: "প্র্যাকটিসের জন্য অধ্যায় বেছে নাও।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <PracticeChapterPage />
    </RequireAuth>
  ),
});

// Up to 100 MCQs per selected chapter — matches the admin upload quota.
const PER_CHAPTER_QUOTA = 100;

function PracticeChapterPage() {
  const { subject: subjectId, paper: paperId } = Route.useSearch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const subject = useMemo(() => findSubject(subjectId), [subjectId]);
  const paper = useMemo(() => findPaper(subjectId, paperId), [subjectId, paperId]);
  const [picked, setPicked] = useState<string[]>([]);
  const [starting, setStarting] = useState(false);
  const runGeminiRequest = useGeminiRequestGate();

  if (!subject || !paper) {
    return (
      <PageShell title="প্র্যাকটিস">
        <PageTransition>
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-destructive" />
            <p className="text-[15px] text-foreground">বিষয় বা পত্র খুঁজে পাওয়া যায়নি।</p>
            <Link to="/exam/practice/subject" className="mt-4 inline-block rounded-full bg-brand px-5 py-2 text-[14px] font-semibold text-brand-foreground">
              আবার বেছে নাও
            </Link>
          </div>
        </PageTransition>
      </PageShell>
    );
  }

  const allChapterIds = paper.chapters.map((c) => c.id);
  const totalChapters = allChapterIds.length;
  function toggle(id: string) {
    setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleStart() {
    if (picked.length === 0 || !subject || !paper || starting) return;
    setStarting(true);
    try {
      const userKey = user?.id ?? "guest";
      let seenIds = getSeenIds(userKey, subject.id);
      let didReset = false;
      let questions: MCQ[] = [];

      // Total questions we want for this practice session: up to 100 per
      // selected chapter (the admin upload quota). The DB RPC enforces an
      // upper bound of 1000 rows; we cap here to be safe.
      const targetCount = Math.min(picked.length * PER_CHAPTER_QUOTA, 1000);

      // AI-generated subjects (no per-chapter uploaded question bank):
      // ICT, Bangla, English, and Physics 2nd Paper rely on Gemini.
      const useAi =
        subject.id === "ict" ||
        subject.id === "bangla" ||
        subject.id === "english" ||
        (subject.id === "physics" && paper.id === "phy-2");

      if (useAi) {
        try {
          const chapterNames = paper.chapters.filter((c) => picked.includes(c.id)).map((c) => c.name);
          const aiCount = Math.min(Math.max(picked.length * 10, 20), 50);
          const chapterId = `academic-practice:${subject.id}:${paper.id}:${[...picked].sort().join("|")}`;
          const aiQs = await runGeminiRequest(chapterId, (signal) =>
            generateAcademicQuestions({
              data: { subjectName: subject.name, paperName: paper.name, chapterNames, count: aiCount, chapterId },
              signal,
            }),
          );
          questions = aiQs.map((q, i) => {
            const idx = Math.max(0, q.options.findIndex((o) => o.trim() === q.correctAnswer.trim()));
            return {
              id: `ai-${subject.id}-${paper.id}-${Date.now()}-${i}`,
              question: q.question,
              options: q.options as [string, string, string, string],
              correctIndex: Math.min(3, idx) as 0 | 1 | 2 | 3,
              explanation: q.explanation ?? "",
            };
          });
        } catch (e) {
          if (isGeminiAbortError(e)) return;
          console.error("AI MCQ fetch failed", e);
          toast.error("AI থেকে প্রশ্ন আনা যায়নি। আবার চেষ্টা করো।");
          return;
        }
      } else {
      // Ask for the full target — the RPC orders by random() so we get a
      // shuffled subset across all chosen chapters.
      try {
        const res = await getRandomMcqs({ data: { chapterIds: picked, count: targetCount } });
        const rows = (res?.questions ?? []).filter((r: any) => hasRealOptionsRaw(r));
        let unseen = pickUnseenShuffled<{ id: string; raw: any }>(
          rows.map((r: any) => ({ id: String(r.id), raw: r })),
          seenIds,
          targetCount,
        );
        // If DB had results but they were all seen, reset and retry once.
        if (unseen.length === 0 && rows.length > 0 && seenIds.length > 0) {
          clearSeenIds(userKey, subject.id);
          seenIds = [];
          didReset = true;
          unseen = pickUnseenShuffled<{ id: string; raw: any }>(
            rows.map((r: any) => ({ id: String(r.id), raw: r })),
            seenIds,
            targetCount,
          );
        }
        questions = unseen.map(({ raw: r }) => ({
          id: String(r.id),
          question: r.question,
          options: [r.option_a, r.option_b, r.option_c, r.option_d],
          correctIndex: Math.max(0, Math.min(3, Number(r.correct_index))) as 0 | 1 | 2 | 3,
          explanation: r.explanation ?? "",
        }));
      } catch (e) {
        console.warn("DB MCQ fetch failed, falling back to local bank", e);
      }

      // 2) Fallback: local exported JSON bank (also excludes seen IDs). Only
      // used if the DB call fails entirely — never to top up with fake data.
      if (questions.length === 0) {
        try {
          let rows = getRandomQuestionsFromFile(picked, targetCount, seenIds);
          if (rows.length === 0 && seenIds.length > 0 && !didReset) {
            clearSeenIds(userKey, subject.id);
            seenIds = [];
            didReset = true;
            rows = getRandomQuestionsFromFile(picked, targetCount, seenIds);
          }
          questions = rows.map((r) => ({
            id: r.id,
            question: r.question,
            options: [r.option_a, r.option_b, r.option_c, r.option_d],
            correctIndex: Math.max(0, Math.min(3, r.correct_index)) as 0 | 1 | 2 | 3,
            explanation: r.explanation ?? "",
          }));
        } catch (e) {
          console.warn("Local question bank read failed", e);
        }
      }
      } // end !useAi

      // Filter out any questions with placeholder/missing options
      questions = filterPlaceholderQuestions(questions);

      if (questions.length === 0) {
        toast.error("এই অধ্যায়ের জন্য এখনো কোনো সঠিক প্রশ্ন আপলোড করা হয়নি।");
        return;
      }
      if (didReset) {
        toast.info("সব প্রশ্ন একবার দেখা হয়ে গেছে — নতুন রাউন্ড শুরু হলো।");
      }

      // Final safety net: guarantee no duplicate IDs AND no duplicate question
      // wording survive into the session (catches re-uploaded MCQs that share
      // text but have different DB ids).
      const seenInBatch = new Set<string>();
      const seenQuestionText = new Set<string>();
      const normalizeQ = (s: unknown) =>
        typeof s === "string"
          ? s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim()
          : "";
      questions = questions.filter((q) => {
        if (!q.id || seenInBatch.has(q.id)) return false;
        const key = normalizeQ((q as { question?: unknown }).question);
        if (key && seenQuestionText.has(key)) return false;
        seenInBatch.add(q.id);
        if (key) seenQuestionText.add(key);
        return true;
      });

      // Persist seen IDs (only items with real string IDs).
      const idsToRemember = questions
        .map((q) => q.id)
        .filter((id): id is string => typeof id === "string" && id.length > 0);
      if (idsToRemember.length > 0) addSeenIds(userKey, subject.id, idsToRemember);

      const chapterNames = paper.chapters.filter((c) => picked.includes(c.id)).map((c) => c.name);
      savePractice({
        subjectId: subject.id,
        subjectName: subject.name,
        paperId: paper.id,
        paperName: paper.name,
        chapterIds: picked,
        chapterNames,
        questions,
        answers: {},
        startedAt: Date.now(),
      });
      navigate({ to: "/exam/practice/run" });
    } finally {
      setStarting(false);
    }
  }

  const showPaperBadge = subject.papers.length > 1;
  return (
    <PageShell title={subject.name}>
      <PageTransition>
        <div className="mb-4 flex items-center gap-2">
          <Link to="/exam/practice/subject" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground" aria-label="ফেরত">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <p className="truncate text-[15px] text-muted-foreground">ধাপ ২ — অধ্যায় বেছে নাও</p>
        </div>

        <div className="mb-5 rounded-2xl border-2 bg-card p-4" style={{ borderColor: `color-mix(in oklab, ${subject.color} 40%, transparent)` }}>
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{ background: `color-mix(in oklab, ${subject.color} 18%, transparent)`, color: subject.color }}>
              <BookOpen className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[16px] font-bold text-foreground leading-tight">{subject.name}</p>
                {showPaperBadge && (
                  <span className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                    style={{ background: `color-mix(in oklab, ${subject.color} 22%, transparent)`, color: subject.color }}>
                    {paper.name}
                  </span>
                )}
                <span className="rounded-full bg-maroon/15 px-2 py-0.5 text-[11px] font-bold text-maroon">
                  প্র্যাকটিস মোড
                </span>
              </div>
              <p className="mt-1 text-[14px] text-muted-foreground">
                প্রতি অধ্যায়ে: <span className="font-semibold text-foreground">{PER_CHAPTER_QUOTA}</span> পর্যন্ত প্রশ্ন · কোনো সময়সীমা নেই
              </p>
              <p className="mt-1 text-[13px] text-muted-foreground">
                {totalChapters}টি অধ্যায় থেকে বাছাই করো — সঠিক/ভুল সাথে সাথে দেখাবে।
              </p>
            </div>
          </div>
        </div>

        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[18px] font-bold text-foreground">অধ্যায়সমূহ</h2>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setPicked(allChapterIds)}
              className="rounded-full border border-border bg-card px-3 py-1 text-[12px] font-medium text-foreground hover:bg-accent/40">সব</button>
            <button type="button" onClick={() => setPicked([])}
              className="rounded-full border border-border bg-card px-3 py-1 text-[12px] font-medium text-muted-foreground hover:bg-accent/40">মুছো</button>
          </div>
        </div>

        <div className="space-y-2.5 pb-28">
          {paper.chapters.map((c, idx) => {
            const checked = picked.includes(c.id);
            return (
              <Label key={c.id} htmlFor={`p-${c.id}`}
                className={"flex cursor-pointer items-center gap-3 rounded-xl border-2 p-4 transition-colors " +
                  (checked ? "border-brand bg-accent/40" : "border-border bg-card hover:bg-accent/20")}>
                <Checkbox id={`p-${c.id}`} checked={checked} onCheckedChange={() => toggle(c.id)} />
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-[13px] font-bold text-foreground">{idx + 1}</span>
                <span className="flex-1 text-[16px] font-semibold text-foreground leading-tight">{c.name}</span>
              </Label>
            );
          })}
        </div>

        <button type="button" onClick={handleStart} disabled={picked.length === 0 || starting}
          className="fixed inset-x-0 bottom-20 z-30 mx-auto flex max-w-md items-center justify-center gap-2 rounded-full bg-brand px-6 py-3.5 text-[16px] font-semibold text-brand-foreground shadow-lg transition-all disabled:cursor-not-allowed disabled:opacity-40"
          style={{ width: "calc(100% - 2.5rem)" }}>
          {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          {starting ? "প্রশ্ন তৈরি হচ্ছে…" : `প্র্যাকটিস শুরু করো (${picked.length})`}
        </button>
      </PageTransition>
    </PageShell>
  );
}
