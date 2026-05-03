import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useCallback } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ChevronLeft,
  Plus,
  Trash2,
  Pencil,
  BookOpen,
  ChevronRight,
  ArrowLeft,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import {
  addSavedSyllabus,
  updateSavedSyllabus,
  deleteSavedSyllabus,
  useSavedSyllabi,
  type SavedSyllabus,
  type SyllabusSelection,
} from "@/lib/onushilonStore";
import {
  SCIENCE_SUBJECTS,
  type ScienceSubject,
  type SciencePaper,
} from "@/data/scienceCatalog";

export const Route = createFileRoute("/syllabus")({
  head: () => ({
    meta: [
      { title: "সিলেবাস ট্র্যাকার — অনুশীলন" },
      { name: "description", content: "প্রতিটি বিষয়ের অগ্রগতি ট্র্যাক করো।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <SyllabusPage />
    </RequireAuth>
  ),
});

// Subject colors for vibrant cards
const SUBJECT_COLORS: Record<string, { bg: string; border: string; accent: string }> = {
  physics: { bg: "bg-sky-50", border: "border-sky-300", accent: "from-sky-400 to-blue-500" },
  chemistry: { bg: "bg-emerald-50", border: "border-emerald-300", accent: "from-emerald-400 to-green-500" },
  higher_math: { bg: "bg-violet-50", border: "border-violet-300", accent: "from-violet-400 to-purple-500" },
  biology: { bg: "bg-rose-50", border: "border-rose-300", accent: "from-rose-400 to-pink-500" },
  ict: { bg: "bg-amber-50", border: "border-amber-300", accent: "from-amber-400 to-orange-500" },
  bangla: { bg: "bg-teal-50", border: "border-teal-300", accent: "from-teal-400 to-cyan-500" },
  english: { bg: "bg-indigo-50", border: "border-indigo-300", accent: "from-indigo-400 to-blue-500" },
};

function getColor(subjectId: string) {
  return SUBJECT_COLORS[subjectId] ?? { bg: "bg-gray-50", border: "border-gray-300", accent: "from-gray-400 to-gray-500" };
}

// Flatten subjects into paper-level items for the popup
type PaperItem = { subject: ScienceSubject; paper: SciencePaper; key: string; label: string };
function getAllPaperItems(): PaperItem[] {
  const items: PaperItem[] = [];
  for (const s of SCIENCE_SUBJECTS) {
    for (const p of s.papers) {
      items.push({
        subject: s,
        paper: p,
        key: `${s.id}|${p.id}`,
        label: s.papers.length > 1 ? `${s.emoji} ${s.name} (${p.name})` : `${s.emoji} ${s.name}`,
      });
    }
  }
  return items;
}

const ALL_PAPERS = getAllPaperItems();

function SyllabusPage() {
  const saved = useSavedSyllabi();
  const [createOpen, setCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);

  const editingSyllabus = editingId ? saved.find((s) => s.id === editingId) ?? null : null;
  const viewingSyllabus = viewingId ? saved.find((s) => s.id === viewingId) ?? null : null;

  return (
    <PageShell title="সিলেবাস ট্র্যাকার">
      <div className="mb-3">
        <Button asChild variant="ghost" size="sm">
          <Link to="/dashboard">
            <ChevronLeft className="size-4" /> ড্যাশবোর্ড
          </Link>
        </Button>
      </div>

      <div className="space-y-8">
        {/* ── Section 1: Add New Syllabus ── */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold text-black">📚 নতুন সিলেবাস যোগ করুন</h2>
          </div>
          <button
            onClick={() => { setEditingId(null); setCreateOpen(true); }}
            className="w-full sm:w-auto flex items-center gap-2 px-6 py-3 rounded-xl text-white font-semibold shadow-lg bg-gradient-to-r from-violet-500 to-pink-500 hover:from-violet-600 hover:to-pink-600 transition-all hover:shadow-xl"
          >
            <Plus className="size-5" /> নতুন সিলেবাস যোগ করুন
          </button>
        </section>

        {/* ── Section 2: Your Syllabus ── */}
        <section>
          <h2 className="text-2xl font-bold text-black mb-4">📋 আপনার সিলেবাসসমূহ</h2>
          {saved.length === 0 ? (
            <div className="border-2 border-dashed border-gray-300 rounded-2xl p-10 text-center text-gray-500">
              <BookOpen className="mx-auto size-10 mb-3 text-gray-400" />
              <p className="text-lg">এখনো কোনো সিলেবাস নেই।</p>
              <p className="text-sm mt-1">উপরের বাটন থেকে নতুন সিলেবাস যোগ করুন।</p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {saved.map((s, i) => {
                const gradients = [
                  "from-sky-400 to-blue-500",
                  "from-emerald-400 to-teal-500",
                  "from-violet-400 to-purple-500",
                  "from-rose-400 to-pink-500",
                  "from-amber-400 to-orange-500",
                  "from-indigo-400 to-blue-600",
                ];
                const grad = gradients[i % gradients.length];
                const totalChapters = s.selections.reduce((sum, sel) => sum + sel.chapterIds.length, 0);
                const subjectCount = new Set(s.selections.map((sel) => sel.subjectId)).size;

                return (
                  <div
                    key={s.id}
                    className="rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-shadow cursor-pointer border border-gray-100"
                    onClick={() => setViewingId(s.id)}
                  >
                    <div className={`bg-gradient-to-r ${grad} px-5 py-4 text-white`}>
                      <h3 className="text-lg font-bold truncate">{s.examName}</h3>
                      <p className="text-sm opacity-90 mt-1">
                        {new Date(s.createdAt).toLocaleDateString("bn-BD")}
                      </p>
                    </div>
                    <div className="bg-white px-5 py-3 flex items-center justify-between">
                      <div className="text-sm text-gray-600">
                        <span className="font-medium text-black">{subjectCount}</span> বিষয় ·{" "}
                        <span className="font-medium text-black">{totalChapters}</span> অধ্যায়
                      </div>
                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8"
                          onClick={(e) => { e.stopPropagation(); setEditingId(s.id); setCreateOpen(true); }}
                        >
                          <Pencil className="size-4 text-gray-500" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteSavedSyllabus(s.id);
                            toast.success("মুছে ফেলা হয়েছে");
                          }}
                        >
                          <Trash2 className="size-4 text-red-400" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Create/Edit Dialog */}
      <SyllabusFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        editing={editingSyllabus}
      />

      {/* View Dialog */}
      {viewingSyllabus && (
        <SyllabusViewDialog
          open={!!viewingId}
          onOpenChange={(v) => { if (!v) setViewingId(null); }}
          syllabus={viewingSyllabus}
          onEdit={() => { setViewingId(null); setEditingId(viewingSyllabus.id); setCreateOpen(true); }}
        />
      )}
    </PageShell>
  );
}

// ─── View Dialog ───
function SyllabusViewDialog({
  open,
  onOpenChange,
  syllabus,
  onEdit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  syllabus: SavedSyllabus;
  onEdit: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">{syllabus.examName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 mt-2">
          {syllabus.selections.map((sel) => {
            const subject = SCIENCE_SUBJECTS.find((s) => s.id === sel.subjectId);
            const paper = subject?.papers.find((p) => p.id === sel.paperId);
            if (!subject || !paper) return null;
            const color = getColor(sel.subjectId);
            const selectedChapters = paper.chapters.filter((c) => sel.chapterIds.includes(c.id));

            return (
              <div key={sel.paperId} className={`rounded-xl border-2 ${color.border} ${color.bg} p-3`}>
                <h4 className="font-bold text-black text-sm mb-2">
                  {subject.emoji} {subject.name} ({paper.name})
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {selectedChapters.map((ch) => (
                    <span
                      key={ch.id}
                      className="inline-block px-2 py-0.5 rounded-full bg-white/80 text-xs text-black border border-gray-200 shadow-sm"
                    >
                      {ch.index}. {ch.name}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
          {syllabus.selections.length === 0 && (
            <p className="text-gray-500 text-center py-4">কোনো বিষয় নির্বাচিত হয়নি।</p>
          )}
        </div>
        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>বন্ধ করুন</Button>
          <Button onClick={onEdit} className="bg-gradient-to-r from-violet-500 to-pink-500 text-white">
            <Pencil className="size-4 mr-1" /> সম্পাদনা
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Create/Edit Form Dialog (multi-step) ───
type SelectionMap = Record<string, string[]>; // key = paperId -> chapterIds[]

function SyllabusFormDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing: SavedSyllabus | null;
}) {
  const [examName, setExamName] = useState("");
  const [selections, setSelections] = useState<SelectionMap>({});
  const [activePaper, setActivePaper] = useState<PaperItem | null>(null);

  // Reset when dialog opens
  const handleOpenChange = useCallback(
    (v: boolean) => {
      if (v) {
        if (editing) {
          setExamName(editing.examName);
          const map: SelectionMap = {};
          editing.selections.forEach((s) => {
            map[s.paperId] = [...s.chapterIds];
          });
          setSelections(map);
        } else {
          setExamName("");
          setSelections({});
        }
        setActivePaper(null);
      }
      onOpenChange(v);
    },
    [editing, onOpenChange],
  );

  // Only call handleOpenChange when `open` changes to true (dialog just opened)
  // We use the key prop approach below instead

  function toggleChapter(paperId: string, chapterId: string) {
    setSelections((prev) => {
      const list = prev[paperId] ?? [];
      const next = list.includes(chapterId)
        ? list.filter((c) => c !== chapterId)
        : [...list, chapterId];
      return { ...prev, [paperId]: next };
    });
  }

  function selectAllChapters(paper: SciencePaper) {
    setSelections((prev) => ({
      ...prev,
      [paper.id]: paper.chapters.map((c) => c.id),
    }));
  }

  function deselectAllChapters(paperId: string) {
    setSelections((prev) => ({ ...prev, [paperId]: [] }));
  }

  function save() {
    if (!examName.trim()) {
      toast.error("পরীক্ষার নাম দিন");
      return;
    }
    const sels: SyllabusSelection[] = [];
    for (const pi of ALL_PAPERS) {
      const ids = selections[pi.paper.id];
      if (ids && ids.length > 0) {
        sels.push({ subjectId: pi.subject.id, paperId: pi.paper.id, chapterIds: ids });
      }
    }
    if (sels.length === 0) {
      toast.error("অন্তত একটি অধ্যায় নির্বাচন করুন");
      return;
    }
    if (editing) {
      updateSavedSyllabus(editing.id, { examName: examName.trim(), selections: sels });
      toast.success("আপডেট হয়েছে");
    } else {
      addSavedSyllabus({ examName: examName.trim(), createdAt: new Date().toISOString(), selections: sels });
      toast.success("সিলেবাস সংরক্ষিত হয়েছে");
    }
    onOpenChange(false);
  }

  // Render chapter selection sub-view
  if (activePaper) {
    const color = getColor(activePaper.subject.id);
    const selected = selections[activePaper.paper.id] ?? [];
    const allSelected = selected.length === activePaper.paper.chapters.length;

    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg flex items-center gap-2">
              <button onClick={() => setActivePaper(null)} className="hover:bg-gray-100 rounded-full p-1">
                <ArrowLeft className="size-5" />
              </button>
              {activePaper.label}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-1 mt-2">
            <button
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-100 flex items-center gap-2"
              onClick={() => allSelected ? deselectAllChapters(activePaper.paper.id) : selectAllChapters(activePaper.paper)}
            >
              <Checkbox checked={allSelected} className="pointer-events-none" />
              <span>{allSelected ? "সব বাদ দিন" : "সব নির্বাচন করুন"}</span>
            </button>
            <div className="border-t my-2" />
            {activePaper.paper.chapters.map((ch) => {
              const checked = selected.includes(ch.id);
              return (
                <button
                  key={ch.id}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors ${
                    checked ? `${color.bg} ${color.border} border` : "hover:bg-gray-50"
                  }`}
                  onClick={() => toggleChapter(activePaper.paper.id, ch.id)}
                >
                  <Checkbox checked={checked} className="pointer-events-none" />
                  <span className="text-black">
                    {ch.index}. {ch.name}
                  </span>
                </button>
              );
            })}
          </div>
          <DialogFooter className="mt-3">
            <Button
              onClick={() => setActivePaper(null)}
              className={`bg-gradient-to-r ${color.accent} text-white`}
            >
              <Check className="size-4 mr-1" /> সম্পন্ন ({selected.length} নির্বাচিত)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  // Main subject list view
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {editing ? "সিলেবাস সম্পাদনা" : "নতুন সিলেবাস তৈরি করুন"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <div>
            <Label htmlFor="exam-name" className="text-black font-medium">পরীক্ষার নাম</Label>
            <Input
              id="exam-name"
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              placeholder="যেমনঃ টেস্ট পরীক্ষা - ২০২৬"
              className="mt-1"
            />
          </div>

          <div>
            <Label className="text-black font-medium mb-2 block">বিষয় নির্বাচন করুন</Label>
            <div className="space-y-2">
              {ALL_PAPERS.map((pi) => {
                const color = getColor(pi.subject.id);
                const count = (selections[pi.paper.id] ?? []).length;
                const total = pi.paper.chapters.length;

                return (
                  <button
                    key={pi.key}
                    onClick={() => setActivePaper(pi)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 ${color.border} ${color.bg} hover:shadow-md transition-all text-left`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{pi.subject.emoji}</span>
                      <span className="font-medium text-black text-sm">{pi.label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {count > 0 && (
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold text-white bg-gradient-to-r ${color.accent}`}>
                          {count}/{total}
                        </span>
                      )}
                      <ChevronRight className="size-4 text-gray-400" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <DialogFooter className="mt-4 gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>বাতিল</Button>
          <Button
            onClick={save}
            className="bg-gradient-to-r from-violet-500 to-pink-500 text-white"
          >
            {editing ? "সংরক্ষণ করুন" : "সিলেবাস সংরক্ষণ করুন"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
