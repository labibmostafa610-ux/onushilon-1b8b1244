import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import {
  useAllRoutines,
  useApplyRoutineTemplate,
  useDeleteRoutine,
  ROUTINE_TEMPLATES,
  type Routine,
} from "@/hooks/useDashboardData";
import { Calendar, ChevronLeft, Sparkles, Trash2, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useQueryClient } from "@tanstack/react-query";

export const Route = createFileRoute("/routine")({
  head: () => ({
    meta: [
      { title: "আমার রুটিন — অনুশীলন" },
      { name: "description", content: "তোমার সাপ্তাহিক পড়ার রুটিন তৈরি ও পরিচালনা করো।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <RoutinePage />
    </RequireAuth>
  ),
});

const DAYS_BN = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];

function RoutinePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const allQ = useAllRoutines();
  const applyTemplate = useApplyRoutineTemplate();
  const del = useDeleteRoutine();

  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({
    day_of_week: new Date().getDay(),
    start_time: "08:00",
    subject_name: "",
    topic_name: "",
  });

  const grouped = useMemo(() => {
    const g: Record<number, Routine[]> = {};
    (allQ.data ?? []).forEach((r) => {
      g[r.day_of_week] = g[r.day_of_week] ?? [];
      g[r.day_of_week].push(r);
    });
    return g;
  }, [allQ.data]);

  async function applyTpl(kind: "admission" | "hsc") {
    try {
      await applyTemplate.mutateAsync(ROUTINE_TEMPLATES[kind].items);
      toast.success(`${ROUTINE_TEMPLATES[kind].label} যোগ হয়েছে`);
    } catch (e) {
      toast.error("টেমপ্লেট যোগ করা যায়নি");
      console.error(e);
    }
  }

  async function addOne() {
    if (!user) return;
    if (!form.subject_name.trim() || !form.topic_name.trim()) {
      toast.error("বিষয় ও টপিক লিখুন");
      return;
    }
    const { error } = await supabase.from("routines").insert({
      user_id: user.id,
      day_of_week: form.day_of_week,
      start_time: form.start_time,
      subject_name: form.subject_name.trim(),
      topic_name: form.topic_name.trim(),
    });
    if (error) {
      toast.error("যোগ করা যায়নি");
      return;
    }
    toast.success("রুটিন যোগ হয়েছে");
    setForm((f) => ({ ...f, subject_name: "", topic_name: "" }));
    setAdding(false);
    qc.invalidateQueries({ queryKey: ["routines-all", user.id] });
    qc.invalidateQueries({ queryKey: ["routines", user.id] });
  }

  return (
    <PageShell title="আমার রুটিন">
      <Link
        to="/dashboard"
        className="mb-4 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> ড্যাশবোর্ডে ফিরে যাও
      </Link>

      {/* Templates */}
      <section className="mb-5 rounded-2xl border-2 border-brand/30 bg-accent/40 p-4">
        <h2 className="mb-2 flex items-center gap-2 text-[16px] font-bold text-foreground">
          <Sparkles className="h-4 w-4 text-brand" /> টেমপ্লেট থেকে শুরু করো
        </h2>
        <p className="mb-3 text-[12px] text-muted-foreground">
          নতুন? এক ক্লিকে একটি সম্পূর্ণ সাপ্তাহিক রুটিন যোগ করো।
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="default"
            onClick={() => applyTpl("admission")}
            disabled={applyTemplate.isPending}
          >
            {applyTemplate.isPending ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}
            Admission Prep
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => applyTpl("hsc")}
            disabled={applyTemplate.isPending}
          >
            HSC Routine
          </Button>
        </div>
      </section>

      {/* Add custom */}
      <section className="mb-5 rounded-2xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[16px] font-bold text-foreground">নিজেই যোগ করো</h2>
          <Button size="sm" variant="ghost" onClick={() => setAdding((s) => !s)}>
            <Plus className="mr-1 h-4 w-4" /> {adding ? "বাতিল" : "নতুন"}
          </Button>
        </div>
        {adding && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <select
                className="rounded-md border border-input bg-background px-2 py-2 text-sm"
                value={form.day_of_week}
                onChange={(e) => setForm({ ...form, day_of_week: Number(e.target.value) })}
              >
                {DAYS_BN.map((d, i) => (
                  <option key={i} value={i}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="time"
                className="rounded-md border border-input bg-background px-2 py-2 text-sm"
                value={form.start_time}
                onChange={(e) => setForm({ ...form, start_time: e.target.value })}
              />
            </div>
            <input
              className="w-full rounded-md border border-input bg-background px-2 py-2 text-sm"
              placeholder="বিষয় (যেমন: পদার্থবিজ্ঞান)"
              value={form.subject_name}
              onChange={(e) => setForm({ ...form, subject_name: e.target.value })}
            />
            <input
              className="w-full rounded-md border border-input bg-background px-2 py-2 text-sm"
              placeholder="টপিক (যেমন: ভেক্টর)"
              value={form.topic_name}
              onChange={(e) => setForm({ ...form, topic_name: e.target.value })}
            />
            <Button size="sm" className="w-full" onClick={addOne}>
              যোগ করো
            </Button>
          </div>
        )}
      </section>

      {/* Weekly list */}
      <section className="space-y-4">
        {allQ.isLoading ? (
          <p className="text-sm text-muted-foreground">লোড হচ্ছে…</p>
        ) : (allQ.data ?? []).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center">
            <Calendar className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              এখনো কোনো রুটিন নেই। উপরে একটি টেমপ্লেট বেছে নাও।
            </p>
          </div>
        ) : (
          DAYS_BN.map((day, i) => {
            const items = grouped[i] ?? [];
            if (items.length === 0) return null;
            return (
              <div key={i} className="rounded-2xl border border-border bg-card p-4">
                <h3 className="mb-2 text-[15px] font-bold text-foreground">{day}</h3>
                <div className="space-y-2">
                  {items.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-background/50 p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-semibold text-foreground leading-tight">
                          {r.subject_name}
                        </p>
                        <p className="truncate text-[12px] text-muted-foreground">{r.topic_name}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] font-medium text-muted-foreground">
                          {r.start_time}
                        </span>
                        <button
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => del.mutate(r.id)}
                          aria-label="মুছে ফেলো"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </section>
    </PageShell>
  );
}
