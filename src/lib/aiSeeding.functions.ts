// Admin-gated control surface for the server-side Bulk AI Generation Engine.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requirePersonalSupabaseAuth } from "@/integrations/supabase/personal-auth-middleware";

export interface SeedingStatusView {
  id: string;
  sub_segment: string;
  status: string;
  total_items: number;
  done_items: number;
  failed_items: number;
  current_item: string | null;
  logs: string[];
  last_error: string | null;
  started_at: string;
  updated_at: string;
  finished_at: string | null;
  pending_items: number;
}

export const getSeedingStatus = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ sub_segment: z.enum(["engineering"]).default("engineering") }).parse(input ?? {}))
  .handler(async ({ context, data }): Promise<SeedingStatusView | null> => {
    const role = await context.personalSupabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error) throw new Error(`Role check failed: ${role.error.message}`);
    if (!role.data) throw new Response("Forbidden: admin role required", { status: 403 });
    const { latestRun } = await import("./aiSeeding.server");
    const run = await latestRun(data.sub_segment);
    if (!run) return null;

    const pending = (run.queue ?? []).filter((q) => q.state === "pending").length;

    return {
      id: run.id,
      sub_segment: run.sub_segment,
      status: run.status,
      total_items: run.total_items,
      done_items: run.done_items,
      failed_items: run.failed_items,
      current_item: run.current_item,
      logs: run.logs ?? [],
      last_error: run.last_error,
      started_at: run.started_at,
      updated_at: run.updated_at,
      finished_at: run.finished_at,
      pending_items: pending,
    };
  });

export const startEngineeringSeeding = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ mode: z.enum(["skip", "append", "overwrite"]).default("skip") }).parse(input ?? {}),
  )
  .handler(async ({ context, data }): Promise<{ started: boolean; message: string; runId?: string }> => {
    const role = await context.personalSupabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error) throw new Error(`Role check failed: ${role.error.message}`);
    if (!role.data) throw new Response("Forbidden: admin role required", { status: 403 });
    const { buildEngineeringQueue, latestRun, seedingAdmin } = await import("./aiSeeding.server");

    const existing = await latestRun("engineering");
    if (existing && existing.status === "running" && (existing.queue ?? []).some((q) => q.state === "pending")) {
      return { started: false, message: "একটি ইঞ্জিন ইতিমধ্যে চলছে।", runId: existing.id };
    }

    const queue = await buildEngineeringQueue(data.mode);
    if (queue.length === 0) {
      return {
        started: false,
        message: "Engineering-এর সব চ্যাপ্টার আগেই ক্যাশে আছে। নতুন প্রশ্ন যোগ করতে Append বা Force Regenerate বেছে নিন।",
      };
    }

    const { data: inserted, error } = await seedingAdmin()
      .from("ai_seeding_status")
      .insert({
        segment: "admission",
        sub_segment: "engineering",
        status: "running",
        total_items: queue.length,
        queue,
        logs: [
          `${new Date().toISOString().slice(11, 19)} · কিউ তৈরি — ${queue.length} আইটেম · মোড: ${data.mode}`,
        ],
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    return {
      started: true,
      message: `${queue.length}টি প্যাক নিরাপদ চাঙ্কে জেনারেট হচ্ছে।`,
      runId: inserted.id as string,
    };
  });

export const stopSeeding = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ runId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const role = await context.personalSupabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error) throw new Error(`Role check failed: ${role.error.message}`);
    if (!role.data) throw new Response("Forbidden: admin role required", { status: 403 });
    const { seedingAdmin } = await import("./aiSeeding.server");
    const { error } = await seedingAdmin()
      .from("ai_seeding_status")
      .update({
        status: "stopped",
        current_item: null,
        finished_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.runId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Client-driven fallback: processes exactly ONE queue item synchronously and
 * reports back. The console calls this in a loop whenever the background
 * dispatch is unavailable, so the run always makes progress.
 */
export const stepSeeding = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ runId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }): Promise<{ ok: boolean; status: string; pending: number; error?: string }> => {
    const role = await context.personalSupabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error) throw new Error(`Role check failed: ${role.error.message}`);
    if (!role.data) throw new Response("Forbidden: admin role required", { status: 403 });
    const { runSeedingTick, readRun } = await import("./aiSeeding.server");
    if (!process.env.GEMINI_API_KEY) {
      return { ok: false, status: "failed", pending: 0, error: "Error: API Key Missing (GEMINI_API_KEY)" };
    }
    try {
      await runSeedingTick(data.runId, undefined, { maxItems: 1, redispatch: false });
      const run = await readRun(data.runId);
      return {
        ok: true,
        status: run?.status ?? "unknown",
        pending: (run?.queue ?? []).filter((q) => q.state === "pending").length,
      };
    } catch (err) {
      return {
        ok: false,
        status: "error",
        pending: 0,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  });

/** Diagnostic: generate + save a single small Engineering pack, synchronously. */
export const testSingleChapterSeeding = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .handler(async ({ context }) => {
    const role = await context.personalSupabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error) throw new Error(`Role check failed: ${role.error.message}`);
    if (!role.data) throw new Response("Forbidden: admin role required", { status: 403 });
    const { runSingleTestItem } = await import("./aiSeeding.server");
    try {
      const result = await runSingleTestItem();
      return { ok: true as const, ...result };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  });
