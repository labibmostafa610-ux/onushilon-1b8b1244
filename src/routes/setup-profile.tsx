import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ArrowLeft, Sparkles, ChevronDown } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/personal";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/setup-profile")({
  head: () => ({
    meta: [
      { title: "প্রোফাইল সম্পূর্ণ করো — অনুশীলন" },
      {
        name: "description",
        content: "তোমার তথ্য দাও — নাম, প্রতিষ্ঠান, শ্রেণি ও গ্রুপ। আমরা তোমার জন্য সেরা অভিজ্ঞতা সাজিয়ে দিচ্ছি।",
      },
    ],
  }),
  component: SetupProfilePage,
});

const STANDARDS = ["HSC or equivalent", "SSC or equivalent"] as const;
const GROUPS = ["Science", "Arts"] as const;

function SetupProfilePage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  const [fullName, setFullName] = useState("");
  const [institution, setInstitution] = useState("");
  const [standard, setStandard] = useState<string>("");
  const [studyGroup, setStudyGroup] = useState<string>("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(true);

  // Auth gate + prefill from existing profile (if any)
  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/", replace: true });
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name, institution, standard, study_group, phone_number")
        .eq("id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (data) {
        setFullName(data.full_name ?? "");
        setInstitution(data.institution ?? "");
        setStandard(data.standard ?? "");
        setStudyGroup(data.study_group ?? "");
        setPhoneNumber(data.phone_number ?? "");

        // If profile is already complete, skip straight to the dashboard.
        if (
          data.full_name &&
          data.institution &&
          data.standard &&
          data.study_group &&
          data.phone_number
        ) {
          navigate({ to: "/dashboard", replace: true });
          return;
        }
      }
      setBootstrapping(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [loading, user, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("আগে লগ ইন করো");
      navigate({ to: "/" });
      return;
    }
    if (!fullName.trim() || !institution.trim() || !standard || !studyGroup || !phoneNumber.trim()) {
      toast.error("সব তথ্য পূরণ করো");
      return;
    }
    if (!/^\d{6,}$/.test(phoneNumber.trim())) {
      toast.error("সঠিক ফোন নম্বর দাও (শুধু সংখ্যা)");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.from("profiles").upsert(
        {
          id: user.id,
          email: user.email,
          full_name: fullName.trim(),
          name: fullName.trim(),
          institution: institution.trim(),
          college: institution.trim(),
          standard,
          klass: standard,
          study_group: studyGroup,
          phone_number: phoneNumber.trim(),
          phone: phoneNumber.trim(),
        },
        { onConflict: "id" },
      );
      if (error) throw error;
      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          "anushilan-user",
          JSON.stringify({
            name: fullName.trim(),
            institution: institution.trim(),
            standard,
            study_group: studyGroup,
            phone_number: phoneNumber.trim(),
          }),
        );
      }
      toast.success("প্রোফাইল সংরক্ষিত!");
      navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "সংরক্ষণ ব্যর্থ";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || bootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      </div>
    );
  }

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
        <h1 className="text-3xl font-bold leading-tight text-foreground">প্রোফাইল সম্পূর্ণ করো</h1>
        <p className="mt-2 text-sm text-muted-foreground text-balance">
          চলো শুরু করি! তোমার সম্পর্কে কিছু জানাও।
        </p>

        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-brand/20 bg-accent/40 p-4">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-brand-foreground">
            <Sparkles className="h-4 w-4" />
          </span>
          <p className="text-sm text-foreground">
            ড্যাশবোর্ডে যাওয়ার আগে এই তথ্যগুলো পূরণ করা জরুরি। 🌱
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
          <Field label="নাম">
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="তোমার পুরো নাম"
              className="input-base"
              autoComplete="name"
            />
          </Field>

          <Field label="প্রতিষ্ঠান (Institution)">
            <input
              required
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="স্কুল / কলেজ / বিশ্ববিদ্যালয়ের নাম"
              className="input-base"
              autoComplete="organization"
            />
          </Field>

          <Field label="শ্রেণি (Standard)">
            <Select value={standard} onValueChange={setStandard}>
              <SelectTrigger
                className="h-auto w-full rounded-2xl border border-border bg-input px-5 py-3.5 text-base text-foreground data-[placeholder]:text-muted-foreground/70 [&>svg]:hidden focus:ring-2 focus:ring-brand/30"
                aria-label="শ্রেণি বাছাই করো"
              >
                <SelectValue placeholder="তোমার শ্রেণি বাছাই করো" />
                <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-60" />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                {STANDARDS.map((s) => (
                  <SelectItem key={s} value={s} className="rounded-xl py-3 text-base">
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field label="গ্রুপ (Group)">
            <Select value={studyGroup} onValueChange={setStudyGroup}>
              <SelectTrigger
                className="h-auto w-full rounded-2xl border border-border bg-input px-5 py-3.5 text-base text-foreground data-[placeholder]:text-muted-foreground/70 [&>svg]:hidden focus:ring-2 focus:ring-brand/30"
                aria-label="গ্রুপ বাছাই করো"
              >
                <SelectValue placeholder="তোমার গ্রুপ বাছাই করো" />
                <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-60" />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                {GROUPS.map((g) => (
                  <SelectItem key={g} value={g} className="rounded-xl py-3 text-base">
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field label="ফোন নাম্বার (Phone Number)">
            <input
              required
              type="number"
              inputMode="numeric"
              pattern="[0-9]*"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="01XXXXXXXXX"
              className="input-base"
              autoComplete="tel"
            />
          </Field>

          <button
            type="submit"
            disabled={submitting}
            className="mt-4 w-full rounded-2xl bg-brand px-5 py-4 text-base font-semibold text-brand-foreground transition-transform active:scale-[0.98] glow-brand disabled:opacity-60"
          >
            {submitting ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করে ড্যাশবোর্ডে যাও"}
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
        /* Hide spinner on number inputs */
        .input-base[type="number"]::-webkit-outer-spin-button,
        .input-base[type="number"]::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        .input-base[type="number"] { -moz-appearance: textfield; }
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
