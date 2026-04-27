import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { ArrowLeft, Trophy, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/personal";

export const Route = createFileRoute("/achievements")({
  head: () => ({
    meta: [
      { title: "অর্জিত সাফল্যসমূহ — অনুশীলন" },
      { name: "description", content: "তোমার অর্জিত সাফল্যের তালিকা।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <AchievementsPage />
    </RequireAuth>
  ),
});

type Achievement = {
  id: string;
  examName: string;
  position: number;
  date: string;
};

function AchievementsPage() {
  const { user } = useAuth();
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const { data: myResults } = await supabase
          .from("exam_results")
          .select("id, exam_key, exam_metadata, score, time_taken_sec, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (!myResults || cancelled) {
          setAchievements([]);
          return;
        }

        const wins: Achievement[] = [];
        for (const r of myResults) {
          const { data: rankData } = await supabase.rpc("get_exam_rank", {
            _exam_key: r.exam_key,
            _score: r.score,
            _time_taken_sec: r.time_taken_sec,
          });
          const rank = rankData?.[0]?.rank ?? null;
          if (rank === 1) {
            const meta = (r.exam_metadata ?? {}) as Record<string, unknown>;
            const examName =
              (typeof meta.title === "string" && meta.title) ||
              (typeof meta.name === "string" && meta.name) ||
              r.exam_key;
            wins.push({
              id: r.id,
              examName: String(examName),
              position: 1,
              date: r.created_at,
            });
          }
        }
        if (!cancelled) setAchievements(wins);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  return (
    <PageShell title="অর্জিত সাফল্যসমূহ">
      <div className="mb-4">
        <Link
          to="/profile"
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-[14px] font-semibold text-foreground hover:bg-accent/40"
        >
          <ArrowLeft className="h-4 w-4" />
          ফিরে যাও
        </Link>
      </div>

      <section
        className="rounded-2xl border-2 bg-card p-4"
        style={{ borderColor: "color-mix(in oklab, var(--chart-2) 45%, transparent)" }}
      >
        {loading ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : achievements.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background/40 p-8 text-center">
            <Trophy className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <p className="mt-3 text-[15px] text-muted-foreground">
              এখনো কোনো অর্জন নেই — পরীক্ষায় ১ম হও আর এখানে দেখো!
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {achievements.map((a) => (
              <li
                key={a.id}
                className="flex items-center gap-3 rounded-xl border border-amber-300/40 bg-gradient-to-r from-amber-50 to-yellow-50 p-3.5 shadow-sm transition-shadow hover:shadow-md dark:from-amber-950/30 dark:to-yellow-950/20 dark:border-amber-500/30"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-yellow-500 text-2xl shadow-inner">
                  🏆
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold leading-tight text-foreground">
                    1st position at {a.examName}
                  </p>
                  <p className="mt-0.5 text-[12px] text-muted-foreground">
                    {new Date(a.date).toLocaleDateString("bn-BD", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageShell>
  );
}
