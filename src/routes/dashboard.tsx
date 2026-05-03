import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { useIsAdmin } from "@/components/RequireAdmin";
import { Trophy, Calendar, BookCheck, Sparkles, Flame, ChevronRight, History as HistoryIcon, Shield, Clock } from "lucide-react";
import {
  useTodayRoutines,
  useSyllabusProgress,
  useLeaderboard,
} from "@/hooks/useDashboardData";
import { useAuth } from "@/lib/auth";
import { MathText } from "@/components/MathText";
import { useRoutines, formatTimeLabel } from "@/lib/onushilonStore";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "ড্যাশবোর্ড — অনুশীলন" },
      { name: "description", content: "তোমার পড়াশোনার অগ্রগতি, আজকের রুটিন ও লিডারবোর্ড।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Dashboard />
    </RequireAuth>
  ),
});

// Bengali subject labels keyed by subject_id stored in chapters table
const SUBJECT_LABELS: Record<string, string> = {
  physics: "পদার্থবিজ্ঞান",
  chemistry: "রসায়ন",
  math: "গণিত",
  higher_math: "উচ্চতর গণিত",
  biology: "জীববিজ্ঞান",
  ict: "তথ্য ও যোগাযোগ প্রযুক্তি",
  english: "ইংরেজি",
  bangla: "বাংলা",
};

const SUBJECT_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

function subjectLabel(id: string) {
  return SUBJECT_LABELS[id] ?? id;
}

function Dashboard() {
  const { user } = useAuth();
  const [userName, setUserName] = useState("শিক্ষার্থী");
  const isAdmin = useIsAdmin();

  const routinesQ = useTodayRoutines();
  const syllabusQ = useSyllabusProgress();
  const { top: topQ, me: meQ } = useLeaderboard(3);

  useEffect(() => {
    // Prefer profile name from Supabase, fall back to local cache.
    let cancelled = false;
    (async () => {
      if (!user) return;
      const { supabase } = await import("@/integrations/supabase/personal");
      const { data } = await supabase
        .from("profiles")
        .select("full_name,name")
        .eq("id", user.id)
        .maybeSingle();
      if (cancelled) return;
      const n = data?.full_name || data?.name;
      if (n) setUserName(n);
      else {
        try {
          const stored = JSON.parse(window.localStorage.getItem("anushilan-user") || "{}");
          if (stored?.name) setUserName(stored.name);
        } catch {
          // ignore
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const routines = routinesQ.data ?? [];
  const syllabus = (syllabusQ.data ?? []).map((s, idx) => ({
    name: subjectLabel(s.subject_id),
    pct: s.pct,
    color: SUBJECT_COLORS[idx % SUBJECT_COLORS.length],
  }));
  const leaderboard = topQ.data ?? [];
  const myRank = meQ.data;

  return (
    <PageShell title="ড্যাশবোর্ড">
      {/* Dynamic prominent welcome */}
      <h2 className="mb-5 bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 bg-clip-text text-3xl font-extrabold leading-tight text-transparent sm:text-4xl">
        শুভকামনা, {userName}!
      </h2>

      {isAdmin && (
        <Link
          to="/admin"
          className="mb-4 flex items-center justify-between rounded-2xl border border-brand/40 bg-brand/10 p-3 text-foreground hover:bg-brand/15"
        >
          <span className="flex items-center gap-2 text-[14px] font-semibold">
            <Shield className="h-4 w-4 text-brand" /> Admin Console
          </span>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      )}

      {/* Streak chip */}
      <div className="mb-5 flex items-center justify-between rounded-2xl border-2 border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-4">
        <div>
          <p className="text-xs text-amber-600">আজকের লক্ষ্য</p>
          <p className="text-sm font-semibold text-foreground">৩টি কাজ শেষ করো</p>
        </div>
        <div className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 px-3 py-1.5 shadow-sm">
          <Flame className="h-4 w-4 text-white" />
          <span className="text-sm font-semibold text-white">৭ দিন</span>
        </div>
      </div>

      {/* AI Encouragement */}
      <div className="mb-4 flex items-start gap-3 rounded-2xl border-2 border-indigo-200 bg-gradient-to-r from-indigo-50 to-purple-50 p-4">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 text-white">
          <Sparkles className="h-4 w-4" />
        </span>
        <p className="text-sm text-foreground">
          আজ লক্ষ্য রাখো ৩টি কাজ শেষ করার। তুমি পারবে! ✨
        </p>
      </div>

      {/* Today's Revision Schedule */}
      <TodayScheduleCard />


      <div className="mb-5 grid grid-cols-2 gap-4">
        {/* Routine — left middle */}
        <Link
          to="/routine"
          className="block rounded-2xl border-2 bg-card p-4 transition-colors hover:bg-accent/30"
          style={{ borderColor: "color-mix(in oklab, var(--chart-2) 45%, transparent)" }}
        >
          <SectionHeader
            icon={<Calendar className="h-4 w-4" />}
            title="আজকের রুটিন"
            tone="var(--chart-2)"
          />
          <div className="mt-3 space-y-2.5">
            {routinesQ.isLoading ? (
              <p className="text-[13px] text-muted-foreground">লোড হচ্ছে…</p>
            ) : routines.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">আজকের জন্য কোনো রুটিন নেই। ট্যাপ করো।</p>
            ) : (
              routines.slice(0, 3).map((r) => (
                <div key={r.id} className="rounded-lg border border-border/70 bg-background/50 p-2.5">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[18px] font-semibold text-foreground truncate leading-tight">
                      {r.subject_name}
                    </p>
                    <span className="shrink-0 text-[11px] font-medium text-muted-foreground">
                      {r.start_time}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[13px] text-muted-foreground truncate">{r.topic_name}</p>
                </div>
              ))
            )}
          </div>
        </Link>

        {/* Syllabus — right middle */}
        <Link
          to="/syllabus"
          className="block rounded-2xl border-2 bg-card p-4 transition-colors hover:bg-accent/30"
          style={{ borderColor: "color-mix(in oklab, var(--chart-3) 45%, transparent)" }}
        >
          <SectionHeader
            icon={<BookCheck className="h-4 w-4" />}
            title="সিলেবাস"
            tone="var(--chart-3)"
          />
          <div className="mt-3 space-y-3">
            {syllabusQ.isLoading ? (
              <p className="text-[13px] text-muted-foreground">লোড হচ্ছে…</p>
            ) : syllabus.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">
                এখনো কোনো অধ্যায় যোগ করা হয়নি।
              </p>
            ) : (
              syllabus.slice(0, 3).map((s) => (
                <div key={s.name}>
                  <div className="mb-1 flex items-center justify-between">
                    <p className="text-[15px] font-semibold text-foreground truncate">{s.name}</p>
                    <p className="text-[12px] font-semibold text-muted-foreground">{s.pct}%</p>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${s.pct}%`, background: s.color }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </Link>
      </div>

      {/* History segment — between Routine/Syllabus and Leaderboard */}
      <Link
        to="/history"
        className="mb-6 flex items-center gap-3 rounded-2xl border-2 bg-card p-4 transition-colors hover:bg-accent/30"
        style={{ borderColor: "color-mix(in oklab, var(--chart-4) 45%, transparent)" }}
      >
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
          style={{
            background: "color-mix(in oklab, var(--chart-4) 18%, transparent)",
            color: "var(--chart-4)",
          }}
        >
          <HistoryIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-bold text-foreground leading-tight">ইতিহাস</p>
          <p className="text-[12px] text-muted-foreground leading-snug">
            পরীক্ষার ফলাফল ও মেধাক্রম দেখো
          </p>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
      </Link>

      {/* Leaderboard — bottom middle */}
      <section
        className="rounded-2xl border-2 bg-card p-4"
        style={{ borderColor: "color-mix(in oklab, var(--chart-1) 45%, transparent)" }}
      >
        <div className="mb-3 flex items-center justify-between">
          <SectionHeader
            icon={<Trophy className="h-4 w-4" />}
            title="সেরাদের তালিকা"
            tone="var(--chart-1)"
          />
        </div>
        <div className="space-y-2.5">
          {topQ.isLoading ? (
            <p className="text-[13px] text-muted-foreground">লোড হচ্ছে…</p>
          ) : leaderboard.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">
              এখনো কোনো ফলাফল নেই। প্রথম পরীক্ষাটি দাও!
            </p>
          ) : (
            leaderboard.map((u) => (
              <div
                key={u.user_id}
                className="flex items-center gap-3 rounded-xl border border-border/70 bg-background/50 p-3"
              >
                <div
                  className={
                    "flex h-10 w-10 items-center justify-center rounded-full text-base font-bold " +
                    (u.rank === 1
                      ? "bg-warning text-warning-foreground"
                      : u.rank === 2
                        ? "bg-muted text-foreground"
                        : "bg-accent text-accent-foreground")
                  }
                >
                  {u.rank}
                </div>
                <div className="flex-1">
                  <p className="text-[18px] font-semibold text-foreground leading-tight">{u.name}</p>
                  <p className="text-[13px] text-muted-foreground">
                    {Number(u.total_points).toLocaleString("bn-BD")} পয়েন্ট
                  </p>
                </div>
              </div>
            ))
          )}
          <div className="mt-2 flex items-center justify-between rounded-xl border border-dashed border-brand/40 bg-accent/30 p-3">
            <span className="text-[16px] font-medium text-foreground">তোমার র‍্যাঙ্ক</span>
            <span className="text-[16px] font-bold text-brand">
              {myRank && myRank.rank > 0
                ? `#${Number(myRank.rank).toLocaleString("bn-BD")}`
                : "—"}
            </span>
          </div>
        </div>
      </section>
    </PageShell>
  );
}

function SectionHeader({
  icon,
  title,
  tone,
}: {
  icon: React.ReactNode;
  title: string;
  tone: string;
}) {
  return (
    <h2 className="flex items-center gap-2 text-[20px] font-bold text-foreground leading-tight">
      <span
        className="flex h-7 w-7 items-center justify-center rounded-md"
        style={{
          background: `color-mix(in oklab, ${tone} 18%, transparent)`,
          color: tone,
        }}
      >
        {icon}
      </span>
      {title}
    </h2>
  );
}

function TodayScheduleCard() {
  const routines = useRoutines();
  const today = new Date().toISOString().slice(0, 10);

  const todayRoutines = useMemo(
    () => routines.filter((r) => r.dayISO === today).sort((a, b) => a.time.localeCompare(b.time)),
    [routines, today],
  );

  if (todayRoutines.length === 0) return null;

  return (
    <section className="mb-5 rounded-2xl border-2 border-emerald-200 bg-gradient-to-r from-emerald-50/50 to-teal-50/50 p-4">
      <div className="mb-3 flex items-center gap-2">
        <SectionHeader
          icon={<Clock className="h-4 w-4" />}
          title="আজকের সময়সূচী"
          tone="oklch(0.65 0.18 160)"
        />
      </div>
      <div className="overflow-auto rounded-xl border border-emerald-200">
        <Table>
          <TableHeader>
            <TableRow className="bg-gradient-to-r from-emerald-100 to-teal-100 border-b border-emerald-200">
              <TableHead className="text-emerald-800 font-bold">🕐 সময়</TableHead>
              <TableHead className="text-emerald-800 font-bold">📖 বিষয়</TableHead>
              <TableHead className="text-emerald-800 font-bold">📝 অধ্যায় / টপিক</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {todayRoutines.map((r, idx) => (
              <TableRow key={r.id} className={idx % 2 === 0 ? "bg-white" : "bg-emerald-50/40"}>
                <TableCell className="font-semibold text-foreground whitespace-nowrap">
                  {formatTimeLabel(r.time)}
                </TableCell>
                <TableCell className="text-foreground font-medium">
                  <MathText>{r.subject}</MathText>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {r.topic ? <MathText>{r.topic}</MathText> : "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
