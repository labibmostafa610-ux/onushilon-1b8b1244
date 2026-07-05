import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { PageTransition } from "@/components/PageTransition";
import { RequireAuth } from "@/components/RequireAuth";
import { findSubject, findPaper, type MCQ } from "@/data/mockTestData";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ArrowLeft, BookOpen, Play, AlertCircle, Loader2 } from "lucide-react";
import { saveExam } from "@/lib/examSession";
import { getRandomQuestionsFromFile } from "@/data/getQuestionsFromFile";
import { getRandomMcqs } from "@/lib/mcq.functions";
import { generateAcademicQuestions } from "@/lib/academic.functions";
import { addSeenIds, clearSeenIds, getSeenIds, pickUnseenShuffled } from "@/lib/seenQuestions";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { hasRealOptionsRaw, filterPlaceholderQuestions } from "@/lib/mcqUtils";
import { isGeminiAbortError, useGeminiRequestGate } from "@/hooks/useGeminiRequestGate";

interface SearchParams {
  subject: string;
  paper: string;
}

export const Route = createFileRoute("/exam/chapters")({
  validateSearch: (search: Record<string, unknown>): SearchParams => ({
    subject: String(search.subject ?? ""),
    paper: String(search.paper ?? ""),
  }),
  head: () => ({
    meta: [
      { title: "অধ্যায় নির্বাচন — মক টেস্ট" },
      { name: "description", content: "যে অধ্যায়গুলো থেকে পরীক্ষা দিতে চাও সেগুলো বেছে নাও।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <ChaptersPage />
    </RequireAuth>
  ),
});

function ChaptersPage() {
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
      <PageShell title="মক টেস্ট">
        <PageTransition>
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-destructive" />
            <p className="text-[15px] text-foreground">বিষয় বা পত্র খুঁজে পাওয়া যায়নি।</p>
            <Link
              to="/exam/select"
              className="mt-4 inline-block rounded-full bg-brand px-5 py-2 text-[14px] font-semibold text-brand-foreground"
            >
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
  function selectAll() {
    setPicked(allChapterIds);
  }
  function clearAll() {
    setPicked([]);
  }

  async function handleStart() {
    if (picked.length === 0 || !subject || !paper || starting) return;
    setStarting(true);
    try {
      const quota = subject.quota;
      const userKey = user?.id ?? "guest";

      // Look up which IDs this user has already seen for this subject.
      let seenIds = getSeenIds(userKey, subject.id);

      // AI-generated subjects (no per-chapter uploaded question bank):
      // ICT, Bangla, English, and Physics 2nd Paper rely on Gemini for clean,
      // chapter-accurate questions instead of the mistagged DB pool.
      const useAi =
        subject.id === "ict" ||
        subject.id === "bangla" ||
        subject.id === "english" ||
        (subject.id === "physics" && paper.id === "phy-2");

      let questions: MCQ[] = [];

      if (useAi) {
        try {
          const chapterNames = paper.chapters.filter((c) => picked.includes(c.id)).map((c) => c.name);
          const aiCount = Math.min(quota, 50);
          const chapterId = `academic-mock:${subject.id}:${paper.id}:${[...picked].sort().join("|")}`;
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
      // 1) Primary source: Supabase DB (approved MCQs) via server fn —
      try {
        const res = await getRandomMcqs({ data: { chapterIds: picked, count: Math.min(quota * 3, 1000) } });
        const rows = (res?.questions ?? []).filter((r: any) => hasRealOptionsRaw(r));
        let unseen = pickUnseenShuffled<{ id: string; raw: any }>(
          rows.map((r: any) => ({ id: String(r.id), raw: r })),
          seenIds,
          quota,
        );
        if (unseen.length === 0 && rows.length > 0 && seenIds.length > 0) {
          clearSeenIds(userKey, subject.id);
          seenIds = [];
          unseen = pickUnseenShuffled<{ id: string; raw: any }>(
            rows.map((r: any) => ({ id: String(r.id), raw: r })),
            seenIds,
            quota,
          );
          if (unseen.length > 0) {
            toast.info("সব প্রশ্ন একবার দেখা হয়ে গেছে — নতুন রাউন্ড শুরু হলো।");
          }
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

      // 2) Fallback: local exported JSON bank (only if DB call failed entirely).
      if (questions.length === 0) {
        try {
          let dbRows = getRandomQuestionsFromFile(picked, quota, seenIds);
          if (dbRows.length === 0 && seenIds.length > 0) {
            clearSeenIds(userKey, subject.id);
            seenIds = [];
            dbRows = getRandomQuestionsFromFile(picked, quota, seenIds);
          }
          questions = dbRows.map((r) => ({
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

      // Note: we intentionally do NOT top up from a hardcoded mock pool. If the
      // local bank can't fill the quota the user gets fewer questions rather
      // than placeholder/fake ones — this matches the "real data only" rule.

      // Filter out any questions with placeholder/missing options
      questions = filterPlaceholderQuestions(questions);

      if (questions.length === 0) {
        toast.error("এই অধ্যায়ের জন্য এখনো কোনো সঠিক প্রশ্ন আপলোড করা হয়নি।");
        return;
      }

      // Final safety net: guarantee the served set contains no duplicate IDs
      // AND no duplicate question wording. (Defense-in-depth — pickUnseenShuffled
      // also de-dupes, but if the local-bank fallback path was used we re-check.)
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

      // Persist the IDs we just served so they won't appear again.
      const idsToRemember = questions.map((q) => q.id).filter((id): id is string => typeof id === "string" && id.length > 0);
      if (idsToRemember.length > 0) addSeenIds(userKey, subject.id, idsToRemember);

      const chapterNames = paper.chapters
        .filter((c) => picked.includes(c.id))
        .map((c) => c.name);

      saveExam({
        subjectId: subject.id,
        subjectName: subject.name,
        paperId: paper.id,
        paperName: paper.name,
        chapterIds: picked,
        chapterNames,
        questions,
        answers: {},
        startedAt: Date.now(),
        durationSec: questions.length * 60, // 1 minute per MCQ
      });
      navigate({ to: "/exam/run" });
    } finally {
      setStarting(false);
    }
  }

  const showPaperBadge = subject.papers.length > 1;

  return (
    <PageShell title={subject.name}>
      <PageTransition>
        <div className="mb-4 flex items-center gap-2">
          <Link
            to="/exam/select"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
            aria-label="ফেরত"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <p className="truncate text-[15px] text-muted-foreground">
            ধাপ ২ — অধ্যায় বেছে নাও
          </p>
        </div>

        <div
          className="mb-5 rounded-2xl border-2 bg-card p-4"
          style={{ borderColor: `color-mix(in oklab, ${subject.color} 40%, transparent)` }}
        >
          <div className="flex items-start gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{
                background: `color-mix(in oklab, ${subject.color} 18%, transparent)`,
                color: subject.color,
              }}
            >
              <BookOpen className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[16px] font-bold text-foreground leading-tight">
                  {subject.name}
                </p>
                {showPaperBadge && (
                  <span
                    className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                    style={{
                      background: `color-mix(in oklab, ${subject.color} 22%, transparent)`,
                      color: subject.color,
                    }}
                  >
                    {paper.name}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[14px] text-muted-foreground">
                মোট প্রশ্ন: <span className="font-semibold text-foreground">{subject.quota}</span> ·
                সময়: <span className="font-semibold text-foreground">{subject.quota} মিনিট</span>
              </p>
              <p className="mt-1 text-[13px] text-muted-foreground">
                {totalChapters}টি অধ্যায় থেকে যেগুলো ইচ্ছা বাছাই করো — প্রশ্ন সমানভাবে নেওয়া হবে।
              </p>
            </div>
          </div>
        </div>

        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[18px] font-bold text-foreground">অধ্যায়সমূহ</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={selectAll}
              className="rounded-full border border-border bg-card px-3 py-1 text-[12px] font-medium text-foreground hover:bg-accent/40"
            >
              সব
            </button>
            <button
              type="button"
              onClick={clearAll}
              className="rounded-full border border-border bg-card px-3 py-1 text-[12px] font-medium text-muted-foreground hover:bg-accent/40"
            >
              মুছো
            </button>
          </div>
        </div>

        <div className="space-y-2.5 pb-28">
          {paper.chapters.map((c, idx) => {
            const checked = picked.includes(c.id);
            return (
              <Label
                key={c.id}
                htmlFor={c.id}
                className={
                  "flex cursor-pointer items-center gap-3 rounded-xl border-2 p-4 transition-colors " +
                  (checked
                    ? "border-brand bg-accent/40"
                    : "border-border bg-card hover:bg-accent/20")
                }
              >
                <Checkbox id={c.id} checked={checked} onCheckedChange={() => toggle(c.id)} />
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-[13px] font-bold text-foreground">
                  {idx + 1}
                </span>
                <span className="flex-1 text-[16px] font-semibold text-foreground leading-tight">
                  {c.name}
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
