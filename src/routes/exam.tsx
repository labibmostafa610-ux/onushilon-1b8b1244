import { createFileRoute, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { PageShell } from "@/components/PageShell";
import { PageTransition } from "@/components/PageTransition";
import {
  FileText,
  ClipboardList,
  GraduationCap,
  Cog,
  Stethoscope,
  ChevronRight,
  Radio,
  LogIn,
  Loader2,
  BookOpen,
  Trophy,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  generateOnushilonQuestions,
  generateAdmissionPractice,
  generateAdmissionMockTest,
  PRACTICE_SUBJECTS,
  type AdmissionType,
} from "@/lib/onushilon.functions";
import { saveExam } from "@/lib/examSession";
import type { MCQ } from "@/data/mockTestData";
import { isGeminiAbortError, useGeminiRequestGate } from "@/hooks/useGeminiRequestGate";

export const Route = createFileRoute("/exam")({
  head: () => ({
    meta: [
      { title: "পরীক্ষা কেন্দ্র — অনুশীলন" },
      { name: "description", content: "বোর্ড স্ট্যান্ডার্ড ও অ্যাডমিশন প্রস্তুতির পরীক্ষা।" },
    ],
  }),
  component: ExamLayout,
});

function ExamLayout() {
  const location = useLocation();
  return location.pathname === "/exam" ? <ExamPage /> : <Outlet />;
}

const ADMISSION_LABEL: Record<AdmissionType, string> = {
  varsity: "ভার্সিটি",
  engineering: "ইঞ্জিনিয়ারিং",
  medical: "মেডিকেল",
};

function toMCQs(
  questions: { question: string; options: string[]; correctAnswer: string; explanation: string }[],
  idPrefix: string,
): MCQ[] {
  return questions.map((q, i) => {
    const idx = Math.max(0, q.options.findIndex((o) => o.trim() === q.correctAnswer.trim()));
    return {
      id: `${idPrefix}-${i + 1}`,
      question: q.question,
      options: [
        q.options[0] ?? "",
        q.options[1] ?? "",
        q.options[2] ?? "",
        q.options[3] ?? "",
      ] as [string, string, string, string],
      correctIndex: Math.min(3, idx) as 0 | 1 | 2 | 3,
      explanation: q.explanation,
    };
  });
}

function ExamPage() {
  const navigate = useNavigate();
  const [openAdm, setOpenAdm] = useState<AdmissionType | null>(null);
  const [mode, setMode] = useState<"choose" | "subject">("choose");
  const [pickedSubject, setPickedSubject] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fetchPractice = useServerFn(generateAdmissionPractice);
  const fetchMock = useServerFn(generateAdmissionMockTest);
  const runGeminiRequest = useGeminiRequestGate();

  const openMockTest = () => navigate({ to: "/exam/select" });
  const openPractice = () => navigate({ to: "/exam/practice/subject" });

  const closeDialog = () => {
    if (busy) return;
    setOpenAdm(null);
    setMode("choose");
    setPickedSubject(null);
  };

  const startPractice = async () => {
    if (!openAdm || !pickedSubject) return;
    setBusy(true);
    const tId = toast.loading(`${pickedSubject} — ৫০টি প্রশ্ন আনা হচ্ছে…`);
    try {
      const cacheKey = `practice:${openAdm}:${pickedSubject}`;
      const qs = await runGeminiRequest(cacheKey, (signal) =>
        fetchPractice({ data: { admissionType: openAdm, subject: pickedSubject }, signal }),
      );
      if (!qs?.length) throw new Error("কোনো প্রশ্ন পাওয়া যায়নি");
      const mcqs = toMCQs(qs, `practice-${openAdm}-${pickedSubject}`);
      saveExam({
        subjectId: `adm-${openAdm}-${pickedSubject}`,
        subjectName: pickedSubject,
        paperId: "practice",
        paperName: `${ADMISSION_LABEL[openAdm]} প্র্যাকটিস`,
        chapterIds: ["all"],
        chapterNames: ["সম্পূর্ণ সিলেবাস"],
        questions: mcqs,
        answers: {},
        startedAt: Date.now(),
        durationSec: 50 * 60,
      });
      toast.success("পরীক্ষা শুরু হচ্ছে…", { id: tId });
      closeDialog();
      navigate({ to: "/exam/run" });
    } catch (err: any) {
      if (isGeminiAbortError(err)) return;
      toast.error(err?.message ?? "প্রশ্ন আনতে সমস্যা হয়েছে", { id: tId });
    } finally {
      setBusy(false);
    }
  };

  const startFullMock = async () => {
    if (!openAdm) return;
    setBusy(true);
    const tId = toast.loading(
      `${ADMISSION_LABEL[openAdm]} পূর্ণাঙ্গ মক টেস্ট — ১০০টি প্রশ্ন আনা হচ্ছে…`,
    );
    try {
      const segments = await runGeminiRequest(`mock:${openAdm}`, (signal) =>
        fetchMock({ data: { admissionType: openAdm }, signal }),
      );
      const all = segments.flatMap((seg, segIdx) =>
        toMCQs(seg.questions, `mock-${openAdm}-${segIdx}-${seg.subject}`),
      );
      if (!all.length) throw new Error("কোনো প্রশ্ন পাওয়া যায়নি");
      const subjects = segments.map((s) => s.subject);
      saveExam({
        subjectId: `adm-mock-${openAdm}`,
        subjectName: `${ADMISSION_LABEL[openAdm]} পূর্ণাঙ্গ মক`,
        paperId: "full-mock",
        paperName: "পূর্ণাঙ্গ মক টেস্ট",
        chapterIds: subjects,
        chapterNames: subjects,
        questions: all,
        answers: {},
        startedAt: Date.now(),
        durationSec: 100 * 60,
      });
      toast.success("পরীক্ষা শুরু হচ্ছে…", { id: tId });
      closeDialog();
      navigate({ to: "/exam/run" });
    } catch (err: any) {
      if (isGeminiAbortError(err)) return;
      toast.error(err?.message ?? "প্রশ্ন আনতে সমস্যা হয়েছে", { id: tId });
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageShell title="পরীক্ষা কেন্দ্র">
      <PageTransition>
        <JoinLiveRoomCard />

        {/* Board Standard */}
        <section
          className="mb-5 rounded-2xl border-2 bg-card p-4"
          style={{ borderColor: "color-mix(in oklab, var(--chart-2) 50%, transparent)" }}
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[20px] font-bold text-foreground leading-tight">বোর্ড স্ট্যান্ডার্ড</h2>
            <span className="text-[18px] text-muted-foreground">এইচএসসি / এসএসসি</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <BigCard
              icon={<FileText className="h-7 w-7" />}
              title="মক টেস্ট"
              subtitle="সময়সীমাসহ পূর্ণ পরীক্ষা"
              tone="brand"
              onClick={openMockTest}
            />
            <BigCard
              icon={<ClipboardList className="h-7 w-7" />}
              title="প্র্যাকটিস"
              subtitle="অধ্যায়ভিত্তিক প্রশ্ন"
              tone="maroon"
              onClick={openPractice}
            />
          </div>
        </section>

        {/* Admission */}
        <section
          className="rounded-2xl border-2 bg-card p-4"
          style={{ borderColor: "color-mix(in oklab, var(--chart-1) 50%, transparent)" }}
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[20px] font-bold text-foreground leading-tight">অ্যাডমিশন</h2>
            <span className="text-[18px] text-muted-foreground">প্রস্তুতি প্রোগ্রাম</span>
          </div>
          <div className="space-y-2.5">
            <AdmissionRow
              icon={<GraduationCap className="h-6 w-6" />}
              title="ভার্সিটি"
              desc="ঢাবি, রাবি, জাবি ও সমমান"
              onClick={() => {
                setOpenAdm("varsity");
                setMode("choose");
                setPickedSubject(null);
              }}
            />
            <AdmissionRow
              icon={<Cog className="h-6 w-6" />}
              title="ইঞ্জিনিয়ারিং"
              desc="বুয়েট, কুয়েট, রুয়েট, চুয়েট"
              onClick={() => {
                setOpenAdm("engineering");
                setMode("choose");
                setPickedSubject(null);
              }}
            />
            <AdmissionRow
              icon={<Stethoscope className="h-6 w-6" />}
              title="মেডিকেল"
              desc="MBBS, BDS ভর্তি প্রস্তুতি"
              onClick={() => {
                setOpenAdm("medical");
                setMode("choose");
                setPickedSubject(null);
              }}
            />
          </div>
        </section>
      </PageTransition>

      <Dialog open={openAdm !== null} onOpenChange={(o) => !o && closeDialog()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[20px] font-bold">
              {openAdm ? ADMISSION_LABEL[openAdm] : ""} প্রস্তুতি
            </DialogTitle>
            <DialogDescription className="text-[14px]">
              {mode === "choose"
                ? "পরীক্ষার ধরন বেছে নাও"
                : "সাবজেক্ট বেছে নাও — ৫০টি প্রশ্ন, ৫০ মিনিট"}
            </DialogDescription>
          </DialogHeader>

          {mode === "choose" && openAdm && (
            <div className="grid grid-cols-1 gap-3 pt-2">
              <ChoiceCard
                icon={<BookOpen className="h-6 w-6" />}
                title="সাবজেক্ট-ভিত্তিক প্র্যাকটিস"
                desc="একটি সাবজেক্ট • ৫০ প্রশ্ন • ৫০ মিনিট"
                onClick={() => setMode("subject")}
                disabled={busy}
              />
              <ChoiceCard
                icon={<Trophy className="h-6 w-6" />}
                title="পূর্ণাঙ্গ মক টেস্ট"
                desc={mockSummary(openAdm)}
                onClick={startFullMock}
                disabled={busy}
                loading={busy}
                accent
              />
            </div>
          )}

          {mode === "subject" && openAdm && (
            <div className="space-y-3 pt-2">
              <div className="grid grid-cols-2 gap-2">
                {PRACTICE_SUBJECTS[openAdm].map((sub) => (
                  <button
                    key={sub}
                    onClick={() => setPickedSubject(sub)}
                    disabled={busy}
                    className="rounded-xl border-2 p-3 text-left text-[15px] font-semibold transition-colors disabled:opacity-60"
                    style={{
                      borderColor:
                        pickedSubject === sub
                          ? "var(--brand)"
                          : "color-mix(in oklab, var(--border) 80%, transparent)",
                      background:
                        pickedSubject === sub
                          ? "color-mix(in oklab, var(--brand) 12%, var(--card))"
                          : "var(--card)",
                    }}
                  >
                    {sub}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setMode("choose")}
                  disabled={busy}
                >
                  পেছনে
                </Button>
                <Button
                  className="flex-1 font-semibold"
                  style={{ background: "var(--brand)", color: "var(--brand-foreground)" }}
                  onClick={startPractice}
                  disabled={busy || !pickedSubject}
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "শুরু করো"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {busy && (
        <div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 backdrop-blur-md"
          style={{ background: "color-mix(in oklab, var(--background) 80%, transparent)" }}
          aria-live="polite"
          role="status"
        >
          <div
            className="flex h-16 w-16 items-center justify-center rounded-2xl border-2"
            style={{
              borderColor: "color-mix(in oklab, var(--brand) 60%, transparent)",
              background: "color-mix(in oklab, var(--brand) 14%, var(--card))",
            }}
          >
            <Loader2 className="h-8 w-8 animate-spin" style={{ color: "var(--brand)" }} />
          </div>
          <div className="text-center">
            <div className="text-[18px] font-bold text-foreground">প্রশ্নপত্র তৈরি হচ্ছে…</div>
            <div className="mt-1 text-[13px] text-muted-foreground">
              অথেনটিক অ্যাডমিশন প্রশ্ন আনা হচ্ছে, একটু অপেক্ষা করো
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}

function mockSummary(adm: AdmissionType): string {
  if (adm === "medical") return "জীব ৩০ • পদা ২৫ • রসা ২৫ • জিকে ১০ • ইং ১০ • ১০০ মিনিট";
  return "পদা ২৫ • রসা ২৫ • উগ ২৫ • জীব ২৫ • ১০০ মিনিট";
}

function ChoiceCard({
  icon,
  title,
  desc,
  onClick,
  disabled,
  loading,
  accent,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  accent?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition-all active:scale-[0.98] disabled:opacity-60"
      style={{
        borderColor: accent
          ? "color-mix(in oklab, var(--brand) 60%, transparent)"
          : "color-mix(in oklab, var(--border) 80%, transparent)",
        background: accent
          ? "color-mix(in oklab, var(--brand) 10%, var(--card))"
          : "var(--card)",
      }}
    >
      <span
        className="flex h-11 w-11 items-center justify-center rounded-xl"
        style={{
          background: accent ? "var(--brand)" : "var(--accent)",
          color: accent ? "var(--brand-foreground)" : "var(--accent-foreground)",
        }}
      >
        {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-bold text-foreground leading-tight">{title}</p>
        <p className="mt-0.5 text-[13px] text-muted-foreground leading-snug">{desc}</p>
      </div>
      <ChevronRight className="h-5 w-5 text-muted-foreground" />
    </button>
  );
}

// Map first char of room suffix to admission type: V/M/E.
function decodeRoomConfig(code: string): {
  admissionType: AdmissionType;
  subject: string;
  paper: string;
  chapter: string;
} {
  if (typeof window !== "undefined") {
    try {
      const raw = window.sessionStorage.getItem("onushilon-room-config");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.subject && parsed?.paper && parsed?.chapter && parsed?.admissionType) {
          return parsed;
        }
      }
    } catch {}
  }
  const suffix = code.split("-")[1] ?? "";
  const first = suffix.charAt(0).toUpperCase();
  const admissionType: AdmissionType =
    first === "M" ? "medical" : first === "E" ? "engineering" : "varsity";
  if (admissionType === "medical") {
    return { admissionType, subject: "জীববিজ্ঞান", paper: "১ম পত্র", chapter: "কোষ ও এর গঠন" };
  }
  if (admissionType === "engineering") {
    return { admissionType, subject: "পদার্থবিজ্ঞান", paper: "১ম পত্র", chapter: "নিউটনিয়ান বলবিদ্যা" };
  }
  return { admissionType, subject: "পদার্থবিজ্ঞান", paper: "১ম পত্র", chapter: "নিউটনিয়ান বলবিদ্যা" };
}

function JoinLiveRoomCard() {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const fetchQuestions = useServerFn(generateOnushilonQuestions);
  const runGeminiRequest = useGeminiRequestGate();

  const handleJoin = async () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      toast.error("রুম কোড দিন");
      return;
    }
    if (!/^ONUSHILON-[A-Z0-9]{4}$/.test(trimmed)) {
      toast.error("সঠিক রুম কোড দিন (যেমন: ONUSHILON-CA95)");
      return;
    }

    setLoading(true);
    const cfg = decodeRoomConfig(trimmed);
    const tId = toast.loading(`রুম ${trimmed} — প্রশ্ন আনা হচ্ছে…`);
    try {
      const chapterId = `live:${cfg.admissionType}:${cfg.subject}:${cfg.paper}:${cfg.chapter}`;
      const questions = await runGeminiRequest(chapterId, (signal) =>
        fetchQuestions({ data: { ...cfg, chapterId }, signal }),
      );
      if (!questions?.length) throw new Error("কোনো প্রশ্ন পাওয়া যায়নি");
      const mcqs = toMCQs(questions, trimmed);

      saveExam({
        subjectId: `live-${cfg.admissionType}`,
        subjectName: cfg.subject,
        paperId: cfg.paper,
        paperName: cfg.paper,
        chapterIds: [cfg.chapter],
        chapterNames: [cfg.chapter],
        questions: mcqs,
        answers: {},
        startedAt: Date.now(),
        durationSec: mcqs.length * 60,
      });
      toast.success("পরীক্ষা শুরু হচ্ছে…", { id: tId });
      navigate({ to: "/exam/run" });
    } catch (err: any) {
      if (isGeminiAbortError(err)) return;
      toast.error(err?.message ?? "প্রশ্ন আনতে সমস্যা হয়েছে", { id: tId });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      className="mb-5 overflow-hidden rounded-2xl border-2 p-4 shadow-lg"
      style={{
        borderColor: "color-mix(in oklab, var(--brand) 55%, transparent)",
        background:
          "linear-gradient(135deg, color-mix(in oklab, var(--brand) 14%, var(--card)), color-mix(in oklab, var(--maroon) 10%, var(--card)))",
      }}
    >
      <div className="mb-3 flex items-center gap-2">
        <span
          className="flex h-9 w-9 items-center justify-center rounded-xl"
          style={{ background: "var(--brand)", color: "var(--brand-foreground)" }}
        >
          <Radio className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[18px] font-bold text-foreground leading-tight">
            লাইভ এক্সাম রুমে যোগ দিন
          </h2>
          <p className="text-[12px] text-muted-foreground leading-snug">
            শিক্ষকের দেওয়া রুম কোড দিয়ে সরাসরি পরীক্ষায় অংশ নাও
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleJoin();
          }}
          placeholder="রুম কোড দিন (যেমন: ONUSHILON-CA95)"
          className="h-11 flex-1 bg-background/70 text-[14px] uppercase tracking-wide"
        />
        <Button
          onClick={handleJoin}
          disabled={loading}
          className="h-11 gap-1.5 px-5 font-semibold shadow-md transition-all hover:-translate-y-[1px]"
          style={{ background: "var(--brand)", color: "var(--brand-foreground)" }}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          পরীক্ষায় অংশ নিন
        </Button>
      </div>
    </section>
  );
}

function BigCard({
  icon,
  title,
  subtitle,
  tone,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  tone: "brand" | "maroon";
  onClick?: () => void;
}) {
  const isBrand = tone === "brand";
  const bg = isBrand ? "var(--brand)" : "var(--maroon)";
  const fg = isBrand ? "var(--brand-foreground)" : "var(--maroon-foreground)";
  return (
    <button
      onClick={onClick}
      className="group flex aspect-square flex-col justify-between rounded-2xl border p-4 text-left transition-all active:scale-[0.98]"
      style={{
        background: bg,
        color: fg,
        borderColor: `color-mix(in oklab, ${bg} 40%, transparent)`,
        boxShadow: `0 8px 32px -8px color-mix(in oklab, ${bg} 45%, transparent)`,
      }}
    >
      <span
        className="flex h-12 w-12 items-center justify-center rounded-xl"
        style={{ background: `color-mix(in oklab, ${fg} 18%, transparent)` }}
      >
        {icon}
      </span>
      <div>
        <p className="text-[20px] font-bold leading-tight">{title}</p>
        <p
          className="mt-1 text-[18px] leading-snug"
          style={{ color: `color-mix(in oklab, ${fg} 85%, transparent)` }}
        >
          {subtitle}
        </p>
      </div>
    </button>
  );
}

function AdmissionRow({
  icon,
  title,
  desc,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl border border-border bg-background/40 p-4 text-left transition-colors hover:bg-accent/40"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
        {icon}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[20px] font-semibold text-foreground leading-tight">{title}</p>
        <p className="mt-0.5 text-[18px] text-muted-foreground leading-snug">{desc}</p>
      </div>
      <ChevronRight className="h-5 w-5 text-muted-foreground" />
    </button>
  );
}
