import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bot, FlaskConical, Loader2, Play, Square } from "lucide-react";
import {
  getSeedingStatus,
  startEngineeringSeeding,
  stepSeeding,
  stopSeeding,
  testSingleChapterSeeding,
} from "@/lib/aiSeeding.functions";

export function BulkGenerationConsole({ onCacheChanged }: { onCacheChanged: () => void }) {
  const status = useServerFn(getSeedingStatus);
  const start = useServerFn(startEngineeringSeeding);
  const stop = useServerFn(stopSeeding);
  const step = useServerFn(stepSeeding);
  const testRun = useServerFn(testSingleChapterSeeding);
  const qc = useQueryClient();
  const pumping = useRef(false);
  const [pumpError, setPumpError] = useState<string | null>(null);
  const [pumpActive, setPumpActive] = useState(false);
  const [mode, setMode] = useState<"skip" | "append" | "overwrite">("skip");

  const { data, isLoading } = useQuery({
    queryKey: ["ai-seeding-status", "engineering"],
    queryFn: () => status({ data: { sub_segment: "engineering" as const } }),
    refetchInterval: (q) => (q.state.data?.status === "running" ? 4000 : 15000),
  });

  const running = data?.status === "running";

  // ── Fallback pump ───────────────────────────────────────────────────────
  // If the background dispatch never fires (stuck at 0%), drive the queue from
  // here: one small persisted chunk per request. This survives StrictMode and
  // never races a second background worker.
  const runId = data?.id;
  const pendingItems = data?.pending_items ?? 0;
  useEffect(() => {
    if (!running || !runId || pendingItems <= 0 || pumping.current) return;
    let cancelled = false;
    pumping.current = true;
    setPumpActive(true);
    (async () => {
      try {
        for (;;) {
          if (cancelled) break;
          const res = await step({ data: { runId } });
          if (!res.ok) {
            setPumpError(res.error ?? "Unknown seeding error");
            break;
          }
          setPumpError(null);
          await qc.invalidateQueries({ queryKey: ["ai-seeding-status", "engineering"] });
          onCacheChanged();
          if (res.status !== "running" || res.pending <= 0) break;
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
      } catch (err) {
        setPumpError(err instanceof Error ? err.message : String(err));
      } finally {
        pumping.current = false;
        if (!cancelled) setPumpActive(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, runId]);

  const startMutation = useMutation({
    mutationFn: () => start({ data: { mode } }),
    onSuccess: () => {
      setPumpError(null);
      qc.invalidateQueries({ queryKey: ["ai-seeding-status", "engineering"] });
      onCacheChanged();
    },
  });

  const stopMutation = useMutation({
    mutationFn: () => {
      if (!data?.id) throw new Error("No active generation run");
      return stop({ data: { runId: data.id } });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai-seeding-status", "engineering"] }),
  });

  const testMutation = useMutation({
    mutationFn: () => testRun(),
    onSuccess: () => onCacheChanged(),
  });

  const total = data?.total_items ?? 0;
  const done = data?.done_items ?? 0;
  const failed = data?.failed_items ?? 0;
  const pct = total > 0 ? Math.round(((done + failed) / total) * 100) : 0;



  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand">
            <Bot className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-bold text-foreground">Bulk AI Generation Engine</h2>
            <p className="text-[11px] text-muted-foreground">
              নিরাপদ চাঙ্কে সার্ভার-সাইড জেনারেশন · প্রতিটি চাঙ্ক সংরক্ষণের পর পরবর্তীটি শুরু হয়
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => startMutation.mutate()}
            disabled={running || startMutation.isPending}
            className="flex items-center gap-1.5 rounded-full bg-brand px-3.5 py-1.5 text-[12px] font-semibold text-brand-foreground shadow hover:opacity-90 disabled:opacity-50"
          >
            {startMutation.isPending || running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            Start Engineering Bulk Generation
          </button>
          <button
            onClick={() => testMutation.mutate()}
            disabled={testMutation.isPending}
            className="flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-[12px] font-semibold text-foreground hover:bg-muted disabled:opacity-50"
          >
            {testMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FlaskConical className="h-3.5 w-3.5" />
            )}
            Test Run Single Chapter
          </button>
          {running && data && (
            <button
              onClick={() => stopMutation.mutate()}
              disabled={stopMutation.isPending}
              className="flex items-center gap-1.5 rounded-full border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-[12px] font-semibold text-destructive hover:bg-destructive/20 disabled:opacity-50"
            >
              <Square className="h-3.5 w-3.5" /> Stop
            </button>
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background/60 px-3 py-2 text-[11px]">
        <span className="font-semibold text-muted-foreground">ক্যাশ স্ট্র্যাটেজি:</span>
        {(
          [
            ["skip", "Skip existing cache"],
            ["append", "Append new questions (pool বাড়াও)"],
            ["overwrite", "Force Regenerate (overwrite existing cache)"],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className="flex cursor-pointer items-center gap-1.5 font-medium text-foreground">
            <input
              type="radio"
              name="seeding-mode"
              className="accent-brand"
              checked={mode === value}
              disabled={running}
              onChange={() => setMode(value)}
            />
            {label}
          </label>
        ))}
      </div>

      {startMutation.data && !startMutation.data.started && (
        <p className="rounded-xl border border-border bg-background/60 px-3 py-2 text-[12px] text-muted-foreground">
          {startMutation.data.message}
        </p>
      )}
      {startMutation.error && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
          {(startMutation.error as Error).message}
        </p>
      )}

      {testMutation.data && (
        <p
          className={
            "rounded-xl border px-3 py-2 text-[12px] " +
            (testMutation.data.ok
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500"
              : "border-destructive/40 bg-destructive/10 text-destructive")
          }
        >
          {testMutation.data.ok
            ? `✅ টেস্ট সফল · ${testMutation.data.subject} · জেনারেট ${testMutation.data.generated}, সংরক্ষিত ${testMutation.data.saved} · ${(testMutation.data.elapsedMs / 1000).toFixed(1)}s · key: ${testMutation.data.cacheKey}`
            : `⛔ টেস্ট ব্যর্থ: ${testMutation.data.error}`}
        </p>
      )}
      {testMutation.error && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
          {(testMutation.error as Error).message}
        </p>
      )}

      {data?.last_error && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 font-mono text-[11px] leading-relaxed text-destructive">
          সর্বশেষ এরর: {data.last_error}
        </p>
      )}

      {pumpError && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 font-mono text-[11px] leading-relaxed text-destructive">
          ⛔ {pumpError}
        </p>
      )}
      {pumpActive && (
        <p className="flex items-center gap-1.5 rounded-xl border border-brand/40 bg-brand/10 px-3 py-2 text-[11px] font-semibold text-brand">
          <Loader2 className="h-3 w-3 animate-spin" /> Bulk engine সক্রিয় — ছোট চাঙ্কে প্রশ্ন তৈরি ও যাচাই করে সংরক্ষণ হচ্ছে (ট্যাব খোলা রাখুন)।
        </p>
      )}


      {isLoading ? (
        <p className="text-[12px] text-muted-foreground">স্টেটাস লোড হচ্ছে…</p>
      ) : !data ? (
        <p className="text-[12px] text-muted-foreground">
          এখনো কোনো ব্যাকগ্রাউন্ড রান হয়নি। উপরের বাটনে ক্লিক করলে Engineering-এর সব “No AI Cache” চ্যাপ্টার একে একে জেনারেট হবে।
        </p>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
            <span className="uppercase tracking-wide">
              {data.status} · {data.current_item ?? "—"}
            </span>
            <span>
              {done + failed}/{total} ({pct}%)
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={
                "h-full rounded-full transition-all duration-500 " +
                (data.status === "running" ? "bg-brand" : failed > 0 ? "bg-destructive" : "bg-emerald-500")
              }
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
            <span className="rounded-full border border-border bg-background px-2.5 py-1 text-emerald-500">
              সফল {done}
            </span>
            <span className="rounded-full border border-border bg-background px-2.5 py-1 text-destructive">
              ব্যর্থ {failed}
            </span>
            <span className="rounded-full border border-border bg-background px-2.5 py-1 text-muted-foreground">
              বাকি {data.pending_items}
            </span>
          </div>
          {data.logs.length > 0 && (
            <div className="max-h-40 overflow-y-auto rounded-xl border border-border bg-background/60 p-2.5 font-mono text-[11px] leading-relaxed text-muted-foreground">
              {data.logs.slice().reverse().map((line, i) => (
                <p key={i} className="truncate">
                  {line}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
