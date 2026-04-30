// Reactive hook around the localStorage revision syllabus store.
// Auto-pushes changes to Lovable Cloud and hydrates from cloud on first login.
import { useCallback, useEffect, useState } from "react";
import { loadAll, type RevisionSyllabus } from "@/lib/revisionSyllabus";
import { hydrateOnLogin, schedulePush } from "@/lib/revisionSync";
import { useAuth } from "@/lib/auth";

export function useRevisionSyllabus() {
  const { user } = useAuth();
  const [items, setItems] = useState<RevisionSyllabus[]>(() => loadAll());

  const refresh = useCallback(() => setItems(loadAll()), []);

  // Listen for in-app + cross-tab changes.
  useEffect(() => {
    const onChange = () => {
      refresh();
      schedulePush(user?.id);
    };
    window.addEventListener("revisionSyllabus:changed", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener("revisionSyllabus:changed", onChange);
      window.removeEventListener("storage", onChange);
    };
  }, [user?.id, refresh]);

  // On login, pull from cloud if local is empty.
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      await hydrateOnLogin(user.id);
      if (!cancelled) refresh();
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, refresh]);

  return { items, refresh };
}
