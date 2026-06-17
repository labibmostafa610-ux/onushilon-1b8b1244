import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { PageShell } from "@/components/PageShell";
import { PageTransition } from "@/components/PageTransition";
import { RequireAuth } from "@/components/RequireAuth";
import { SUBJECTS, type Subject, type Paper } from "@/data/mockTestData";
import { ArrowLeft, BookOpen } from "lucide-react";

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
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2">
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
  const { subject, paper } = entry;
  // Hide the paper sub-label when the subject has only one paper (e.g. ICT)
  const showPaperBadge = subject.papers.length > 1;
  // Isolate each card on its own GPU layer to prevent Android Chromium
  // tile-rasterization tearing (green scanlines) across adjacent cards.
  const layerStyle = {
    transform: "translateZ(0)",
    willChange: "transform",
    contain: "paint" as const,
    backgroundColor: "var(--card)",
    borderColor: subject.color,
  };
  const tintStyle = {
    backgroundColor: subject.color,
    color: subject.color,
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative isolate flex aspect-square w-full flex-col items-center justify-center gap-4 overflow-hidden rounded-2xl border-2 p-5 text-center transition-transform duration-150 active:scale-[0.98]"
      style={layerStyle}
    >
      <span
        className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl"
        style={{ color: subject.color }}
      >
        <span
          className="absolute inset-0 rounded-2xl opacity-20"
          style={tintStyle}
          aria-hidden="true"
        />
        <BookOpen className="relative h-8 w-8" />
      </span>
      <div className="relative flex flex-col items-center gap-2">
        <p className="text-[20px] font-extrabold leading-tight text-foreground sm:text-[22px]">
          {subject.name}
        </p>
        {showPaperBadge && (
          <span
            className="relative overflow-hidden rounded-full px-3 py-1 text-[12px] font-bold"
            style={{ color: subject.color }}
          >
            <span
              className="absolute inset-0 rounded-full opacity-25"
              style={tintStyle}
              aria-hidden="true"
            />
            <span className="relative">{paper.name}</span>
          </span>
        )}
      </div>
    </button>
  );
}
