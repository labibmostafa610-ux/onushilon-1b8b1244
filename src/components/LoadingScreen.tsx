import { motion } from "framer-motion";
import { Logo } from "@/components/Logo";

interface LoadingScreenProps {
  /** Optional override label. Defaults to "Loading..." */
  label?: string;
  /** When true, render fixed full-screen overlay (z-50). Defaults to true. */
  overlay?: boolean;
}

/**
 * Full-screen loading screen featuring the অনুশীলন logo and a spinning loader.
 * Used both for inter-route transitions and as the "Marksheet Evaluating..." screen.
 */
export function LoadingScreen({ label = "Loading...", overlay = true }: LoadingScreenProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className={
        (overlay ? "fixed inset-0 z-[100] " : "min-h-screen ") +
        "flex flex-col items-center justify-center bg-background/95 backdrop-blur-md"
      }
      aria-live="polite"
      aria-busy="true"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center gap-6"
      >
        <Logo size="xl" />

        <div className="flex items-center gap-3">
          <span
            className="inline-block h-6 w-6 animate-spin rounded-full border-[3px] border-brand/30 border-t-brand"
            aria-hidden
          />
          <span className="text-[16px] font-semibold tracking-wide text-foreground">
            {label}
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
}
