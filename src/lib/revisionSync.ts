// Auto-sync the revision syllabus / routine localStorage state to Lovable Cloud
// `revision_syllabus` via authenticated TanStack server functions.
// The browser never reads/writes the table directly — RLS now blocks anon/authenticated.

import {
  listRevisionSyllabus,
  upsertRevisionSyllabus,
  deleteRevisionSyllabus,
} from "./revisionSync.functions";
import { loadAll, saveAll, type RevisionSyllabus } from "./revisionSyllabus";

const PUSH_DEBOUNCE_MS = 1200;
let pushTimer: ReturnType<typeof setTimeout> | null = null;

export async function pullFromCloud(_userId: string): Promise<RevisionSyllabus[]> {
  const data = await listRevisionSyllabus();
  return (data ?? []).map((r) => ({
    id: r.client_id as string,
    name: r.name as string,
    chapters: (r.chapters as RevisionSyllabus["chapters"]) ?? [],
    routine: (r.routine as RevisionSyllabus["routine"]) ?? undefined,
    createdAt: (r.updated_at as string) ?? new Date().toISOString(),
    updatedAt: (r.updated_at as string) ?? new Date().toISOString(),
  }));
}

export async function pushAllToCloud(_userId: string) {
  const list = loadAll();
  if (list.length === 0) return;
  const rows = list.map((s) => ({
    client_id: s.id,
    name: s.name,
    chapters: s.chapters as unknown as Parameters<typeof upsertRevisionSyllabus>[0]["data"]["rows"][number]["chapters"],
    routine: (s.routine ?? {}) as unknown as Parameters<typeof upsertRevisionSyllabus>[0]["data"]["rows"][number]["routine"],
  }));
  try {
    await upsertRevisionSyllabus({ data: { rows } });
  } catch (e) {
    console.warn("[revisionSync] push failed", e);
  }
}

export function schedulePush(userId: string | undefined | null) {
  if (!userId) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushAllToCloud(userId).catch((e) => console.warn("[revisionSync] push error", e));
  }, PUSH_DEBOUNCE_MS);
}

export async function deleteFromCloud(_userId: string, clientId: string) {
  try {
    await deleteRevisionSyllabus({ data: { clientId } });
  } catch (e) {
    console.warn("[revisionSync] delete failed", e);
  }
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
