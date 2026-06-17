import { createFileRoute, Link } from "@tanstack/react-router";
import { DashboardBanner } from "@/components/DashboardBanner";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { Calendar, BookCheck, ChevronRight, History as HistoryIcon, Shield, Trophy } from "lucide-react";
import {
  useTodayRoutines,
  useSyllabusProgress,
  useLeaderboard,
} from "@/hooks/useDashboardData";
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
      <div className="dashboard-action-grid grid grid-cols-2 gap-4">
        {isAdmin && <AdminConsoleCard />}
        <RoutineCard loading={routinesQ.isLoading} routines={routines} />
        <SyllabusCard loading={syllabusQ.isLoading} syllabus={syllabus} />
        <HistoryCard />
      </div>

      <div className="mt-3 space-y-4">

        {/* Leaderboard */}
        <section className="dashboard-premium-card rounded-2xl border-2 border-amber-200 p-4 dark:border-0 dark:border-t-4 dark:border-t-amber-500">
          <div className="mb-3">
            <SectionHeader
              icon={<Trophy className="h-4 w-4" />}
              title="সেরাদের তালিকা"
              tone="oklch(0.7 0.15 70)"
            />
          </div>
          <div className="space-y-2.5">
            {topQ.isLoading ? (
              <p className="dashboard-card-subtitle text-[13px]">লোড হচ্ছে…</p>
            ) : leaderboard.length === 0 ? (
              <p className="dashboard-card-subtitle text-[13px]">
                এখনো কোনো ফলাফল নেই। প্রথম পরীক্ষাটি দাও!
              </p>
            ) : (
              leaderboard.map((u) => (
                <div
                  key={u.user_id}
                  className="dashboard-inner-row flex items-center gap-3 rounded-xl border p-3"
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
                    <p className="dashboard-card-title text-[16px] leading-tight">{u.name}</p>
                    <p className="dashboard-card-subtitle text-[13px]">
                      {Number(u.total_points).toLocaleString("bn-BD")} পয়েন্ট
                    </p>
                  </div>
                </div>
              ))
            )}
            <div className="dashboard-inner-row mt-2 flex items-center justify-between rounded-xl border border-dashed p-3">
              <span className="dashboard-card-title text-[14px]">তোমার র‍্যাঙ্ক</span>
              <span className="text-[14px] font-black text-brand">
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

function AdminConsoleCard() {
  return (
    <Link to="/admin" className="dashboard-premium-card dashboard-action-card border-rose-200 dark:border-t-rose-500">
      <CardIcon tone="#e11d48">
        <Shield className="h-4 w-4" />
      </CardIcon>
      <div className="min-w-0 flex-1">
        <p className="dashboard-card-title text-[15px] leading-tight">অ্যাডমিন কনসোল</p>
        <p className="dashboard-card-subtitle mt-0.5 text-[13px] leading-snug">MCQ আপলোড</p>
      </div>
      <ChevronRight className="dashboard-card-chevron h-4 w-4 shrink-0" />
    </Link>
  );
}

function RoutineCard({
  loading,
  routines,
}: {
  loading: boolean;
  routines: Array<{ id: string; subject_name: string; topic_name: string }>;
}) {
  return (
    <Link to="/routine" className="dashboard-premium-card dashboard-action-card border-sky-200 dark:border-t-sky-500">
      <CardIcon tone="#0284c7">
        <Calendar className="h-5 w-5" />
      </CardIcon>
      <div className="min-w-0 flex-1">
        <p className="dashboard-card-title text-[15px] leading-tight">আজকের রুটিন</p>
        {loading ? (
          <p className="dashboard-card-subtitle mt-0.5 text-[13px] leading-snug">লোড হচ্ছে…</p>
        ) : routines.length === 0 ? (
          <p className="dashboard-card-subtitle mt-0.5 text-[13px] leading-snug">কোনো রুটিন নেই</p>
        ) : (
          <p className="dashboard-card-subtitle mt-0.5 truncate text-[13px] leading-snug">
            {routines[0].subject_name} · {routines[0].topic_name}
          </p>
        )}
      </div>
      <ChevronRight className="dashboard-card-chevron h-4 w-4 shrink-0" />
    </Link>
  );
}

function SyllabusCard({
  loading,
  syllabus,
}: {
  loading: boolean;
  syllabus: Array<{ name: string; pct: number; color: string }>;
}) {
  const first = syllabus[0];
  return (
    <Link to="/syllabus" className="dashboard-premium-card dashboard-action-card border-emerald-200 dark:border-t-emerald-500">
      <CardIcon tone="#059669">
        <BookCheck className="h-5 w-5" />
      </CardIcon>
      <div className="min-w-0 flex-1">
        <p className="dashboard-card-title text-[15px] leading-tight">সিলেবাস</p>
        {loading ? (
          <p className="dashboard-card-subtitle mt-0.5 text-[13px] leading-snug">লোড হচ্ছে…</p>
        ) : first ? (
          <p className="dashboard-card-subtitle mt-0.5 truncate text-[13px] leading-snug">
            {first.name} · {first.pct}%
          </p>
        ) : (
          <p className="dashboard-card-subtitle mt-0.5 text-[13px] leading-snug">অগ্রগতি নেই</p>
        )}
      </div>
      <ChevronRight className="dashboard-card-chevron h-4 w-4 shrink-0" />
    </Link>
  );
}

function HistoryCard() {
  return (
    <Link to="/history" className="dashboard-premium-card dashboard-action-card border-purple-200 dark:border-t-purple-500">
      <CardIcon tone="#7c3aed">
        <HistoryIcon className="h-5 w-5" />
      </CardIcon>
      <div className="min-w-0 flex-1">
        <p className="dashboard-card-title text-[15px] leading-tight">ইতিহাস</p>
        <p className="dashboard-card-subtitle mt-0.5 text-[13px] leading-snug">ফলাফল ও মেধাক্রম</p>
      </div>
      <ChevronRight className="dashboard-card-chevron h-4 w-4 shrink-0" />
    </Link>
  );
}

function CardIcon({ children, tone }: { children: React.ReactNode; tone: string }) {
  return (
    <span
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
      style={{ background: `color-mix(in oklab, ${tone} 15%, transparent)`, color: tone }}
    >
      {children}
    </span>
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
    <h2 className="dashboard-card-title flex items-center gap-1.5 text-[14px] leading-tight">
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

