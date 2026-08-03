// Admin panel: Cloud → personal Supabase backup status + manual trigger.
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { DatabaseBackup, RefreshCw, CheckCircle2, AlertTriangle } from "lucide-react";
import { getCloudBackupStatus, runCloudBackup } from "@/lib/cloudBackup.functions";

interface RunRow {
  id: string;
  started_at: string;
  finished_at: string | null;
  status: string;
  tables_synced: number;
  rows_synced: number;
  error_message: string | null;
}
interface StateRow {
  table_name: string;
  last_synced_at: string;
  row_count: number;
}

export function BackupConsole() {
  const fetchStatus = useServerFn(getCloudBackupStatus);
  const trigger = useServerFn(runCloudBackup);
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [state, setState] = useState<StateRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = (await fetchStatus()) as { runs: RunRow[]; state: StateRow[] };
      setRuns(res.runs);
      setState(res.state);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [fetchStatus]);

  useEffect(() => {
    void load();
  }, [load]);

  const onRun = async () => {
    setBusy(true);
    setError(null);
    try {
      await trigger();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const last = runs[0];
  const totalRows = state.reduce((a, s) => a + Number(s.row_count ?? 0), 0);

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/15 text-brand">
            <DatabaseBackup className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[15px] font-bold text-foreground">Backup Engine</p>
            <p className="text-[12px] text-muted-foreground">
              Mirrors every table into your own Supabase project — runs automatically every 6 hours
            </p>
          </div>
        </div>
        <button
          onClick={onRun}
          disabled={busy}
          className="flex shrink-0 items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-[13px] font-bold text-brand-foreground disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
          {busy ? "Backing up…" : "Back up now"}
        </button>
      </div>

      {error && (
        <p className="mb-3 rounded-xl border border-destructive/40 bg-destructive/10 p-2.5 text-[12px] text-destructive">
          {error}
        </p>
      )}

      <div className="mb-3 grid grid-cols-3 gap-2">
        <Stat label="Tables" value={String(state.length)} />
        <Stat label="Rows stored" value={totalRows.toLocaleString()} />
        <Stat
          label="Last run"
          value={last ? new Date(last.started_at).toLocaleString() : "—"}
        />
      </div>

      {last && (
        <p className="mb-3 flex items-center gap-1.5 text-[12px]">
          {last.status === "completed" ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-brand" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
          )}
          <span className="text-muted-foreground">
            {last.status} · {last.rows_synced.toLocaleString()} rows copied
            {last.error_message ? ` · ${last.error_message}` : ""}
          </span>
        </p>
      )}

      <div className="space-y-1.5">
        {state.map((s) => (
          <div
            key={s.table_name}
            className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2 text-[12px]"
          >
            <span className="font-semibold text-foreground">{s.table_name}</span>
            <span className="text-muted-foreground">
              {Number(s.row_count).toLocaleString()} rows ·{" "}
              {new Date(s.last_synced_at).toLocaleDateString()}
            </span>
          </div>
        ))}
        {state.length === 0 && (
          <p className="text-[12px] text-muted-foreground">No backup has run yet.</p>
        )}
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-background/40 p-2.5">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="truncate text-[13px] font-bold text-foreground">{value}</p>
    </div>
  );
}
