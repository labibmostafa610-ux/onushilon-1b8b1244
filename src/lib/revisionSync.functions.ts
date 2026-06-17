// Server functions for revision_syllabus access.
// The browser cannot read or write the table directly — RLS allows only service_role.
// These functions authenticate the caller against the personal Supabase project
// (via requirePersonalSupabaseAuth), then use the Lovable Cloud admin client
// scoped to the verified user_id.
import { createServerFn } from "@tanstack/react-start";
import { requirePersonalSupabaseAuth } from "@/integrations/supabase/personal-auth-middleware";

export const listRevisionSyllabus = createServerFn({ method: "GET" })
  .middleware([requirePersonalSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("revision_syllabus")
      .select("client_id,name,chapters,routine,updated_at")
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

type Json = string | number | boolean | null | { [k: string]: Json } | Json[];
type UpsertRow = {
  client_id: string;
  name: string;
  chapters: Json;
  routine: Json;
};


export const upsertRevisionSyllabus = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: { rows: UpsertRow[] }) => {
    if (!input || !Array.isArray(input.rows)) throw new Error("Invalid input");
    return input;
  })
  .handler(async ({ data, context }) => {
    if (data.rows.length === 0) return { ok: true };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const rows = data.rows.map((r) => ({
      user_id: context.userId,
      client_id: r.client_id,
      name: r.name,
      chapters: r.chapters,
      routine: r.routine ?? {},
    }));
    const { error } = await supabaseAdmin
      .from("revision_syllabus")
      .upsert(rows, { onConflict: "user_id,client_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteRevisionSyllabus = createServerFn({ method: "POST" })
  .middleware([requirePersonalSupabaseAuth])
  .inputValidator((input: { clientId: string }) => {
    if (!input?.clientId) throw new Error("clientId required");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("revision_syllabus")
      .delete()
      .eq("user_id", context.userId)
      .eq("client_id", data.clientId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
