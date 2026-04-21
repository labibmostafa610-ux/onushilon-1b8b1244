import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { PageShell } from "@/components/PageShell";
import { PageTransition } from "@/components/PageTransition";
import { RequireAuth } from "@/components/RequireAuth";
import { SUBJECTS, type Subject, type Paper } from "@/data/mockTestData";
import { ArrowLeft, BookOpen, ChevronRight, Clock, FileText } from "lucide-react";

export const Route = createFileRoute("/exam/select")({
  head: () => ({
    meta: [
      { title: "মক টেস্ট — বিষয় নির্বাচন" },
      { name: "description", content: "মক টেস্টের জন্য বিষয় ও পত্র বেছে নাও।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <SelectSubjectPage />
    </RequireAuth>
  ),
});

interface PaperEntry {
  subject: Subject;
  paper: Paper;
  /** Question quota for this specific subject (Bangla/English = 30, others = 25) */
  quota: number;
}

function SelectSubjectPage() {
  const navigate = useNavigate();

  const grouped = useMemo(() => {
    // Expand: every (subject, paper) pair becomes its own selectable card.
    const expand = (subjects: Subject[]): PaperEntry[] =>
      subjects.flatMap((s) =>
        s.papers.map((p) => ({ subject: s, paper: p, quota: s.quota })),
      );

    const science = expand(
      SUBJECTS.filter((s) => s.category === "science" || s.id === "ict"),
    );
    const common = expand(
      SUBJECTS.filter((s) => s.category === "common" && s.id !== "ict"),
    );
    const arts = expand(SUBJECTS.filter((s) => s.category === "arts"));
    return { common, science, arts };
  }, []);

  function openPaper(entry: PaperEntry) {
    navigate({
      to: "/exam/chapters",
      search: { subject: entry.subject.id, paper: entry.paper.id },
    });
  }

  return (
    <PageShell title="মক টেস্ট">
      <PageTransition>
        <div className="mb-4 flex items-center gap-2">
          <Link
            to="/exam"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
            aria-label="ফেরত যাও"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <p className="text-[15px] text-muted-foreground">
            ধাপ ১ — বিষয় ও পত্র বেছে নাও
          </p>
        </div>

        <div className="space-y-6 pb-8">
          <PaperGroup title="সাধারণ বিষয়" entries={grouped.common} onPick={openPaper} />
          <PaperGroup title="বিজ্ঞান বিভাগ" entries={grouped.science} onPick={openPaper} />
          {grouped.arts.length > 0 && (
            <PaperGroup title="মানবিক বিভাগ" entries={grouped.arts} onPick={openPaper} />
          )}
        </div>
      </PageTransition>
    </PageShell>
  );
}

function PaperGroup({
  title,
  entries,
  onPick,
}: {
  title: string;
  entries: PaperEntry[];
  onPick: (e: PaperEntry) => void;
}) {
  if (entries.length === 0) return null;
  return (
    <section>
      <h2 className="mb-3 text-[14px] font-bold uppercase tracking-wide text-muted-foreground">
        {title}
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {entries.map((e) => (
          <PaperCard
            key={`${e.subject.id}-${e.paper.id}`}
            entry={e}
            onClick={() => onPick(e)}
          />
        ))}
      </div>
    </section>
  );
}

function PaperCard({ entry, onClick }: { entry: PaperEntry; onClick: () => void }) {
  const { subject, paper, quota } = entry;
  const chapters = paper.chapters.length;
  // Hide the paper sub-label when the subject has only one paper (e.g. ICT)
  const showPaperBadge = subject.papers.length > 1;
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center gap-3 rounded-2xl border-2 bg-card p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99]"
      style={{ borderColor: `color-mix(in oklab, ${subject.color} 40%, transparent)` }}
    >
      <span
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
        style={{
          background: `color-mix(in oklab, ${subject.color} 18%, transparent)`,
          color: subject.color,
        }}
      >
        <BookOpen className="h-6 w-6" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-[17px] font-bold text-foreground leading-tight">
            {subject.name}
          </p>
          {showPaperBadge && (
            <span
              className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold"
              style={{
                background: `color-mix(in oklab, ${subject.color} 22%, transparent)`,
                color: subject.color,
              }}
            >
              {paper.name}
            </span>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-muted-foreground leading-snug">
          <span className="inline-flex items-center gap-1">
            <FileText className="h-3.5 w-3.5" />
            {chapters}টি অধ্যায়
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {quota}টি প্রশ্ন · {quota} মিনিট
          </span>
        </div>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground group-hover:text-foreground" />
    </button>
  );
}
