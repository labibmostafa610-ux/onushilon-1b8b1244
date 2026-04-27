import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/personal";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { History as HistoryIcon, Trophy, AlertCircle, ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "ইতিহাস — পরীক্ষা ফলাফল" },
      { name: "description", content: "তোমার সব মক টেস্টের ফলাফল ও মেধাক্রম।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <HistoryPage />
    </RequireAuth>
  ),
});

interface ResultRow {
  id: string;
  created_at: string;
  exam_key: string;
  subject_name: string;
  paper_name: string;
  chapter_names: string[];
  score: number;
  total_questions: number;
  time_taken_sec: number;
}

interface RankInfo {
  rank: number;
  total: number;
}

// Convert "2026-04-21T12:34:56Z" -> "২১ এপ্রিল"
function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("bn-BD", { day: "numeric", month: "short" });
}

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function HistoryPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<ResultRow[] | null>(null);
  const [ranks, setRanks] = useState<Record<string, RankInfo>>({});
  const [error, setError] = useState<string | null>(null);

  // Fetch this user's history
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data, error: err } = await supabase
        .from("exam_results")
        .select(
          "id, created_at, exam_key, subject_name, paper_name, chapter_names, score, total_questions, time_taken_sec",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (cancelled) return;
      if (err) {
        setError(err.message);
        setRows([]);
        return;
      }
      setRows((data ?? []) as ResultRow[]);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // For each row, fetch its rank via RPC. Done in parallel.
  useEffect(() => {
    if (!rows || rows.length === 0) return;
    let cancelled = false;
    (async () => {
      const entries = await Promise.all(
        rows.map(async (r) => {
          const { data, error: err } = await supabase.rpc("get_exam_rank", {
            _exam_key: r.exam_key,
            _score: r.score,
            _time_taken_sec: r.time_taken_sec,
          });
          if (err || !data || (Array.isArray(data) && data.length === 0)) {
            return [r.id, null] as const;
          }
          // RPC returns an array of rows
          const row = Array.isArray(data) ? data[0] : data;
          return [r.id, { rank: row.rank, total: row.total } as RankInfo] as const;
        }),
      );
      if (cancelled) return;
      const next: Record<string, RankInfo> = {};
      for (const [id, info] of entries) {
        if (info) next[id] = info;
      }
      setRanks(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [rows]);

  return (
    <PageShell title="ইতিহাস">
      <div className="mb-4 flex items-center gap-2">
        <Link
          to="/dashboard"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
          aria-label="ফেরত"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <p className="text-[15px] text-muted-foreground">তোমার সব পরীক্ষার ফলাফল</p>
      </div>

      <section
        className="mb-5 rounded-2xl border-2 bg-card p-4"
        style={{ borderColor: "color-mix(in oklab, var(--chart-1) 45%, transparent)" }}
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand">
            <HistoryIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] text-muted-foreground">
              মেধাক্রম: একই পরীক্ষায় অংশগ্রহণকারী সবার মধ্যে তোমার অবস্থান।
            </p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              সমান নম্বরে দ্রুত শেষ করলে এগিয়ে থাকবে।
            </p>
          </div>
        </div>
      </section>

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <p className="text-[13px] text-foreground">{error}</p>
        </div>
      )}

      {rows === null ? (
        <div className="flex items-center justify-center py-10">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center">
          <Trophy className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-[14px] text-foreground">এখনো কোনো পরীক্ষা দাওনি।</p>
          <Link
            to="/exam/select"
            className="mt-4 inline-block rounded-full bg-brand px-5 py-2 text-[14px] font-semibold text-brand-foreground"
          >
            প্রথম পরীক্ষা দাও
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead className="text-foreground font-semibold">তারিখ</TableHead>
                <TableHead className="text-foreground font-semibold">বিষয় / অধ্যায়</TableHead>
                <TableHead className="text-foreground font-semibold text-right">নম্বর</TableHead>
                <TableHead className="text-foreground font-semibold text-right">মেধাক্রম</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const rank = ranks[r.id];
                const isAlone = rank ? rank.total <= 1 : null;
                return (
                  <TableRow key={r.id}>
                    <TableCell className="align-top text-[12px] text-muted-foreground">
                      {formatDate(r.created_at)}
                      <div className="text-[10px]">{formatTime(r.time_taken_sec)}</div>
                    </TableCell>
                    <TableCell className="align-top">
                      <p className="text-[13px] font-semibold text-foreground leading-tight">
                        {r.subject_name}
                      </p>
                      <p className="text-[11px] text-muted-foreground leading-snug">
                        {r.paper_name}
                      </p>
                      {r.chapter_names.length > 0 && (
                        <p className="mt-0.5 text-[10px] text-muted-foreground leading-snug">
                          {r.chapter_names.slice(0, 2).join(", ")}
                          {r.chapter_names.length > 2 && ` +${r.chapter_names.length - 2}`}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="align-top text-right">
                      <span className="text-[14px] font-bold text-foreground tabular-nums">
                        {r.score}
                      </span>
                      <span className="text-[11px] text-muted-foreground">/{r.total_questions}</span>
                    </TableCell>
                    <TableCell className="align-top text-right">
                      {!rank ? (
                        <span className="text-[11px] text-muted-foreground">…</span>
                      ) : isAlone ? (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          N/A
                        </span>
                      ) : (
                        <div>
                          <p className="text-[14px] font-bold text-brand tabular-nums">
                            #{rank.rank}
                          </p>
                          <p className="text-[10px] text-muted-foreground tabular-nums">
                            / {rank.total}
                          </p>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </PageShell>
  );
}
