import { useRouterState } from "@tanstack/react-router";
import { AnimatePresence } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { LoadingScreen } from "@/components/LoadingScreen";

/**
 * Shows the LoadingScreen for a brief flash on every route navigation,
 * giving the app a smooth "premium" hand-off between pages.
 *
 * Strategy:
 * - When the router enters a "pending" / "loading" status, show the overlay.
 * - Once it returns to "idle", keep the overlay up for a minimum of MIN_MS so
 *   even instant client-side navigations get a visible transition flash.
 */
const MIN_VISIBLE_MS = 450;

export function RouteLoadingOverlay() {
  const status = useRouterState({ select: (s) => s.status });
  const location = useRouterState({ select: (s) => s.location.pathname });
  const [visible, setVisible] = useState(false);
  const shownAtRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const lastPathRef = useRef<string>(location);
  const isFirstRunRef = useRef(true);

  // Trigger overlay on every pathname change (covers fast/cached navigations).
  useEffect(() => {
    if (isFirstRunRef.current) {
      isFirstRunRef.current = false;
      lastPathRef.current = location;
      return;
    }
    if (location !== lastPathRef.current) {
      lastPathRef.current = location;
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      shownAtRef.current = Date.now();
      setVisible(true);
      // Hide after the minimum visible window.
      hideTimerRef.current = window.setTimeout(() => {
        setVisible(false);
        hideTimerRef.current = null;
      }, MIN_VISIBLE_MS);
    }
  }, [location]);

  // Also extend visibility while router is in a pending state (slow data loads).
  useEffect(() => {
    if (status === "pending") {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      shownAtRef.current = shownAtRef.current ?? Date.now();
      setVisible(true);
    } else if (status === "idle" && visible) {
      const elapsed = shownAtRef.current ? Date.now() - shownAtRef.current : MIN_VISIBLE_MS;
      const remaining = Math.max(0, MIN_VISIBLE_MS - elapsed);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = window.setTimeout(() => {
        setVisible(false);
        shownAtRef.current = null;
        hideTimerRef.current = null;
      }, remaining);
    }
    return () => {
      // do not clear here — timers are managed across status changes
    };
  }, [status, visible]);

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
