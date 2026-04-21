import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ArrowLeft, Sparkles } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";

export const Route = createFileRoute("/personal-info")({
  validateSearch: (search: Record<string, unknown>) => ({
    phone: (search.phone as string) || "",
  }),
  head: () => ({
    meta: [
      { title: "ব্যক্তিগত তথ্য — অনুশীলন" },
      { name: "description", content: "তোমার তথ্য দাও, আমরা সেরা রুটিন সাজিয়ে দিচ্ছি।" },
    ],
  }),
  component: PersonalInfoPage,
});

const classes = ["নবম", "দশম", "একাদশ", "দ্বাদশ"];

function PersonalInfoPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { phone: initialPhone } = Route.useSearch();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState(initialPhone);
  const [college, setCollege] = useState("");
  const [klass, setKlass] = useState("দ্বাদশ");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("আগে লগ ইন করো");
      navigate({ to: "/" });
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.from("profiles").upsert({
        id: user.id,
        email: user.email,
        name,
        phone,
        college,
        klass,
      });
      if (error) throw error;
      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          "anushilan-user",
          JSON.stringify({ name, phone, klass, college }),
        );
      }
      toast.success("তথ্য সংরক্ষিত!");
      navigate({ to: "/dashboard" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "সংরক্ষণ ব্যর্থ";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center justify-between px-5 py-4">
          <Link
            to="/"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border text-foreground hover:bg-accent"
            aria-label="পেছনে যাও"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-md px-6 pb-16 pt-4">
        <h1 className="text-3xl font-bold leading-tight text-foreground">ব্যক্তিগত তথ্য</h1>
        <p className="mt-2 text-sm text-muted-foreground text-balance">
          চলো শুরু করি! তোমার সম্পর্কে কিছু জানাও।
        </p>

        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-brand/20 bg-accent/40 p-4">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-brand-foreground">
            <Sparkles className="h-4 w-4" />
          </span>
          <p className="text-sm text-foreground">
            আমি তোমার জন্য সেরা রুটিন সাজিয়ে দিচ্ছি! 🌱
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <Field label="নাম">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="তোমার নাম"
              className="input-base"
            />
          </Field>

          <Field label="মোবাইল নাম্বার">
            <input
              required
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="input-base"
            />
          </Field>

          <Field label="কলেজ">
            <input
              required
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              placeholder="তোমার কলেজের নাম"
              className="input-base"
            />
          </Field>

          <Field label="শ্রেণী">
            <div className="flex flex-wrap gap-2">
              {classes.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setKlass(c)}
                  className={
                    "rounded-full border px-4 py-2 text-sm font-medium transition-colors " +
                    (klass === c
                      ? "border-brand bg-brand text-brand-foreground"
                      : "border-border bg-card text-foreground hover:bg-accent")
                  }
                >
                  {c}
                </button>
              ))}
            </div>
          </Field>

          <button
            type="submit"
            disabled={submitting}
            className="mt-4 w-full rounded-2xl bg-brand px-5 py-4 text-base font-semibold text-brand-foreground transition-transform active:scale-[0.98] glow-brand disabled:opacity-60"
          >
            {submitting ? "সংরক্ষণ হচ্ছে..." : "ড্যাশবোর্ডে যাও"}
          </button>
        </form>
      </main>

      <style>{`
        .input-base {
          width: 100%;
          border-radius: 1rem;
          border: 1px solid var(--color-border);
          background: var(--color-input);
          padding: 0.95rem 1.15rem;
          font-size: 0.95rem;
          color: var(--color-foreground);
          outline: none;
          transition: border-color .15s, box-shadow .15s;
        }
        .input-base::placeholder { color: var(--color-muted-foreground); opacity: .7; }
        .input-base:focus {
          border-color: var(--color-brand);
          box-shadow: 0 0 0 3px color-mix(in oklab, var(--color-brand) 25%, transparent);
        }
      `}</style>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-foreground">{label}</label>
      {children}
    </div>
  );
}
