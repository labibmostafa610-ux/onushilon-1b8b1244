import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Logo } from "@/components/Logo";
import { RequireAuth } from "@/components/RequireAuth";
import { z } from "zod";

const searchSchema = z.object({
  /** Where to send the student after evaluation completes. */
  next: z.enum(["mock", "practice"]).default("mock"),
});

export const Route = createFileRoute("/exam/evaluating")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "মার্কশিট তৈরি হচ্ছে" },
      { name: "description", content: "তোমার পরীক্ষার ফলাফল মূল্যায়ন করা হচ্ছে।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <EvaluatingPage />
    </RequireAuth>
  ),
});

const TOTAL_MS = 5000;

function EvaluatingPage() {
  const navigate = useNavigate();
  const { next } = Route.useSearch();
  const [progress, setProgress] = useState(0);

  // Smooth progress animation 0 -> 100 over TOTAL_MS
  useEffect(() => {
    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      setProgress(Math.min(100, (elapsed / TOTAL_MS) * 100));
    }, 50);
    return () => window.clearInterval(interval);
  }, []);

  // Auto-navigate after 5 seconds
  useEffect(() => {
    const id = window.setTimeout(() => {
      const to = next === "practice" ? "/exam/practice/result" : "/exam/result";
      navigate({ to, replace: true });
    }, TOTAL_MS);
    return () => window.clearTimeout(id);
  }, [navigate, next]);

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (progress / 100) * circumference;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="flex min-h-screen flex-col items-center justify-center gap-10 bg-background px-6"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 8 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <Logo size="xl" />
      </motion.div>

      <div className="flex flex-col items-center gap-5">
        {/* Circular progress loader */}
        <div className="relative h-28 w-28">
          <svg
            viewBox="0 0 100 100"
            className="h-full w-full -rotate-90"
            aria-hidden
          >
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="var(--color-muted)"
              strokeWidth="8"
            />
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="var(--color-brand)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: "stroke-dashoffset 80ms linear" }}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-[20px] font-bold tabular-nums text-brand">
              {Math.round(progress)}%
            </span>
          </div>
        </div>

        <div className="text-center">
          <h1 className="text-[22px] font-bold text-foreground">
            Marksheet Evaluating...
          </h1>
          <p className="mt-1.5 text-[14px] text-muted-foreground">
            তোমার উত্তর যাচাই করা হচ্ছে — একটু অপেক্ষা করো।
          </p>
        </div>
      </div>
    </motion.div>
  );
}
