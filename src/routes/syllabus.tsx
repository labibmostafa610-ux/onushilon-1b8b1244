import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useRevisionSyllabus } from "@/hooks/useRevisionSyllabus";
import {
  createSyllabus,
  deleteSyllabus,
  progressPct,
  setChapterCompleted,
  daysRemaining,
  type RevisionSyllabus,
} from "@/lib/revisionSyllabus";
import { SCIENCE_SUBJECTS } from "@/data/scienceCatalog";
import { ChevronLeft, Plus, Trash2, Sparkles, CheckCircle2, Circle, BookOpen, Timer } from "lucide-react";
import { toast } from "sonner";
import { MathText } from "@/components/MathText";

export const Route = createFileRoute("/syllabus")({
  head: () => ({
    meta: [
      { title: "সিলেবাস — অনুশীলন" },
      { name: "description", content: "Science বিষয়ের অধ্যায় বেছে নিজের Exam Syllabus বানাও ও progress ট্র্যাক করো।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <SyllabusPage />
    </RequireAuth>
  ),
});

function SyllabusPage() {
  const { items } = useRevisionSyllabus();

  return (
    <PageShell title="Revision Syllabus">
      <Link
        to="/dashboard"
        className="mb-4 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> ড্যাশবোর্ডে ফিরে যাও
      </Link>

      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-bold text-foreground">আমার Exam Syllabus</h2>
          <p className="text-[12px] text-muted-foreground">
            Science বিষয়ের অধ্যায় বেছে syllabus বানাও।
          </p>
        </div>
        <CreateSyllabusButton />
      </div>

      {items.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="space-y-4 pb-6">
          {items.map((s) => (
            <SyllabusCard key={s.id} syllabus={s} />
          ))}
        </div>
      )}
    </PageShell>
  );
}

function EmptyState() {
  return (
    <div className="rounded-2xl border-2 border-dashed border-border bg-muted/30 p-8 text-center">
      <BookOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
      <p className="mb-1 text-[15px] font-bold text-foreground">এখনো কোনো syllabus নেই</p>
      <p className="text-[13px] text-muted-foreground">
        উপরের <span className="font-semibold">"Create Exam Syllabus"</span> বাটন চেপে শুরু করো।
      </p>
    </div>
  );
}

// --------- Card with progress + expandable chapter checklist ----------
function SyllabusCard({ syllabus }: { syllabus: RevisionSyllabus }) {
  const pct = progressPct(syllabus);
  const doneCount = syllabus.chapters.filter((c) => c.completed).length;

  return (
    <section
      className="rounded-2xl border-2 bg-card p-4 transition-shadow hover:shadow-md"
      style={{ borderColor: "color-mix(in oklab, var(--success) 35%, transparent)" }}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-[17px] font-bold text-foreground">
            <MathText>{syllabus.name}</MathText>
          </h3>
          <p className="text-[12px] text-muted-foreground">
            {doneCount}/{syllabus.chapters.length} অধ্যায় সম্পন্ন
          </p>
          {daysRemaining(syllabus) !== null && (
            <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-bold text-warning">
              <Timer className="h-3 w-3" /> বাকি {daysRemaining(syllabus)} দিন
            </p>
          )}
        </div>
        <button
          onClick={() => {
            if (confirm("এই syllabus মুছে ফেলবে?")) {
              deleteSyllabus(syllabus.id);
              toast.success("Syllabus মুছে ফেলা হয়েছে");
            }
          }}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          aria-label="মুছো"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-3 flex items-center gap-3">
        <Progress value={pct} className="h-2 flex-1" />
        <span className="text-[13px] font-bold text-success">{pct}% Completed</span>
      </div>

      <Accordion type="single" collapsible>
        <AccordionItem value="chapters" className="border-none">
          <AccordionTrigger className="py-2 text-[13px] font-semibold text-foreground hover:no-underline">
            অধ্যায় তালিকা দেখো
          </AccordionTrigger>
          <AccordionContent>
            <ChapterChecklist syllabus={syllabus} />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </section>
  );
}

function ChapterChecklist({ syllabus }: { syllabus: RevisionSyllabus }) {
  // Group by subject -> paper for nicer display.
  const grouped = useMemo(() => {
    const map = new Map<string, Map<string, typeof syllabus.chapters>>();
    syllabus.chapters.forEach((c) => {
      const subj = map.get(c.subjectId) ?? new Map<string, typeof syllabus.chapters>();
      const paper = subj.get(c.paperId) ?? [];
      paper.push(c);
      subj.set(c.paperId, paper);
      map.set(c.subjectId, subj);
    });
    return map;
  }, [syllabus.chapters]);

  if (syllabus.chapters.length === 0) {
    return <p className="text-[12px] text-muted-foreground">কোনো অধ্যায় বাছাই করা হয়নি।</p>;
  }

  return (
    <div className="space-y-3">
      {Array.from(grouped.entries()).map(([subjectId, papers]) => {
        const subj = SCIENCE_SUBJECTS.find((s) => s.id === subjectId);
        if (!subj) return null;
        return (
          <div key={subjectId} className="rounded-lg border border-border/60 bg-background/40 p-2.5">
            <h4 className="mb-2 flex items-center gap-2 text-[13px] font-bold text-foreground">
              <span aria-hidden>{subj.emoji}</span>
              {subj.name}
            </h4>
            {Array.from(papers.entries()).map(([paperId, chs]) => {
              const paper = subj.papers.find((p) => p.id === paperId);
              const ordered = [...chs].sort((a, b) => a.index - b.index);
              return (
                <div key={paperId} className="mb-2 last:mb-0">
                  <p className="mb-1 text-[11px] font-semibold uppercase text-muted-foreground">
                    {paper?.name ?? ""}
                  </p>
                  <ul className="space-y-1">
                    {ordered.map((c) => (
                      <li
                        key={c.chapterId}
                        className={
                          "flex items-center gap-2 rounded-md border px-2 py-1.5 text-[13px] " +
                          (c.completed
                            ? "border-success/40 bg-success/10 text-success"
                            : "border-border bg-card text-foreground")
                        }
                      >
                        <button
                          onClick={() =>
                            setChapterCompleted(syllabus.id, c.chapterId, !c.completed)
                          }
                          aria-label={c.completed ? "Pending করো" : "Complete করো"}
                          className="shrink-0"
                        >
                          {c.completed ? (
                            <CheckCircle2 className="h-4 w-4 text-success" />
                          ) : (
                            <Circle className="h-4 w-4 text-muted-foreground" />
                          )}
                        </button>
                        <span className="shrink-0 text-[11px] font-semibold opacity-70">
                          {c.index}.
                        </span>
                        <span className={"flex-1 " + (c.completed ? "line-through" : "")}>
                          <MathText>{c.name.split("—")[1]?.trim() ?? c.name}</MathText>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// --------- Create Syllabus modal ----------
function CreateSyllabusButton() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [examDate, setExamDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());

  function toggle(chapterId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(chapterId)) next.delete(chapterId);
      else next.add(chapterId);
      return next;
    });
  }

  function toggleSubject(subjectId: string, allChapterIds: string[]) {
    setSelected((prev) => {
      const next = new Set(prev);
      const allSelected = allChapterIds.every((id) => next.has(id));
      if (allSelected) allChapterIds.forEach((id) => next.delete(id));
      else allChapterIds.forEach((id) => next.add(id));
      return next;
    });
  }

  function handleSave() {
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Syllabus-এর একটি নাম দাও");
      return;
    }
    if (selected.size === 0) {
      toast.error("কমপক্ষে একটি অধ্যায় বেছে নাও");
      return;
    }
    createSyllabus(trimmed, Array.from(selected), { examDate });
    toast.success("Syllabus তৈরি হয়েছে");
    setName("");
    setSelected(new Set());
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="shrink-0 bg-success text-success-foreground hover:bg-success/90">
          <Plus className="mr-1 h-4 w-4" /> Create Exam Syllabus
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-hidden p-0">
        <DialogHeader className="border-b border-border bg-muted/30 p-4">
          <DialogTitle className="flex items-center gap-2 text-[16px]">
            <Sparkles className="h-4 w-4 text-success" />
            নতুন Exam Syllabus
          </DialogTitle>
          <DialogDescription className="text-[12px]">
            Science বিষয় থেকে অধ্যায় বেছে নাও। শুধু নির্বাচিতগুলো progress-এ গণনা হবে।
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 overflow-y-auto px-4 py-3" style={{ maxHeight: "55vh" }}>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-muted-foreground">
              Syllabus-এর নাম
            </label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="যেমন: Engineering Model Test 1"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-semibold text-muted-foreground">
              🗓 পরীক্ষার তারিখ
            </label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <Accordion type="multiple" className="space-y-2">
            {SCIENCE_SUBJECTS.map((subj) => {
              const allIds = subj.papers.flatMap((p) => p.chapters.map((c) => c.id));
              const subjSelectedCount = allIds.filter((id) => selected.has(id)).length;
              return (
                <AccordionItem
                  key={subj.id}
                  value={subj.id}
                  className="rounded-xl border border-border bg-card"
                >
                  <AccordionTrigger className="px-3 py-2 hover:no-underline">
                    <span className="flex items-center gap-2 text-[14px] font-semibold text-foreground">
                      <span aria-hidden>{subj.emoji}</span>
                      {subj.name}
                      {subjSelectedCount > 0 && (
                        <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-bold text-success">
                          {subjSelectedCount}
                        </span>
                      )}
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="px-3 pb-3">
                    <button
                      type="button"
                      onClick={() => toggleSubject(subj.id, allIds)}
                      className="mb-2 text-[11px] font-semibold text-success underline"
                    >
                      {allIds.every((id) => selected.has(id)) ? "সব uncheck" : "সব check করো"}
                    </button>
                    {subj.papers.map((paper) => (
                      <div key={paper.id} className="mb-2 last:mb-0">
                        <p className="mb-1 text-[11px] font-semibold uppercase text-muted-foreground">
                          {paper.name}
                        </p>
                        <ul className="space-y-1">
                          {paper.chapters.map((c) => (
                            <li
                              key={c.id}
                              className="flex items-center gap-2 rounded-md border border-border/60 bg-background/40 px-2 py-1.5"
                            >
                              <Checkbox
                                checked={selected.has(c.id)}
                                onCheckedChange={() => toggle(c.id)}
                                id={`chk-${c.id}`}
                              />
                              <label
                                htmlFor={`chk-${c.id}`}
                                className="flex-1 cursor-pointer text-[13px] text-foreground"
                              >
                                <span className="mr-1 text-[11px] font-semibold opacity-70">
                                  {c.index}.
                                </span>
                                <MathText>{c.name}</MathText>
                              </label>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        </div>

        <DialogFooter className="border-t border-border bg-muted/30 p-3">
          <p className="mr-auto self-center text-[12px] text-muted-foreground">
            নির্বাচিত: <span className="font-bold text-foreground">{selected.size}</span> অধ্যায়
          </p>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            বাতিল
          </Button>
          <Button size="sm" onClick={handleSave} className="bg-success text-success-foreground hover:bg-success/90">
            Save Syllabus
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
