// Auto-sync the revision syllabus / routine localStorage state to Lovable Cloud
// `revision_syllabus` table, scoped by the signed-in personal-Supabase user_id.
// Pull-on-login: when the user signs in and local store is empty, hydrate from cloud.

import { supabaseLovable } from "@/integrations/supabase/lovable-cloud";
import { loadAll, saveAll, type RevisionSyllabus } from "./revisionSyllabus";

const PUSH_DEBOUNCE_MS = 1200;
let pushTimer: ReturnType<typeof setTimeout> | null = null;

export async function pullFromCloud(userId: string): Promise<RevisionSyllabus[]> {
  const { data, error } = await supabaseLovable
    .from("revision_syllabus")
    .select("client_id,name,chapters,routine,updated_at")
    .eq("user_id", userId);
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.client_id as string,
    name: r.name as string,
    chapters: (r.chapters as RevisionSyllabus["chapters"]) ?? [],
    routine: (r.routine as RevisionSyllabus["routine"]) ?? undefined,
    createdAt: (r.updated_at as string) ?? new Date().toISOString(),
    updatedAt: (r.updated_at as string) ?? new Date().toISOString(),
  }));
}

export async function pushAllToCloud(userId: string) {
  const list = loadAll();
  if (list.length === 0) return;
  const rows = list.map((s) => ({
    user_id: userId,
    client_id: s.id,
    name: s.name,
    chapters: s.chapters,
    routine: s.routine ?? {},
  }));
  const { error } = await supabaseLovable
    .from("revision_syllabus")
    .upsert(rows, { onConflict: "user_id,client_id" });
  if (error) {
    console.warn("[revisionSync] push failed", error);
  }
}

export function schedulePush(userId: string | undefined | null) {
  if (!userId) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushAllToCloud(userId).catch((e) => console.warn("[revisionSync] push error", e));
  }, PUSH_DEBOUNCE_MS);
}

export async function deleteFromCloud(userId: string, clientId: string) {
  const { error } = await supabaseLovable
    .from("revision_syllabus")
    .delete()
    .eq("user_id", userId)
    .eq("client_id", clientId);
  if (error) console.warn("[revisionSync] delete failed", error);
}

// Hydrate local from cloud only if local is empty (avoids overwriting fresh edits).
export async function hydrateOnLogin(userId: string) {
  const local = loadAll();
  if (local.length > 0) return;
  try {
    const remote = await pullFromCloud(userId);
    if (remote.length > 0) saveAll(remote);
  } catch (e) {
    console.warn("[revisionSync] hydrate failed", e);
  }
}
