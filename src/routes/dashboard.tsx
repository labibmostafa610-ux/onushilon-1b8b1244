import { createFileRoute, Link } from "@tanstack/react-router";
import { DashboardBanner } from "@/components/DashboardBanner";
import { useMemo } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { Trophy, Calendar, BookCheck, ChevronRight, History as HistoryIcon, Clock, Shield, GraduationCap } from "lucide-react";
import {
  useTodayRoutines,
  useSyllabusProgress,
  useLeaderboard,
} from "@/hooks/useDashboardData";
import { useAuth } from "@/lib/auth";
import { useRoutines } from "@/lib/onushilonStore";
import { useIsAdmin } from "@/components/RequireAdmin";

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
  const isAdmin = useIsAdmin();

  const routinesQ = useTodayRoutines();
  const syllabusQ = useSyllabusProgress();
  const { top: topQ, me: meQ } = useLeaderboard(3);

  const routines = routinesQ.data ?? [];
  const syllabus = (syllabusQ.data ?? []).map((s, idx) => ({
    name: subjectLabel(s.subject_id),
    pct: s.pct,
    color: SUBJECT_COLORS[idx % SUBJECT_COLORS.length],
  }));
  const leaderboard = topQ.data ?? [];
  const myRank = meQ.data;

  return (
    <PageShell title="ড্যাশবোর্ড" banner={<DashboardBanner />}>
      {/* Admin console — full-width bar right under banner */}
      {isAdmin && (
        <Link
          to="/admin"
          className="mb-3 flex items-center gap-3 rounded-2xl border-2 border-rose-200 bg-gradient-to-r from-rose-50 to-orange-50 px-4 py-3 transition-all hover:shadow-lg hover:scale-[1.005] dark:border-rose-500/30 dark:from-rose-500/10 dark:to-orange-500/10"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-400 to-orange-400 text-white">
            <Shield className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold text-foreground leading-tight">অ্যাডমিন কনসোল</p>
            <p className="text-[12px] text-muted-foreground leading-snug">
              MCQ আপলোড ও ম্যানেজমেন্ট
            </p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
        </Link>
      )}

      {/* Teachers Content — full-width bar */}
      {isAdmin && (
        <Link
          to="/teachers-content"
          className="mb-3 flex items-center gap-3 rounded-2xl border-2 border-indigo-200 bg-gradient-to-r from-indigo-50 to-violet-50 px-4 py-3 transition-all hover:shadow-lg hover:scale-[1.005] dark:border-indigo-500/30 dark:from-indigo-500/10 dark:to-violet-500/10"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 to-violet-400 text-white">
            <GraduationCap className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold text-foreground leading-tight">Teachers Content</p>
            <p className="text-[12px] text-muted-foreground leading-snug">
              Automated exam creation & live evaluation
            </p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
        </Link>
      )}

      {/* 2-column grid */}
      <div className="grid grid-cols-2 gap-3">
        {/* Today's Schedule — compact card */}
        <TodayScheduleCompact />

        {/* Routine */}
        <Link
          to="/routine"
          className="block rounded-2xl border-2 border-sky-200 bg-gradient-to-br from-sky-50 to-blue-50 p-3 transition-all hover:shadow-lg hover:scale-[1.01] dark:border-sky-500/30 dark:from-sky-500/10 dark:to-blue-500/10"
        >
          <SectionHeader
            icon={<Calendar className="h-4 w-4" />}
            title="আজকের রুটিন"
            tone="oklch(0.65 0.18 230)"
          />
          <div className="mt-2 space-y-2">
            {routinesQ.isLoading ? (
              <p className="text-[12px] text-muted-foreground">লোড হচ্ছে…</p>
            ) : routines.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">আজকের জন্য কোনো রুটিন নেই।</p>
            ) : (
              routines.slice(0, 2).map((r) => (
                <div key={r.id} className="rounded-lg border border-border/70 bg-background/50 p-2">
                  <p className="text-[13px] font-semibold text-foreground truncate leading-tight">
                    {r.subject_name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground truncate">{r.topic_name}</p>
                </div>
              ))
            )}
          </div>
        </Link>

        {/* Syllabus */}
        <Link
          to="/syllabus"
          className="block rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-3 transition-all hover:shadow-lg hover:scale-[1.01] dark:border-emerald-500/30 dark:from-emerald-500/10 dark:to-teal-500/10"
        >
          <SectionHeader
            icon={<BookCheck className="h-4 w-4" />}
            title="সিলেবাস"
            tone="oklch(0.65 0.18 160)"
          />
          <div className="mt-2 space-y-2">
            {syllabusQ.isLoading ? (
              <p className="text-[12px] text-muted-foreground">লোড হচ্ছে…</p>
            ) : syllabus.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">
                এখনো কোনো অধ্যায় যোগ করা হয়নি।
              </p>
            ) : (
              syllabus.slice(0, 3).map((s) => (
                <div key={s.name}>
                  <div className="mb-0.5 flex items-center justify-between">
                    <p className="text-[12px] font-semibold text-foreground truncate">{s.name}</p>
                    <p className="text-[11px] font-semibold text-muted-foreground">{s.pct}%</p>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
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

        {/* History */}
        <Link
          to="/history"
          className="flex items-center gap-2 rounded-2xl border-2 border-purple-200 bg-gradient-to-r from-purple-50 to-fuchsia-50 p-3 transition-all hover:shadow-lg hover:scale-[1.01] dark:border-purple-500/30 dark:from-purple-500/10 dark:to-fuchsia-500/10"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-purple-400 to-fuchsia-400 text-white">
            <HistoryIcon className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-bold text-foreground leading-tight">ইতিহাস</p>
            <p className="text-[11px] text-muted-foreground leading-snug">
              ফলাফল ও মেধাক্রম
            </p>
          </div>
        </Link>
      </div>

      {/* Leaderboard - full width below grid */}
      <div className="mt-3 space-y-4">

        {/* Leaderboard */}
        <section className="rounded-2xl border-2 border-amber-200 bg-gradient-to-br from-amber-50/50 to-orange-50/50 p-4 dark:border-amber-500/30 dark:from-amber-500/10 dark:to-orange-500/10">
          <div className="mb-3">
            <SectionHeader
              icon={<Trophy className="h-4 w-4" />}
              title="সেরাদের তালিকা"
              tone="oklch(0.7 0.15 70)"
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
                    <p className="text-[16px] font-semibold text-foreground leading-tight">{u.name}</p>
                    <p className="text-[13px] text-muted-foreground">
                      {Number(u.total_points).toLocaleString("bn-BD")} পয়েন্ট
                    </p>
                  </div>
                </div>
              ))
            )}
            <div className="mt-2 flex items-center justify-between rounded-xl border border-dashed border-brand/40 bg-accent/30 p-3">
              <span className="text-[14px] font-medium text-foreground">তোমার র‍্যাঙ্ক</span>
              <span className="text-[14px] font-bold text-brand">
                {myRank && myRank.rank > 0
                  ? `#${Number(myRank.rank).toLocaleString("bn-BD")}`
                  : "—"}
              </span>
            </div>
          </div>
        </section>
      </div>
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
    <h2 className="flex items-center gap-1.5 text-[14px] font-bold text-foreground leading-tight">
      <span
        className="flex h-6 w-6 items-center justify-center rounded-md"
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

function TodayScheduleCompact() {
  const routines = useRoutines();
  const today = new Date().toISOString().slice(0, 10);

  const todayRoutines = useMemo(
    () => routines.filter((r) => r.dayISO === today).sort((a, b) => a.time.localeCompare(b.time)),
    [routines, today],
  );

  const count = todayRoutines.length;

  return (
    <Link
      to="/routine"
      className="block rounded-2xl border-2 border-emerald-200 bg-gradient-to-r from-emerald-50/50 to-teal-50/50 p-3 transition-all hover:shadow-lg hover:scale-[1.01] dark:border-emerald-500/30 dark:from-emerald-500/10 dark:to-teal-500/10"
    >
      <SectionHeader
        icon={<Clock className="h-4 w-4" />}
        title="আজকের সময়সূচী"
        tone="oklch(0.65 0.18 160)"
      />
      <div className="mt-2 flex items-center justify-between">
        <div>
          <p className="text-[24px] font-bold text-foreground leading-none">{count}</p>
          <p className="text-[11px] text-muted-foreground mt-1">
            {count === 0 ? "আজ কোনো ক্লাস নেই" : "টি ক্লাস আজ"}
          </p>
        </div>
        <ChevronRight className="h-5 w-5 text-muted-foreground" />
      </div>
      {count > 0 && (
        <p className="mt-2 text-[12px] text-muted-foreground truncate">
          পরবর্তী: {todayRoutines[0].subject}
        </p>
      )}
    </Link>
  );
}
