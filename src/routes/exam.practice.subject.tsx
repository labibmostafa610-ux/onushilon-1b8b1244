import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { PageShell } from "@/components/PageShell";
import { PageTransition } from "@/components/PageTransition";
import { RequireAuth } from "@/components/RequireAuth";
import { SUBJECTS, type Subject, type Paper } from "@/data/mockTestData";
import { ArrowLeft, BookOpen } from "lucide-react";

export const Route = createFileRoute("/exam/practice/subject")({
  head: () => ({
    meta: [
      { title: "প্র্যাকটিস — বিষয় নির্বাচন" },
      { name: "description", content: "প্র্যাকটিসের জন্য বিষয় ও পত্র বেছে নাও।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <PracticeSubjectPage />
    </RequireAuth>
  ),
});

interface PaperEntry { subject: Subject; paper: Paper }

function PracticeSubjectPage() {
  const navigate = useNavigate();
  const grouped = useMemo(() => {
    const expand = (subjects: Subject[]): PaperEntry[] =>
      subjects.flatMap((s) => s.papers.map((p) => ({ subject: s, paper: p })));
    const science = expand(SUBJECTS.filter((s) => s.category === "science" || s.id === "ict"));
    const common = expand(SUBJECTS.filter((s) => s.category === "common" && s.id !== "ict"));
    const arts = expand(SUBJECTS.filter((s) => s.category === "arts"));
    return { common, science, arts };
  }, []);

  function open(e: PaperEntry) {
    navigate({
      to: "/exam/practice/chapter",
      search: { subject: e.subject.id, paper: e.paper.id },
    });
  }

  return (
    <PageShell title="প্র্যাকটিস">
      <PageTransition>
        <div className="mb-4 flex items-center gap-2">
          <Link
            to="/exam"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
            aria-label="ফেরত যাও"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <p className="text-[15px] text-muted-foreground">ধাপ ১ — বিষয় ও পত্র বেছে নাও</p>
        </div>
        <div className="space-y-6 pb-8">
          <Group title="সাধারণ বিষয়" entries={grouped.common} onPick={open} />
          <Group title="বিজ্ঞান বিভাগ" entries={grouped.science} onPick={open} />
          {grouped.arts.length > 0 && <Group title="মানবিক বিভাগ" entries={grouped.arts} onPick={open} />}
        </div>
      </PageTransition>
    </PageShell>
  );
}

function Group({ title, entries, onPick }: { title: string; entries: PaperEntry[]; onPick: (e: PaperEntry) => void }) {
  if (entries.length === 0) return null;
  return (
    <section>
      <h2 className="mb-3 text-[14px] font-bold uppercase tracking-wide text-muted-foreground">{title}</h2>
      <div className="grid grid-cols-2 gap-3">
        {entries.map((e) => (
          <Card key={`${e.subject.id}-${e.paper.id}`} entry={e} onClick={() => onPick(e)} />
        ))}
      </div>
    </section>
  );
}

function Card({ entry, onClick }: { entry: PaperEntry; onClick: () => void }) {
  const { subject, paper } = entry;
  const showPaper = subject.papers.length > 1;
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex aspect-square w-full flex-col items-center justify-center gap-4 rounded-2xl border-2 bg-card p-5 text-center transition-all hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.95]"
      style={{ borderColor: `color-mix(in oklab, ${subject.color} 40%, transparent)` }}
    >
      <span
        className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl"
        style={{ background: `color-mix(in oklab, ${subject.color} 18%, transparent)`, color: subject.color }}
      >
        <BookOpen className="h-8 w-8" />
      </span>
      <div className="flex flex-col items-center gap-2">
        <p className="text-[20px] font-extrabold leading-tight text-foreground sm:text-[22px]">{subject.name}</p>
        {showPaper && (
          <span
            className="rounded-full px-3 py-1 text-[12px] font-bold"
            style={{ background: `color-mix(in oklab, ${subject.color} 22%, transparent)`, color: subject.color }}
          >
            {paper.name}
          </span>
        )}
      </div>
    </button>
  );
}
