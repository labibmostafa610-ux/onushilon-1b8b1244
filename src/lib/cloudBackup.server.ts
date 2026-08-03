// ── Cloud → Personal Supabase backup engine ──────────────────────────────
// Mirrors every public table of the Lovable Cloud database into the personal
// Supabase project as JSONB snapshots (public.cloud_backup_rows), so the data
// survives independently of Lovable Cloud.
//
// Incremental: each table keeps a watermark in public.cloud_backup_state and
// only rows changed since the last successful pass are copied.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const CLOUD_URL = "https://fhduonumnoghmvpqggzh.supabase.co";
const PERSONAL_URL = "https://mnsehcbusmbhpxvpwoqd.supabase.co";

const PAGE_SIZE = 500;

/** table → { id column, timestamp column used as watermark (null = full copy) } */
export const BACKUP_TABLES: Record<string, { id: string; ts: string | null }> = {
  chapters: { id: "id", ts: "created_at" },
  exam_results: { id: "id", ts: "created_at" },
  mcq_extraction_jobs: { id: "id", ts: "updated_at" },
  mcq_questions: { id: "id", ts: "updated_at" },
  mcq_questions_backup: { id: "backup_id", ts: "backup_taken_at" },
  notes: { id: "id", ts: "updated_at" },
  profiles: { id: "id", ts: "updated_at" },
  revision_syllabus: { id: "id", ts: "updated_at" },
  routines: { id: "id", ts: "updated_at" },
  user_progress: { id: "id", ts: "updated_at" },
  user_roles: { id: "id", ts: "created_at" },
};

function svc(url: string, key: string): SupabaseClient {
  return createClient(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
}

function cloudAdmin(): SupabaseClient {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY");
  return svc(process.env.SUPABASE_URL || CLOUD_URL, key);
}

function personalAdmin(): SupabaseClient {
  const key = process.env.PERSONAL_SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Missing PERSONAL_SUPABASE_SERVICE_ROLE_KEY");
  return svc(PERSONAL_URL, key);
}

export interface TableResult {
  table: string;
  rows: number;
  error?: string;
}

export interface BackupResult {
  runId: string | null;
  tables: TableResult[];
  rowsSynced: number;
  status: "completed" | "partial" | "failed";
}

async function syncTable(
  cloud: SupabaseClient,
  personal: SupabaseClient,
  table: string,
): Promise<TableResult> {
  const cfg = BACKUP_TABLES[table];
  const { data: state } = await personal
    .from("cloud_backup_state")
    .select("last_synced_at")
    .eq("table_name", table)
    .maybeSingle();
  const since = cfg.ts ? (state?.last_synced_at ?? "1970-01-01T00:00:00Z") : null;
  const startedAt = new Date().toISOString();

  let copied = 0;
  let from = 0;
  for (;;) {
    let q = cloud.from(table).select("*").range(from, from + PAGE_SIZE - 1);
    if (cfg.ts && since)
      q = q.gt(cfg.ts, since).order(cfg.ts, { ascending: true }).order(cfg.id, { ascending: true });
    else q = q.order(cfg.id, { ascending: true });
    const { data, error } = await q;
    if (error) return { table, rows: copied, error: error.message };
    const batch = data ?? [];
    if (batch.length === 0) break;

    const payload = batch.map((row: Record<string, unknown>) => ({
      table_name: table,
      row_id: String(row[cfg.id]),
      data: row,
      synced_at: new Date().toISOString(),
    }));
    const { error: wErr } = await personal
      .from("cloud_backup_rows")
      .upsert(payload, { onConflict: "table_name,row_id" });
    if (wErr) return { table, rows: copied, error: wErr.message };

    copied += batch.length;
    if (batch.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  const { count } = await personal
    .from("cloud_backup_rows")
    .select("row_id", { count: "exact", head: true })
    .eq("table_name", table);

  await personal.from("cloud_backup_state").upsert(
    {
      table_name: table,
      last_synced_at: startedAt,
      row_count: count ?? 0,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "table_name" },
  );

  return { table, rows: copied };
}

/** Runs one full backup pass across every configured table. Never throws. */
export async function runBackup(): Promise<BackupResult> {
  let personal: SupabaseClient;
  let cloud: SupabaseClient;
  try {
    personal = personalAdmin();
    cloud = cloudAdmin();
  } catch (err) {
    console.error("[backup] client init failed", err);
    return { runId: null, tables: [], rowsSynced: 0, status: "failed" };
  }

  const { data: run } = await personal
    .from("cloud_backup_runs")
    .insert({ status: "running" })
    .select("id")
    .maybeSingle();
  const runId = (run?.id as string | undefined) ?? null;

  const results: TableResult[] = [];
  for (const table of Object.keys(BACKUP_TABLES)) {
    try {
      results.push(await syncTable(cloud, personal, table));
    } catch (err) {
      results.push({ table, rows: 0, error: err instanceof Error ? err.message : String(err) });
    }
  }

  const rowsSynced = results.reduce((a, r) => a + r.rows, 0);
  const failures = results.filter((r) => r.error);
  const status = failures.length === results.length ? "failed" : failures.length ? "partial" : "completed";

  if (runId) {
    await personal
      .from("cloud_backup_runs")
      .update({
        finished_at: new Date().toISOString(),
        status,
        tables_synced: results.length - failures.length,
        rows_synced: rowsSynced,
        details: results,
        error_message: failures.length ? failures.map((f) => `${f.table}: ${f.error}`).join(" | ") : null,
      })
      .eq("id", runId);
  }

  console.log(`[backup] ${status} — ${rowsSynced} rows across ${results.length} tables`);
  return { runId, tables: results, rowsSynced, status };
}

/** Latest run + per-table watermarks, for the admin console. */
export async function readBackupStatus() {
  const personal = personalAdmin();
  const [{ data: runs }, { data: state }] = await Promise.all([
    personal.from("cloud_backup_runs").select("*").order("started_at", { ascending: false }).limit(5),
    personal.from("cloud_backup_state").select("*").order("table_name"),
  ]);
  return { runs: runs ?? [], state: state ?? [] };
}
