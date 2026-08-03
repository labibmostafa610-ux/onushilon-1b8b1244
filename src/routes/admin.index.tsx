import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabaseLovable } from "@/integrations/supabase/lovable-cloud";
import { SUBJECTS } from "@/data/mockTestData";
import { Upload, ClipboardCheck, BookOpen, Code2, FileText } from "lucide-react";
import { BackupConsole } from "@/components/BackupConsole";


export const Route = createFileRoute("/admin/")({
  component: AdminDashboard,
});

interface ChapterStat {
  chapter_id: string;
  subject_id: string;
  paper_id: string;
  approved_count: number;
  pending_count: number;
}

function AdminDashboard() {
  const [stats, setStats] = useState<ChapterStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabaseLovable.rpc("get_mcq_chapter_stats");
        if (error) throw error;
        if (!cancelled) setStats((data as ChapterStat[]) ?? []);
      } catch (e: any) {
        console.error("getChapterStats failed", e);
        if (!cancelled) setError(e?.message ?? "Failed to load chapter stats");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const statByChapter = new Map(stats.map((s) => [s.chapter_id, s]));
  const totalApproved = stats.reduce((a, s) => a + Number(s.approved_count), 0);
  const totalPending = stats.reduce((a, s) => a + Number(s.pending_count), 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Approved questions" value={totalApproved} tone="brand" />
        <StatCard label="Pending review" value={totalPending} tone="warn" />
        <StatCard label="Total chapters" value={SUBJECTS.flatMap((s) => s.papers.flatMap((p) => p.chapters)).length} />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Link
          to="/admin/mcq/upload"
          className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 hover:bg-accent/30"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/15 text-brand">
            <Upload className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[15px] font-bold text-foreground">Upload PDF & Extract</p>
            <p className="text-[13px] text-muted-foreground">Drop a textbook PDF, AI extracts MCQs</p>
          </div>
        </Link>
        <Link
          to="/admin/mcq/json"
          className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 hover:bg-accent/30"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/15 text-brand">
            <Code2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[15px] font-bold text-foreground">JSON Bulk Upload</p>
            <p className="text-[13px] text-muted-foreground">Paste JSON array — no AI credits used</p>
          </div>
        </Link>
        <Link
          to="/admin/mcq/review"
          className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 hover:bg-accent/30"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/15 text-brand">
            <ClipboardCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[15px] font-bold text-foreground">Review & Approve</p>
            <p className="text-[13px] text-muted-foreground">Edit, approve or reject extracted questions</p>
          </div>
        </Link>
        <Link
          to="/admin/notes"
          className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 hover:bg-accent/30"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/15 text-brand">
            <FileText className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[15px] font-bold text-foreground">Notes PDF</p>
            <p className="text-[13px] text-muted-foreground">Upload chapter-wise notes for students</p>
          </div>
        </Link>
      </div>

      <BackupConsole />



      <section>
        <h2 className="mb-3 flex items-center gap-2 text-[16px] font-bold text-foreground">
          <BookOpen className="h-4 w-4 text-muted-foreground" />
          Chapter coverage
        </h2>
        {error ? (
          <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-[13px] text-destructive">
            {error}
          </p>
        ) : loading ? (
          <p className="text-[13px] text-muted-foreground">Loading…</p>
        ) : (
          <div className="space-y-4">
            {SUBJECTS.map((s) => (
              <div key={s.id} className="rounded-2xl border border-border bg-card p-4">
                <p className="mb-3 text-[15px] font-bold text-foreground">{s.name}</p>
                <div className="space-y-3">
                  {s.papers.map((p) => (
                    <div key={p.id}>
                      <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {p.name}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {p.chapters.map((c) => {
                          const st = statByChapter.get(c.id);
                          const ap = Number(st?.approved_count ?? 0);
                          const pe = Number(st?.pending_count ?? 0);
                          const quota = s.quota;
                          const ok = ap >= quota;
                          return (
                            <span
                              key={c.id}
                              className={
                                "rounded-full border px-2.5 py-1 text-[11px] " +
                                (ok
                                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                  : ap > 0
                                    ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                                    : "border-border bg-muted text-muted-foreground")
                              }
                              title={`${ap} approved · ${pe} pending · quota ${quota}`}
                            >
                              {c.name} · {ap}/{quota}
                              {pe > 0 && <span className="ml-1 opacity-70">(+{pe})</span>}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({ label, value, tone }: { label: string; value: number; tone?: "brand" | "warn" }) {
  const toneClass =
    tone === "brand"
      ? "text-brand"
      : tone === "warn"
        ? "text-amber-600 dark:text-amber-400"
        : "text-foreground";
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-[12px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={"mt-1 text-3xl font-bold " + toneClass}>{value}</p>
    </div>
  );
}
