import { useRouterState } from "@tanstack/react-router";
import { AnimatePresence } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { LoadingScreen } from "@/components/LoadingScreen";

/**
 * Shows the LoadingScreen for a brief flash ONLY when navigating between the
 * five main bottom-nav pages: /dashboard, /resources, /exam, /teachers-content, /profile.
 *
 * Internal/sub-pages (e.g. /personal-info, /achievements, /support, /history,
 * /exam/select, /exam/practice/...) do NOT trigger the overlay — they rely on
 * the global click/tap effect for feedback.
 */
const MIN_VISIBLE_MS = 1500;

const MAIN_ROUTES = ["/dashboard", "/resources", "/exam", "/teachers-content", "/profile"] as const;

function isMainRoute(pathname: string): boolean {
  // Only exact matches — sub-paths like /exam/select should NOT count.
  return (MAIN_ROUTES as readonly string[]).includes(pathname);
}

export function RouteLoadingOverlay() {
  const location = useRouterState({ select: (s) => s.location.pathname });
  const [visible, setVisible] = useState(false);
  const hideTimerRef = useRef<number | null>(null);
  const lastPathRef = useRef<string>(location);
  const isFirstRunRef = useRef(true);

  useEffect(() => {
    if (isFirstRunRef.current) {
      isFirstRunRef.current = false;
      lastPathRef.current = location;
      return;
    }
    const prev = lastPathRef.current;
    const next = location;
    lastPathRef.current = next;

    // Show overlay ONLY when both previous and next routes are main bottom-nav routes.
    if (prev !== next && isMainRoute(prev) && isMainRoute(next)) {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      setVisible(true);
      hideTimerRef.current = window.setTimeout(() => {
        setVisible(false);
        hideTimerRef.current = null;
      }, MIN_VISIBLE_MS);
    }
  }, [location]);

  useEffect(
    () => () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    },
    [],
  );

  return (
    <AnimatePresence mode="wait">
      {visible ? <LoadingScreen key="route-loading" /> : null}
    </AnimatePresence>
  );
}
