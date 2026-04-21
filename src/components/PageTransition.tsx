import { motion } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Slide-in-from-right page transition.
 * Wrap a page's root content with this to get a smooth horizontal slide
 * whenever the route mounts (forward navigation).
 *
 * For "back" feel we rely on browser back gesture + the next page mounting
 * with the same slide — keeps the implementation simple and dependency-light.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 32 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -32 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      style={{ willChange: "transform, opacity" }}
    >
      {children}
    </motion.div>
  );
}
