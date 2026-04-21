import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { useIsAdmin } from "@/components/RequireAdmin";
import { Trophy, Calendar, BookCheck, Sparkles, Flame, ChevronRight, History as HistoryIcon, Shield } from "lucide-react";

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

const leaderboard = [
  { name: "তাহমিদ", points: 4820, rank: 1 },
  { name: "নুসরাত", points: 4710, rank: 2 },
  { name: "রায়হান", points: 4655, rank: 3 },
];

const routine = [
  { time: "১০:০০", subject: "পদার্থবিজ্ঞান", topic: "তরঙ্গ ও শব্দ" },
  { time: "১২:৩০", subject: "রসায়ন", topic: "জৈব যৌগ" },
  { time: "৪:০০", subject: "গণিত", topic: "ক্যালকুলাস" },
  { time: "৭:০০", subject: "জীববিজ্ঞান", topic: "কোষ বিভাজন" },
];

const syllabus = [
  { name: "পদার্থবিজ্ঞান", pct: 65, color: "var(--chart-1)" },
  { name: "রসায়ন", pct: 48, color: "var(--chart-2)" },
  { name: "গণিত", pct: 72, color: "var(--chart-3)" },
  { name: "জীববিজ্ঞান", pct: 30, color: "var(--chart-4)" },
];

function Dashboard() {
  const [userName, setUserName] = useState("শিক্ষার্থী");
  const isAdmin = useIsAdmin();

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem("anushilan-user") || "{}");
      if (stored?.name) setUserName(stored.name);
    } catch {
      // ignore
    }
  }, []);

  return (
    <PageShell title="ড্যাশবোর্ড" greeting={`শুভকামনা, ${userName}!`}>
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
      <div className="mb-5 flex items-center justify-between rounded-2xl border border-border bg-card p-4">
        <div>
          <p className="text-xs text-muted-foreground">আজকের লক্ষ্য</p>
          <p className="text-sm font-semibold text-foreground">৩টি কাজ শেষ করো</p>
        </div>
        <div className="flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1.5">
          <Flame className="h-4 w-4 text-warning" />
          <span className="text-sm font-semibold text-warning">৭ দিন</span>
        </div>
      </div>

      {/* AI Encouragement */}
      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-brand/20 bg-accent/40 p-4">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-brand-foreground">
          <Sparkles className="h-4 w-4" />
        </span>
        <p className="text-sm text-foreground">
          গতকাল ২টি কাজ শেষ করেছো। আজ লক্ষ্য রাখো ৩টি। তুমি পারবে! ✨
        </p>
      </div>

      {/* History segment */}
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

      {/* Grid: Routine (left) + Syllabus (right) */}
      <div className="mb-5 grid grid-cols-2 gap-4">
        {/* Routine — left middle */}
        <section
          className="rounded-2xl border-2 bg-card p-4"
          style={{ borderColor: "color-mix(in oklab, var(--chart-2) 45%, transparent)" }}
        >
          <SectionHeader
            icon={<Calendar className="h-4 w-4" />}
            title="আজকের রুটিন"
            tone="var(--chart-2)"
          />
          <div className="mt-3 space-y-2.5">
            {routine.map((r) => (
              <div key={r.time} className="rounded-lg border border-border/70 bg-background/50 p-2.5">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[18px] font-semibold text-foreground truncate leading-tight">{r.subject}</p>
                  <span className="shrink-0 text-[11px] font-medium text-muted-foreground">
                    {r.time}
                  </span>
                </div>
                <p className="mt-0.5 text-[13px] text-muted-foreground truncate">{r.topic}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Syllabus — right middle */}
        <section
          className="rounded-2xl border-2 bg-card p-4"
          style={{ borderColor: "color-mix(in oklab, var(--chart-3) 45%, transparent)" }}
        >
          <SectionHeader
            icon={<BookCheck className="h-4 w-4" />}
            title="সিলেবাস"
            tone="var(--chart-3)"
          />
          <div className="mt-3 space-y-3">
            {syllabus.map((s) => (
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
            ))}
          </div>
        </section>
      </div>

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
          <button className="flex items-center gap-0.5 text-xs font-medium text-brand hover:underline">
            সব দেখো
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>
        <div className="space-y-2.5">
          {leaderboard.map((u) => (
            <div
              key={u.rank}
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
                  {u.points.toLocaleString("bn-BD")} পয়েন্ট
                </p>
              </div>
            </div>
          ))}
          <div className="mt-2 flex items-center justify-between rounded-xl border border-dashed border-brand/40 bg-accent/30 p-3">
            <span className="text-[16px] font-medium text-foreground">তোমার র‍্যাঙ্ক</span>
            <span className="text-[16px] font-bold text-brand">#১২৪</span>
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
