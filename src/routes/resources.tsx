import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import {
  Search,
  BookOpen,
  Download,
  Sparkles,
  GraduationCap,
  FileStack,
  ChevronDown,
  ChevronUp,
  University,
  Stethoscope,
  Cog,
  School,
  Library,
  ArrowLeft,
  NotebookPen,
  FileText,
  Loader2,
} from "lucide-react";
import { useState, useMemo, useEffect } from "react";
import { books, medicalBooks, engineeringBooks, type Book } from "@/data/booksData";
import { toDrivePreviewUrl, toDriveDownloadUrl } from "@/lib/driveUrl";
import { SUBJECTS } from "@/data/mockTestData";
import { supabaseLovable } from "@/integrations/supabase/lovable-cloud";
import { toast } from "sonner";

export const Route = createFileRoute("/resources")({
  head: () => ({
    meta: [
      { title: "রিসোর্স লাইব্রেরি — অনুশীলন" },
      { name: "description", content: "এসএসসি ও এইচএসসি বই, গাইড, টেস্ট পেপার এবং প্রশ্ন ব্যাংক একসাথে।" },
    ],
  }),
  component: ResourcesPage,
});

// SSC books — 4 core science subjects
const sscBooks: Book[] = [
  {
    id: "ssc-physics",
    subject: "পদার্থবিজ্ঞান",
    fullTitle: "এসএসসি পদার্থবিজ্ঞান",
    color: "var(--chart-4)",
    pdf_url: "#",
  },
  {
    id: "ssc-chemistry",
    subject: "রসায়ন",
    fullTitle: "এসএসসি রসায়ন",
    color: "var(--chart-1)",
    pdf_url: "#",
  },
  {
    id: "ssc-math",
    subject: "গণিত",
    fullTitle: "এসএসসি গণিত",
    color: "var(--chart-3)",
    pdf_url: "#",
  },
  {
    id: "ssc-biology",
    subject: "জীববিজ্ঞান",
    fullTitle: "এসএসসি জীববিজ্ঞান",
    color: "var(--chart-5)",
    pdf_url: "#",
  },
];

const hscGuides = [
  { id: "g-physics", title: "পদার্থবিজ্ঞান গাইড", subject: "পদার্থবিজ্ঞান" },
  { id: "g-chemistry", title: "রসায়ন গাইড", subject: "রসায়ন" },
  { id: "g-math", title: "উচ্চতর গণিত গাইড", subject: "গণিত" },
  { id: "tp-2024", title: "টেস্ট পেপার ২০২৪", subject: "সকল বোর্ড" },
  { id: "tp-2023", title: "টেস্ট পেপার ২০২৩", subject: "সকল বোর্ড" },
];

const questionBankCategories = [
  {
    id: "varsity",
    title: "ভার্সিটি প্রশ্ন ব্যাংক",
    desc: "ঢাবি, রাবি, চবি সহ সব পাবলিক ভার্সিটি",
    icon: University,
    tone: "var(--chart-2)",
  },
  {
    id: "engineering",
    title: "ইঞ্জিনিয়ারিং প্রশ্ন ব্যাংক",
    desc: "বুয়েট, কুয়েট, রুয়েট, চুয়েট",
    icon: Cog,
    tone: "var(--chart-3)",
  },
  {
    id: "medical",
    title: "মেডিকেল প্রশ্ন ব্যাংক",
    desc: "মেডিকেল ও ডেন্টাল ভর্তি পরীক্ষা",
    icon: Stethoscope,
    tone: "var(--chart-1)",
  },
];

function ResourcesPage() {
  const [activeCategory, setActiveCategory] = useState<null | "engineering" | "medical" | "varsity">(null);
  const [query, setQuery] = useState("");
  // Mutually exclusive level selector — SSC / HSC / Hand Notes
  const [activeLevel, setActiveLevel] = useState<"ssc" | "hsc" | "notes">("ssc");
  const sscOpen = activeLevel === "ssc";
  const hscOpen = activeLevel === "hsc";
  const notesOpen = activeLevel === "notes";
  const selectLevel = (lvl: "ssc" | "hsc" | "notes") => setActiveLevel((cur) => (cur === lvl ? cur : lvl));
  const [hscBooksOpen, setHscBooksOpen] = useState(false);
  const [hscGuidesOpen, setHscGuidesOpen] = useState(false);

  const q = query.trim().toLowerCase();
  const filterBooks = (list: Book[]) =>
    !q ? list : list.filter((b) => b.fullTitle.toLowerCase().includes(q) || b.subject.toLowerCase().includes(q));

  const filteredSsc = useMemo(() => filterBooks(sscBooks), [q]);
  const filteredHsc = useMemo(() => filterBooks(books), [q]);


  // Sub-view: render category detail with books grid
  if (activeCategory) {
    const categoryConfig = {
      engineering: {
        title: "ইঞ্জিনিয়ারিং প্রশ্ন ব্যাংক",
        subtitle: "কনসেপ্ট বুক ও মাস্টার Q.B.",
        icon: <Cog className="h-5 w-5" />,
        tone: "var(--chart-3)",
        list: engineeringBooks,
      },
      medical: {
        title: "মেডিকেল প্রশ্ন ব্যাংক",
        subtitle: "রেটিনা ডাইজেস্ট ও মাস্টার",
        icon: <Stethoscope className="h-5 w-5" />,
        tone: "var(--chart-1)",
        list: medicalBooks,
      },
      varsity: {
        title: "ভার্সিটি প্রশ্ন ব্যাংক",
        subtitle: "ঢাবি, রাবি, চবি সহ সব পাবলিক ভার্সিটি",
        icon: <University className="h-5 w-5" />,
        tone: "var(--chart-2)",
        list: [] as Book[],
      },
    }[activeCategory];

    return (
      <PageShell title={categoryConfig.title}>
        <button
          onClick={() => setActiveCategory(null)}
          className="mb-4 inline-flex items-center gap-2 text-[18px] font-semibold text-brand hover:opacity-80"
        >
          <ArrowLeft className="h-4 w-4" /> রিসোর্স লাইব্রেরি
        </button>

        <section
          className="mb-6 rounded-2xl border-2 bg-card/50 p-4"
          style={{ borderColor: `color-mix(in oklab, ${categoryConfig.tone} 40%, transparent)` }}
        >
          <div className="mb-4 flex items-center gap-3">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-xl"
              style={{
                background: `color-mix(in oklab, ${categoryConfig.tone} 18%, transparent)`,
                color: categoryConfig.tone,
              }}
            >
              {categoryConfig.icon}
            </span>
            <div>
              <p className="text-[20px] font-bold text-foreground leading-tight">{categoryConfig.subtitle}</p>
              <p className="text-[18px] text-muted-foreground leading-snug">
                {categoryConfig.list.length.toLocaleString("bn-BD")} টি বই
              </p>
            </div>
          </div>

          {categoryConfig.list.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-card/50 p-6 text-center text-[18px] text-muted-foreground">
              শীঘ্রই আসছে
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {categoryConfig.list.map((b) => (
                <BookCard key={b.id} book={b} />
              ))}
            </div>
          )}
        </section>
      </PageShell>
    );
  }

  return (
    <PageShell title="রিসোর্স লাইব্রেরি">
      {/* Search */}
      <div className="relative mb-5">
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="রিসোর্স খুঁজুন"
          className="w-full rounded-2xl border border-border bg-card py-3.5 pl-11 pr-4 text-[18px] text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
        />
      </div>

      {/* SSC / HSC selector — exclusive segment behavior */}
      <SegmentHeader
        open={sscOpen}
        active={sscOpen}
        onToggle={() => selectLevel("ssc")}
        title="এসএসসি"
        subtitle={`${sscBooks.length.toLocaleString("bn-BD")} টি বই`}
        tone="var(--chart-2)"
        icon={<School className="h-5 w-5" />}
      />
      {sscOpen && (
        <section
          className="mb-5 rounded-2xl border-2 bg-card/50 p-4 animate-fade-in"
          style={{ borderColor: "color-mix(in oklab, var(--chart-2) 35%, transparent)" }}
        >
          {filteredSsc.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-card/50 p-6 text-center text-[18px] text-muted-foreground">
              কোনো বই পাওয়া যায়নি
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {filteredSsc.map((b) => (
                <BookCard key={b.id} book={b} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* HSC Segment */}
      <SegmentHeader
        open={hscOpen}
        active={hscOpen}
        onToggle={() => selectLevel("hsc")}
        title="এইচএসসি"
        subtitle={`${books.length.toLocaleString("bn-BD")} টি বই + টেস্ট পেপার`}
        tone="var(--chart-4)"
        icon={<GraduationCap className="h-5 w-5" />}
      />
      {hscOpen && (
        <section
          className="mb-5 space-y-3 rounded-2xl border-2 bg-card/50 p-4"
          style={{ borderColor: "color-mix(in oklab, var(--chart-4) 35%, transparent)" }}
        >
          {/* Academic Books inside HSC */}
          <SubAccordion
            open={hscBooksOpen}
            onToggle={() => setHscBooksOpen((v) => !v)}
            tone="var(--chart-4)"
            icon={<Library className="h-4 w-4" />}
            title="একাডেমিক বুকস"
            count={`${books.length.toLocaleString("bn-BD")} টি`}
          >
            {filteredHsc.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-card/50 p-6 text-center text-[18px] text-muted-foreground">
                কোনো বই পাওয়া যায়নি
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {filteredHsc.map((b) => (
                  <BookCard key={b.id} book={b} />
                ))}
              </div>
            )}
          </SubAccordion>

          {/* Guides & Test Papers inside HSC */}
          <SubAccordion
            open={hscGuidesOpen}
            onToggle={() => setHscGuidesOpen((v) => !v)}
            tone="var(--chart-5)"
            icon={<GraduationCap className="h-4 w-4" />}
            title="গাইড ও টেস্ট পেপার"
            count={`${hscGuides.length.toLocaleString("bn-BD")} টি`}
          >
            <div className="space-y-2">
              {hscGuides.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center gap-3 rounded-xl border border-border bg-card p-3"
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      background: "color-mix(in oklab, var(--chart-5) 15%, transparent)",
                      color: "var(--chart-5)",
                    }}
                  >
                    <GraduationCap className="h-5 w-5" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[20px] font-semibold text-foreground truncate leading-tight">{g.title}</p>
                    <p className="text-[18px] text-muted-foreground truncate">{g.subject}</p>
                  </div>
                  <span className="text-[18px] font-semibold text-brand">খুলুন →</span>
                </div>
              ))}
            </div>
          </SubAccordion>
        </section>
      )}

      {/* হ্যান্ড নোট Segment */}
      <SegmentHeader
        open={notesOpen}
        active={notesOpen}
        onToggle={() => selectLevel("notes")}
        title="হ্যান্ড নোট"
        subtitle="চ্যাপ্টার ভিত্তিক পিডিএফ নোট"
        tone="var(--chart-1)"
        icon={<NotebookPen className="h-5 w-5" />}
      />
      {notesOpen && (
        <section
          className="mb-5 rounded-2xl border-2 bg-card/50 p-4 animate-fade-in"
          style={{ borderColor: "color-mix(in oklab, var(--chart-1) 35%, transparent)" }}
        >
          <HandNotesSegment query={q} />
        </section>
      )}



      {/* Question Bank */}
      <section
        className="mb-6 rounded-2xl border-2 bg-card p-4"
        style={{ borderColor: "color-mix(in oklab, var(--chart-1) 50%, transparent)" }}
      >
        <div className="mb-4 flex items-center gap-2">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{
              background: "color-mix(in oklab, var(--chart-1) 18%, transparent)",
              color: "var(--chart-1)",
            }}
          >
            <FileStack className="h-5 w-5" />
          </span>
          <h2 className="text-[20px] font-bold text-foreground">প্রশ্ন ব্যাংক</h2>
        </div>
        <div className="space-y-3">
          {questionBankCategories.map((qb) => {
            const Icon = qb.icon;
            return (
              <button
                key={qb.id}
                onClick={() => setActiveCategory(qb.id as "engineering" | "medical" | "varsity")}
                className="flex w-full items-center gap-4 rounded-xl border-2 bg-background/40 p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md"
                style={{ borderColor: `color-mix(in oklab, ${qb.tone} 35%, transparent)` }}
              >
                <span
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    background: `color-mix(in oklab, ${qb.tone} 18%, transparent)`,
                    color: qb.tone,
                  }}
                >
                  <Icon className="h-6 w-6" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[20px] font-bold text-foreground leading-tight">{qb.title}</p>
                  <p className="mt-1 text-[18px] text-muted-foreground leading-snug">{qb.desc}</p>
                </div>
                <span className="text-[18px] font-semibold text-brand">→</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* AI bubble */}
      <div className="flex items-start gap-3 rounded-2xl border border-brand/20 bg-accent/40 p-4">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-brand-foreground">
          <Sparkles className="h-4 w-4" />
        </span>
        <p className="text-[18px] text-foreground">আজ আমরা নতুন কী শিখবো? 📚</p>
      </div>
    </PageShell>
  );
}

function SegmentHeader({
  open,
  active = false,
  onToggle,
  title,
  subtitle,
  tone,
  icon,
}: {
  open: boolean;
  active?: boolean;
  onToggle: () => void;
  title: string;
  subtitle: string;
  tone: string;
  icon: React.ReactNode;
}) {
  const isActive = active || open;
  return (
    <button
      onClick={onToggle}
      aria-expanded={open}
      aria-pressed={isActive}
      className="mb-3 flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.97] active:translate-y-0"
      style={{
        background: isActive
          ? `color-mix(in oklab, ${tone} 14%, var(--card))`
          : "var(--card)",
        borderColor: isActive
          ? tone
          : `color-mix(in oklab, ${tone} 30%, transparent)`,
        boxShadow: isActive
          ? `0 6px 20px -10px color-mix(in oklab, ${tone} 70%, transparent), inset 0 0 0 1px color-mix(in oklab, ${tone} 40%, transparent)`
          : undefined,
      }}
    >
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200"
        style={{
          background: `color-mix(in oklab, ${tone} ${isActive ? 28 : 18}%, transparent)`,
          color: tone,
          transform: isActive ? "scale(1.05)" : undefined,
        }}
      >
        {icon}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[20px] font-bold text-foreground leading-tight">{title}</p>
        <p className="mt-0.5 text-[18px] text-muted-foreground leading-snug">{subtitle}</p>
      </div>
      {isActive && (
        <span
          className="hidden sm:inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-bold uppercase tracking-wide"
          style={{
            background: `color-mix(in oklab, ${tone} 22%, transparent)`,
            color: tone,
          }}
        >
          Active
        </span>
      )}
      {open ? <ChevronUp className="h-5 w-5 text-brand" /> : <ChevronDown className="h-5 w-5 text-brand" />}
    </button>
  );
}

function SubAccordion({
  open,
  onToggle,
  tone,
  icon,
  title,
  count,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  tone: string;
  icon: React.ReactNode;
  title: string;
  count: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="rounded-xl border bg-card"
      style={{ borderColor: `color-mix(in oklab, ${tone} 30%, transparent)` }}
    >
      <button
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-3 text-left"
      >
        <span
          className="flex h-9 w-9 items-center justify-center rounded-lg"
          style={{
            background: `color-mix(in oklab, ${tone} 18%, transparent)`,
            color: tone,
          }}
        >
          {icon}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-[20px] font-bold text-foreground leading-tight">{title}</p>
          <p className="text-[18px] text-muted-foreground leading-snug">{count}</p>
        </div>
        {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
      </button>
      {open && <div className="border-t border-border/60 p-3">{children}</div>}
    </div>
  );
}

function BookCard({ book: b }: { book: Book }) {
  const isUsable = !!b.pdf_url && b.pdf_url !== "#";
  const previewUrl = isUsable ? toDrivePreviewUrl(b.pdf_url) : "#";
  const downloadUrl = isUsable ? toDriveDownloadUrl(b.pdf_url) : "#";
  return (
    <div className="group overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg dark:shadow-none dark:hover:shadow-[0_8px_24px_-8px_color-mix(in_oklab,var(--brand)_25%,transparent)]">
      <div
        className="relative flex aspect-[3/4] flex-col justify-between p-3 text-white"
        style={{
          background: `linear-gradient(160deg, ${b.color}, color-mix(in oklab, ${b.color} 55%, black))`,
        }}
      >
        <div className="flex items-start justify-between">
          <BookOpen className="h-4 w-4 opacity-80" />
          {b.paper && (
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm">
              {b.paper}
            </span>
          )}
        </div>
        <div>
          <p className="text-sm font-bold leading-tight text-balance drop-shadow-sm">{b.subject}</p>
          {b.paper && <p className="mt-0.5 text-[11px] font-medium opacity-90">{b.paper}</p>}
        </div>
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-black/25" />
      </div>
      <div className="flex items-center gap-1.5 p-2.5">
        <a
          href={previewUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!isUsable}
          onClick={(e) => { if (!isUsable) e.preventDefault(); }}
          className={"flex-1 rounded-lg bg-brand px-2 py-1.5 text-center text-xs font-semibold text-brand-foreground transition-opacity hover:opacity-90 " + (!isUsable ? "pointer-events-none opacity-50" : "")}
        >
          পড়ুন
        </a>
        <a
          href={downloadUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${b.fullTitle} ডাউনলোড করুন`}
          aria-disabled={!isUsable}
          onClick={(e) => { if (!isUsable) e.preventDefault(); }}
          className={"flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground " + (!isUsable ? "pointer-events-none opacity-50" : "")}
        >
          <Download className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}

interface NoteRow {
  id: string;
  subject_id: string;
  paper_id: string;
  chapter_id: string;
  title: string;
  description: string | null;
  storage_path: string;
  created_at: string;
}

function HandNotesSegment({ query }: { query: string }) {
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data, error } = await supabaseLovable
        .from("notes")
        .select("id,subject_id,paper_id,chapter_id,title,description,storage_path,created_at")
        .order("created_at", { ascending: false });
      if (error) toast.error(error.message);
      setNotes((data as NoteRow[]) ?? []);
      setLoading(false);
    })();
  }, []);

  const labelFor = (n: NoteRow) => {
    const s = SUBJECTS.find((x) => x.id === n.subject_id);
    const p = s?.papers.find((x) => x.id === n.paper_id);
    const c = p?.chapters.find((x) => x.id === n.chapter_id);
    return `${s?.name ?? n.subject_id} · ${p?.name ?? n.paper_id} · ${c?.name ?? n.chapter_id}`;
  };

  const filtered = useMemo(() => {
    if (!query) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(query) ||
        (n.description?.toLowerCase().includes(query) ?? false) ||
        labelFor(n).toLowerCase().includes(query),
    );
  }, [notes, query]);

  async function openNote(n: NoteRow) {
    setOpeningId(n.id);
    try {
      const { data, error } = await supabaseLovable.storage
        .from("notes-pdfs")
        .createSignedUrl(n.storage_path, 60 * 60);
      if (error || !data) throw new Error(error?.message ?? "Could not open");
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (e: any) {
      toast.error(e?.message ?? "Could not open");
    } finally {
      setOpeningId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 p-6 text-[16px] text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> লোড হচ্ছে…
      </div>
    );
  }

  if (filtered.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-card/50 p-6 text-center text-[16px] text-muted-foreground">
        এখনো কোনো হ্যান্ড নোট আপলোড হয়নি
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {filtered.map((n) => (
        <li
          key={n.id}
          className="flex items-start gap-3 rounded-xl border border-border bg-card p-3"
        >
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
            style={{
              background: "color-mix(in oklab, var(--chart-1) 18%, transparent)",
              color: "var(--chart-1)",
            }}
          >
            <FileText className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[18px] font-bold text-foreground leading-tight">{n.title}</p>
            <p className="truncate text-[14px] text-muted-foreground">{labelFor(n)}</p>
            {n.description && (
              <p className="mt-1 line-clamp-2 text-[13px] text-muted-foreground">{n.description}</p>
            )}
          </div>
          <button
            onClick={() => openNote(n)}
            disabled={openingId === n.id}
            className="flex shrink-0 items-center gap-1 rounded-lg bg-brand px-3 py-2 text-[13px] font-semibold text-brand-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {openingId === n.id ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            খুলুন
          </button>
        </li>
      ))}
    </ul>
  );
}
