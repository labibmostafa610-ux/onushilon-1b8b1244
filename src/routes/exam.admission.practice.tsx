import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { PageShell } from "@/components/PageShell";
import { PageTransition } from "@/components/PageTransition";
import { RequireAuth } from "@/components/RequireAuth";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Clock,
  FileText,
  ListChecks,
  Loader2,
  PenLine,
  Play,
} from "lucide-react";
import { toast } from "sonner";
import { getAdmissionChapters } from "@/data/admissionCatalog";
import {
  generateAdmissionMultiPractice,
  PRACTICE_SUBJECTS,
  type AdmissionType,
} from "@/lib/onushilon.functions";
import { generateWrittenExam } from "@/lib/written.functions";
import { saveExam } from "@/lib/examSession";
import { saveWritten } from "@/lib/writtenSession";
import type { MCQ } from "@/data/mockTestData";
import { isGeminiAbortError, useGeminiRequestGate } from "@/hooks/useGeminiRequestGate";

interface SearchParams {
  type: AdmissionType;
}

const ADMISSION_LABEL: Record<AdmissionType, string> = {
  varsity: "ভার্সিটি",
  engineering: "ইঞ্জিনিয়ারিং",
  medical: "মেডিকেল",
};

const MCQ_COUNTS = [15, 25, 40, 60, 80, 100];
const WRITTEN_COUNTS = [3, 5, 8, 10, 15];
const TIME_OPTIONS = [10, 20, 30, 45, 60, 90, 120];

export const Route = createFileRoute("/exam/admission/practice")({
  validateSearch: (search: Record<string, unknown>): SearchParams => {
    const t = String(search.type ?? "varsity");
    return { type: t === "medical" || t === "engineering" ? t : "varsity" };
  },
  head: () => ({
    meta: [
      { title: "অ্যাডমিশন প্র্যাকটিস — বিষয় ও অধ্যায় নির্বাচন" },
      {
        name: "description",
        content: "একাধিক বিষয় ও অধ্যায় বেছে নিয়ে MCQ বা লিখিত প্র্যাকটিস পরীক্ষা সাজাও।",
      },
      { property: "og:title", content: "অ্যাডমিশন প্র্যাকটিস সেটআপ" },
      {
        property: "og:description",
        content: "বিষয়, অধ্যায়, প্রশ্নের ধরন, সংখ্যা ও সময় — নিজের মতো পরীক্ষা তৈরি করো।",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <AdmissionPracticeSetup />
    </RequireAuth>
  ),
});

type Picked = Record<string, string[]>; // subject -> chapter ids

function AdmissionPracticeSetup() {
  const { type } = Route.useSearch();
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [picked, setPicked] = useState<Picked>({});
  const [open, setOpen] = useState<string | null>(null);
  const [format, setFormat] = useState<"mcq" | "written">("mcq");
  const [count, setCount] = useState(25);
  const [minutes, setMinutes] = useState(30);
  const [busy, setBusy] = useState(false);

  const subjects = PRACTICE_SUBJECTS[type] ?? [];
  const catalogs = useMemo(
    () => Object.fromEntries(subjects.map((s) => [s, getAdmissionChapters(s)])),
    [subjects],
  );

  const selections = useMemo(
    () =>
      Object.entries(picked)
        .filter(([, ids]) => ids.length > 0)
        .map(([subject, ids]) => ({
          subject,
          chapters: (catalogs[subject]?.chapters ?? []).filter((c) => ids.includes(c.id)),
        })),
    [picked, catalogs],
  );

  const totalChapters = selections.reduce((n, s) => n + s.chapters.length, 0);

  function toggleChapter(subject: string, id: string) {
    setPicked((p) => {
      const cur = p[subject] ?? [];
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      return { ...p, [subject]: next };
    });
  }

  function toggleAll(subject: string) {
    setPicked((p) => {
      const all = (catalogs[subject]?.chapters ?? []).map((c) => c.id);
      const cur = p[subject] ?? [];
      return { ...p, [subject]: cur.length === all.length ? [] : all };
    });
  }

  const goNext = () => {
    if (totalChapters === 0) {
      toast.error("অন্তত একটি অধ্যায় বেছে নাও।");
      return;
    }
    setFormat("mcq");
    setCount(25);
    setMinutes(30);
    setStep(2);
  };

  const fetchMcq = useServerFn(generateAdmissionMultiPractice);
  const fetchWritten = useServerFn(generateWrittenExam);
  const runGeminiRequest = useGeminiRequestGate();

  async function start() {
    if (busy || selections.length === 0) return;
    setBusy(true);
    const label = `${ADMISSION_LABEL[type]} ${format === "mcq" ? "MCQ" : "লিখিত"} প্র্যাকটিস`;
    const tId = toast.loading(`${label} — প্রশ্ন তৈরি হচ্ছে…`);
    const subjectNames = selections.map((s) => s.subject);
    const chapterNames = selections.flatMap((s) => s.chapters.map((c) => c.name));
    const key = `adm-setup:${type}:${format}:${selections
      .map((s) => `${s.subject}=${s.chapters.map((c) => c.id).sort().join(",")}`)
      .sort()
      .join("|")}:${count}`;

    try {
      if (format === "mcq") {
        const qs = await runGeminiRequest(key, (signal) =>
          fetchMcq({
            data: {
              admissionType: type,
              selections: selections.map((s) => ({
                subject: s.subject,
                chapters: s.chapters.map((c) => ({ id: c.id, name: c.name })),
              })),
              count,
            },
            signal,
          }),
        );
        if (!qs?.length) throw new Error("কোনো প্রশ্ন পাওয়া যায়নি");
        const questions: MCQ[] = qs.map((q, i) => {
          const idx = Math.max(
            0,
            q.options.findIndex((o) => o.trim() === q.correctAnswer.trim()),
          );
          return {
            id: `adm-${type}-multi-${i + 1}`,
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
          subjectId: `adm-${type}-multi`,
          subjectName: subjectNames.join(", "),
          paperId: "practice",
          paperName: label,
          chapterIds: selections.flatMap((s) => s.chapters.map((c) => c.id)),
          chapterNames,
          questions,
          answers: {},
          startedAt: Date.now(),
          durationSec: minutes * 60,
        });
        toast.success("পরীক্ষা শুরু হচ্ছে…", { id: tId });
        navigate({ to: "/exam/run" });
      } else {
        const qs = await runGeminiRequest(key, (signal) =>
          fetchWritten({
            data: {
              admissionType: type,
              selections: selections.map((s) => ({
                subject: s.subject,
                chapters: s.chapters.map((c) => c.name),
              })),
              count,
            },
            signal,
          }),
        );
        if (!qs?.length) throw new Error("কোনো প্রশ্ন পাওয়া যায়নি");
        saveWritten({
          title: label,
          subjectNames,
          chapterNames,
          questions: qs,
          answers: {},
          startedAt: Date.now(),
          durationSec: minutes * 60,
        });
        toast.success("লিখিত পরীক্ষা শুরু হচ্ছে…", { id: tId });
        navigate({ to: "/exam/written/run" });
      }
    } catch (err: any) {
      if (isGeminiAbortError(err)) return;
      toast.error(err?.message ?? "প্রশ্ন আনতে সমস্যা হয়েছে", { id: tId });
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell title="অ্যাডমিশন প্র্যাকটিস">
      <PageTransition>
        <div className="mb-4 flex items-center gap-2">
          {step === 1 ? (
            <Link
              to="/exam"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
              aria-label="ফেরত"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
              aria-label="ফেরত"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <p className="truncate text-[15px] text-muted-foreground">
            {step === 1 ? "ধাপ ১ — বিষয় ও অধ্যায় বেছে নাও" : "ধাপ ২ — পরীক্ষার ধরন ঠিক করো"}
          </p>
          <span className="ml-auto rounded-full bg-muted px-2.5 py-1 text-[12px] font-bold text-foreground">
            {ADMISSION_LABEL[type]}
          </span>
        </div>

        {step === 1 ? (
          <>
            <div className="space-y-3 pb-28">
              {subjects.map((subject) => {
                const cat = catalogs[subject];
                const ids = picked[subject] ?? [];
                const expanded = open === subject;
                return (
                  <div
                    key={subject}
                    className="overflow-hidden rounded-2xl border-2 bg-card"
                    style={{ borderColor: `color-mix(in oklab, ${cat?.color ?? "var(--chart-2)"} 40%, transparent)` }}
                  >
                    <button
                      type="button"
                      onClick={() => setOpen(expanded ? null : subject)}
                      className="flex w-full items-center gap-3 p-4 text-left"
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                        style={{
                          background: `color-mix(in oklab, ${cat?.color ?? "var(--chart-2)"} 18%, transparent)`,
                          color: cat?.color ?? "var(--chart-2)",
                        }}
                      >
                        <FileText className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16px] font-bold leading-tight text-foreground">
                          {subject}
                        </span>
                        <span className="mt-0.5 block text-[12px] text-muted-foreground">
                          {ids.length > 0
                            ? `${ids.length}টি অধ্যায় নির্বাচিত`
                            : `${cat?.chapters.length ?? 0}টি অধ্যায়`}
                        </span>
                      </span>
                      <ChevronDown
                        className={"h-5 w-5 shrink-0 text-muted-foreground transition-transform " + (expanded ? "rotate-180" : "")}
                      />
                    </button>

                    {expanded && (
                      <div className="border-t border-border px-4 pb-4 pt-3">
                        <button
                          type="button"
                          onClick={() => toggleAll(subject)}
                          className="mb-3 rounded-full border border-border bg-background px-3 py-1 text-[12px] font-medium text-foreground hover:bg-accent/40"
                        >
                          {ids.length === (cat?.chapters.length ?? 0) ? "সব বাদ দাও" : "সব নাও"}
                        </button>
                        <div className="space-y-2">
                          {(cat?.chapters ?? []).map((c, idx) => {
                            const checked = ids.includes(c.id);
                            return (
                              <Label
                                key={c.id}
                                htmlFor={`p-${subject}-${c.id}`}
                                className={
                                  "flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors " +
                                  (checked ? "border-brand bg-accent/40" : "border-border bg-background hover:bg-accent/20")
                                }
                              >
                                <Checkbox
                                  id={`p-${subject}-${c.id}`}
                                  checked={checked}
                                  onCheckedChange={() => toggleChapter(subject, c.id)}
                                />
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-[12px] font-bold text-foreground">
                                  {idx + 1}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[15px] font-semibold leading-tight text-foreground">
                                    {c.name}
                                  </span>
                                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                                    {c.paperName}
                                  </span>
                                </span>
                              </Label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={goNext}
              disabled={totalChapters === 0}
              className="fixed inset-x-0 bottom-20 z-30 mx-auto flex max-w-md items-center justify-center gap-2 rounded-full bg-brand px-6 py-3.5 text-[16px] font-semibold text-brand-foreground shadow-lg transition-all disabled:cursor-not-allowed disabled:opacity-40"
              style={{ width: "calc(100% - 2.5rem)" }}
            >
              পরবর্তী ধাপ ({totalChapters})
              <ArrowRight className="h-4 w-4" />
            </button>
          </>
        ) : (
          <>
            <div className="space-y-5 pb-28">
              <div className="rounded-2xl border border-border bg-card p-4">
                <p className="text-[13px] text-muted-foreground">নির্বাচিত</p>
                <p className="mt-1 text-[15px] font-semibold text-foreground">
                  {selections.map((s) => `${s.subject} (${s.chapters.length})`).join(" · ")}
                </p>
              </div>

              <div>
                <h3 className="mb-2 text-[16px] font-bold text-foreground">প্রশ্নের ধরন</h3>
                <div className="grid grid-cols-2 gap-3">
                  <FormatCard
                    active={format === "mcq"}
                    icon={<ListChecks className="h-6 w-6" />}
                    title="MCQ"
                    desc="বহুনির্বাচনি প্রশ্ন"
                    onClick={() => {
                      setFormat("mcq");
                      setCount(25);
                      setMinutes(30);
                    }}
                  />
                  <FormatCard
                    active={format === "written"}
                    icon={<PenLine className="h-6 w-6" />}
                    title="লিখিত"
                    desc="খাতায় লিখে ছবি জমা"
                    onClick={() => {
                      setFormat("written");
                      setCount(5);
                      setMinutes(45);
                    }}
                  />
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-[16px] font-bold text-foreground">প্রশ্ন সংখ্যা</h3>
                <div className="flex flex-wrap gap-2">
                  {(format === "mcq" ? MCQ_COUNTS : WRITTEN_COUNTS).map((n) => (
                    <Chip key={n} active={count === n} onClick={() => setCount(n)}>
                      {n}টি
                    </Chip>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2 flex items-center gap-2 text-[16px] font-bold text-foreground">
                  <Clock className="h-4 w-4" /> সময়
                </h3>
                <div className="flex flex-wrap gap-2">
                  {TIME_OPTIONS.map((m) => (
                    <Chip key={m} active={minutes === m} onClick={() => setMinutes(m)}>
                      {m} মিনিট
                    </Chip>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={start}
              disabled={busy}
              className="fixed inset-x-0 bottom-20 z-30 mx-auto flex max-w-md items-center justify-center gap-2 rounded-full bg-brand px-6 py-3.5 text-[16px] font-semibold text-brand-foreground shadow-lg transition-all disabled:cursor-not-allowed disabled:opacity-40"
              style={{ width: "calc(100% - 2.5rem)" }}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              {busy ? "প্রশ্ন তৈরি হচ্ছে…" : "পরীক্ষা শুরু করো"}
            </button>
          </>
        )}
      </PageTransition>
    </PageShell>
  );
}

function FormatCard({
  active,
  icon,
  title,
  desc,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "flex flex-col items-start gap-2 rounded-2xl border-2 p-4 text-left transition-colors " +
        (active ? "border-brand bg-accent/40" : "border-border bg-card hover:bg-accent/20")
      }
    >
      <span className={active ? "text-brand" : "text-muted-foreground"}>{icon}</span>
      <span className="text-[16px] font-bold text-foreground">{title}</span>
      <span className="text-[12px] text-muted-foreground">{desc}</span>
    </button>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "rounded-full border-2 px-4 py-2 text-[14px] font-semibold transition-colors " +
        (active
          ? "border-brand bg-brand text-brand-foreground"
          : "border-border bg-card text-foreground hover:bg-accent/30")
      }
    >
      {children}
    </button>
  );
}
