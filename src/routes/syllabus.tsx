import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ChevronLeft, Plus, Trash2, Pencil, BookOpen } from "lucide-react";
import { toast } from "sonner";
import { MathText } from "@/components/MathText";
import {
  upsertSyllabus,
  deleteSyllabusEntry,
  useSyllabus,
  type SyllabusEntry,
} from "@/lib/onushilonStore";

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

function SyllabusPage() {
  const items = useSyllabus();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SyllabusEntry | null>(null);

  function openCreate() {
    setEditing(null);
    setOpen(true);
  }
  function openEdit(item: SyllabusEntry) {
    setEditing(item);
    setOpen(true);
  }

  return (
    <PageShell title="সিলেবাস ট্র্যাকার">
      <div className="mb-3">
        <Button asChild variant="ghost" size="sm">
          <Link to="/dashboard">
            <ChevronLeft className="size-4" /> ড্যাশবোর্ড
          </Link>
        </Button>
      </div>

      <div className="onushilon-dark space-y-6">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-3xl font-bold gold-text">সিলেবাস অগ্রগতি</h1>
            <p className="text-sm opacity-80 mt-1">
              নির্দিষ্ট বিষয়ের জন্য তোমার অগ্রগতি (%) আপডেট করো।
            </p>
          </div>
          <Button className="gold-btn" onClick={openCreate}>
            <Plus className="size-4" /> Track Syllabus
          </Button>
        </div>

        {items.length === 0 ? (
          <div className="glass-card p-8 text-center opacity-80">
            <BookOpen className="mx-auto size-8 mb-2 gold-text" />
            এখনো কোনো বিষয় নেই। উপরের{" "}
            <span className="gold-text font-medium">Track Syllabus</span> বাটন চাপো।
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((s) => (
              <div key={s.id} className="glass-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold gold-text truncate">
                      <MathText>{s.subject}</MathText>
                    </div>
                    {s.topic && (
                      <div className="text-sm opacity-80 truncate">
                        <MathText>{s.topic}</MathText>
                      </div>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="ghost-btn"
                      onClick={() => openEdit(s)}
                      aria-label="edit"
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="ghost-btn"
                      onClick={() => {
                        deleteSyllabusEntry(s.id);
                        toast.success("মুছে ফেলা হয়েছে");
                      }}
                      aria-label="delete"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="opacity-80">অগ্রগতি</span>
                    <span className="gold-text font-semibold">{s.percent}%</span>
                  </div>
                  <Progress value={s.percent} className="h-2" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <SyllabusDialog
        open={open}
        onOpenChange={setOpen}
        editing={editing}
      />
    </PageShell>
  );
}

function SyllabusDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing: SyllabusEntry | null;
}) {
  const [subject, setSubject] = useState(editing?.subject ?? "");
  const [topic, setTopic] = useState(editing?.topic ?? "");
  const [percent, setPercent] = useState<number>(editing?.percent ?? 0);

  // Reset fields when dialog re-opens with a different editing target.
  // Using key on DialogContent below would also work; this is simpler.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useStateSync(open, () => {
    setSubject(editing?.subject ?? "");
    setTopic(editing?.topic ?? "");
    setPercent(editing?.percent ?? 0);
  });

  function submit() {
    if (!subject.trim()) {
      toast.error("বিষয়ের নাম দাও");
      return;
    }
    upsertSyllabus({
      id: editing?.id,
      subject: subject.trim(),
      topic: topic.trim(),
      percent,
    });
    toast.success(editing ? "আপডেট হয়েছে" : "যোগ করা হয়েছে");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-dialog sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="gold-text">
            {editing ? "অগ্রগতি আপডেট করো" : "নতুন বিষয় যোগ করো"}
          </DialogTitle>
          <DialogDescription className="opacity-80">
            বিষয়, টপিক ও অগ্রগতি (%) সেট করো।
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="s-subject">বিষয়</Label>
            <Input
              id="s-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="যেমনঃ Chemistry 2nd Paper"
            />
          </div>
          <div>
            <Label htmlFor="s-topic">টপিক (ঐচ্ছিক)</Label>
            <Input
              id="s-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="যেমনঃ জৈব রসায়ন"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <Label htmlFor="s-pct">অগ্রগতি</Label>
              <span className="gold-text font-semibold text-sm">{percent}%</span>
            </div>
            <input
              id="s-pct"
              type="range"
              min={0}
              max={100}
              step={1}
              value={percent}
              onChange={(e) => setPercent(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
            <Input
              type="number"
              min={0}
              max={100}
              value={percent}
              onChange={(e) =>
                setPercent(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
              }
              className="mt-2"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="ghost"
            className="ghost-btn"
            onClick={() => onOpenChange(false)}
          >
            বাতিল
          </Button>
          <Button className="gold-btn" onClick={submit}>
            {editing ? "সংরক্ষণ" : "যোগ করো"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Tiny helper: run callback whenever `key` flips to true (dialog opens).
import { useEffect } from "react";
function useStateSync(active: boolean, cb: () => void) {
  useEffect(() => {
    if (active) cb();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
}
