import { useState, useMemo, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Facebook, Eye, EyeOff, Info } from "lucide-react";
import { supabase } from "@/integrations/supabase/personal";
import { toast } from "sonner";

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const labels = ["খুব দুর্বল", "দুর্বল", "মোটামুটি", "ভালো", "শক্তিশালী", "অত্যন্ত শক্তিশালী"];
  const colors = [
    "bg-destructive",
    "bg-destructive",
    "bg-yellow-500",
    "bg-yellow-500",
    "bg-green-500",
    "bg-green-600",
  ];
  return { score, label: labels[score], color: colors[score] };
}

export function AuthForm({
  initialMode = "login",
  onSuccess,
}: {
  initialMode?: "login" | "signup";
  onSuccess?: () => void;
}) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const passwordsMatch = password === confirmPassword;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (mode === "signup") {
      if (password.length < 6) {
        toast.error("পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে");
        return;
      }
      if (!passwordsMatch) {
        toast.error("পাসওয়ার্ড মিলছে না");
        return;
      }
    }
    setSubmitting(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/setup-profile` },
        });
        if (error) throw error;
        if (data.session) {
          toast.success("সাইনআপ সফল! এখন প্রোফাইল পূরণ করো।");
          onSuccess?.();
          navigate({ to: "/setup-profile" });
        } else {
          toast.success("সাইনআপ সফল! ইমেইলে পাঠানো লিঙ্কে ক্লিক করে অ্যাকাউন্ট ভেরিফাই করো, তারপর লগ ইন করো।");
          setMode("login");
          setPassword("");
          setConfirmPassword("");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("স্বাগতম!");
        onSuccess?.();
        // Always route through setup-profile; the page itself will forward to
        // /dashboard if the profile is already complete.
        navigate({ to: "/setup-profile" });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "কিছু একটা ভুল হয়েছে";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    toast.info("গুগল লগইন সাময়িকভাবে বন্ধ আছে। ইমেইল ব্যবহার করো।");
  };

  return (
    <div className="w-full">
      {/* Maintenance disclaimer */}
      <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-warning/40 bg-warning/10 p-3.5">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-warning/20 text-warning">
          <Info className="h-3.5 w-3.5" />
        </span>
        <p className="text-xs leading-relaxed text-foreground">
          আমাদের সিস্টেম আপডেট চলছে। সাময়িকভাবে গুগল লগইন বন্ধ আছে। অনুগ্রহ করে ইমেইল এবং পাসওয়ার্ড ব্যবহার করে সাইন-আপ বা লগইন করো। ধন্যবাদ!
        </p>
      </div>

      <div className="flex w-full rounded-2xl border border-border bg-card p-1">
        <button
          type="button"
          onClick={() => setMode("login")}
          className={
            "flex-1 rounded-xl py-2.5 text-sm font-semibold transition-colors " +
            (mode === "login" ? "bg-brand text-brand-foreground" : "text-muted-foreground")
          }
        >
          লগ ইন
        </button>
        <button
          type="button"
          onClick={() => setMode("signup")}
          className={
            "flex-1 rounded-xl py-2.5 text-sm font-semibold transition-colors " +
            (mode === "signup" ? "bg-brand text-brand-foreground" : "text-muted-foreground")
          }
        >
          সাইনআপ
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 w-full space-y-4">
        <div className="space-y-2">
          <label htmlFor="email" className="block text-sm font-medium text-foreground">
            ইমেইল
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-2xl border border-border bg-input px-5 py-3.5 text-base text-foreground placeholder:text-muted-foreground/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="password" className="block text-sm font-medium text-foreground">
            পাসওয়ার্ড
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-2xl border border-border bg-input px-5 py-3.5 pr-12 text-base text-foreground placeholder:text-muted-foreground/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "পাসওয়ার্ড লুকাও" : "পাসওয়ার্ড দেখাও"}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {mode === "signup" && password.length > 0 && (
            <div className="space-y-1">
              <div className="flex h-1.5 gap-1">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className={`flex-1 rounded-full transition-colors ${i < strength.score ? strength.color : "bg-border"}`}
                  />
                ))}
              </div>
              <p className="text-xs text-muted-foreground">শক্তি: {strength.label}</p>
            </div>
          )}
        </div>

        {mode === "signup" && (
          <div className="space-y-2">
            <label htmlFor="confirmPassword" className="block text-sm font-medium text-foreground">
              পাসওয়ার্ড নিশ্চিত করো
            </label>
            <div className="relative">
              <input
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className={
                  "w-full rounded-2xl border bg-input px-5 py-3.5 pr-12 text-base text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 " +
                  (confirmPassword.length > 0 && !passwordsMatch
                    ? "border-destructive focus:border-destructive focus:ring-destructive/30"
                    : "border-border focus:border-brand focus:ring-brand/30")
                }
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={showConfirmPassword ? "পাসওয়ার্ড লুকাও" : "পাসওয়ার্ড দেখাও"}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-muted-foreground hover:text-foreground"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {confirmPassword.length > 0 && !passwordsMatch && (
              <p className="text-xs text-destructive">পাসওয়ার্ড মিলছে না</p>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-2xl bg-brand px-5 py-3.5 text-base font-semibold text-brand-foreground transition-transform active:scale-[0.98] glow-brand disabled:opacity-60"
        >
          {submitting ? "অপেক্ষা করো..." : mode === "signup" ? "সাইনআপ করো" : "লগ ইন করো"}
        </button>
      </form>

      <div className="my-5 flex w-full items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted-foreground">অথবা</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <div className="grid w-full grid-cols-2 gap-3">
        <button
          type="button"
          disabled
          className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm font-medium text-foreground opacity-50"
        >
          <Facebook className="h-4 w-4" />
          Facebook
        </button>
        <button
          type="button"
          onClick={handleGoogle}
          disabled
          aria-disabled="true"
          title="রক্ষণাবেক্ষণ চলছে"
          className="relative flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm font-medium text-foreground opacity-50 cursor-not-allowed"
        >
          <GoogleIcon className="h-4 w-4" />
          Google
          <span className="absolute -top-2 -right-1 rounded-full bg-warning px-1.5 py-0.5 text-[9px] font-bold text-warning-foreground shadow-sm">
            Maintenance
          </span>
        </button>
      </div>
    </div>
  );
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M21.35 11.1H12v3.2h5.35c-.23 1.4-1.62 4.1-5.35 4.1-3.22 0-5.85-2.66-5.85-5.95s2.63-5.95 5.85-5.95c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.69 4.07 14.55 3.1 12 3.1 6.96 3.1 2.9 7.16 2.9 12.2s4.06 9.1 9.1 9.1c5.26 0 8.74-3.69 8.74-8.9 0-.6-.06-1.05-.14-1.5z"
      />
    </svg>
  );
}
