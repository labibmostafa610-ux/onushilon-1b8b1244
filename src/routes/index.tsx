import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AuthForm } from "@/components/AuthForm";
import { useAuth } from "@/lib/auth";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "অনুশীলন — তোমার প্রস্তুতি সহায়ক" },
      { name: "description", content: "অনুশীলনে স্বাগতম — তোমার পড়াশোনার সঙ্গী।" },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");

  useEffect(() => {
    if (!loading && user) {
      navigate({ to: "/dashboard" });
    }
  }, [user, loading, navigate]);

  const openAuth = (mode: "login" | "signup") => {
    setAuthMode(mode);
    setAuthOpen(true);
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      {/* Watermark logo */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.06] dark:opacity-[0.08]"
      >
        <div className="scale-[1.6] sm:scale-[2.2] md:scale-[2.8]">
          <Logo size="xl" />
        </div>
      </div>

      {/* Soft radial accent */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 50% at 50% 30%, color-mix(in oklab, var(--brand) 12%, transparent), transparent 70%)",
        }}
      />

      <div className="absolute right-5 top-5 z-10">
        <ThemeToggle />
      </div>

      {/* Hero */}
      <main className="relative z-10 mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 py-12">
        <div className="animate-fade-in flex flex-col items-center text-center" style={{ animationDuration: "0.7s" }}>
          <Logo size="xl" />
          <div className="mt-4 h-px w-20 bg-border" />
          <h1 className="mt-6 text-2xl font-bold text-foreground sm:text-3xl">
            স্বাগতম <span className="text-brand">অনুশীলনে</span>
          </h1>
          <p className="mt-3 max-w-xs text-sm text-muted-foreground sm:text-base">
            এইচএসসি, এসএসসি ও অ্যাডমিশনের জন্য তোমার সম্পূর্ণ প্রস্তুতি সঙ্গী।
          </p>

          <div className="mt-8 grid w-full max-w-xs grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => openAuth("login")}
              className="rounded-2xl bg-brand px-5 py-3.5 text-base font-semibold text-brand-foreground transition-transform active:scale-[0.98] glow-brand"
            >
              লগ ইন
            </button>
            <button
              type="button"
              onClick={() => openAuth("signup")}
              className="rounded-2xl border-2 border-brand bg-transparent px-5 py-3.5 text-base font-semibold text-brand transition-colors hover:bg-brand/10"
            >
              সাইনআপ
            </button>
          </div>

          <p className="mt-8 text-center text-xs text-muted-foreground">
            এগিয়ে যাওয়ার মাধ্যমে তুমি শর্তাবলী মেনে নিচ্ছো।
          </p>
        </div>
      </main>

      <Dialog open={authOpen} onOpenChange={setAuthOpen}>
        <DialogContent className="max-w-md rounded-3xl border-border bg-card p-6 sm:p-7">
          <DialogHeader className="items-center text-center">
            <div className="mb-2 flex justify-center">
              <Logo size="md" />
            </div>
            <DialogTitle className="text-lg font-bold text-foreground">
              {authMode === "login" ? "আবার স্বাগতম" : "অ্যাকাউন্ট তৈরি করো"}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              ইমেইল-পাসওয়ার্ড অথবা Google দিয়ে চালিয়ে যাও।
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2">
            <AuthForm initialMode={authMode} onSuccess={() => setAuthOpen(false)} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
