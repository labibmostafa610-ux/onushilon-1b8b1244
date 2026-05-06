import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import {
  Pencil,
  Save,
  X,
  User as UserIcon,
  Phone,
  GraduationCap,
  School,
  BookOpen,
  Loader2,
} from "lucide-react";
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

export const Route = createFileRoute("/personal-info")({
  head: () => ({
    meta: [
      { title: "ব্যক্তিগত তথ্য — অনুশীলন" },
      { name: "description", content: "তোমার ব্যক্তিগত তথ্য দেখো ও সম্পাদনা করো।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <PersonalInfoPage />
    </RequireAuth>
  ),
});

const STANDARDS = ["HSC or equivalent", "SSC or equivalent"] as const;
const GROUPS = ["Science", "Arts"] as const;

type ProfileForm = {
  fullName: string;
  institution: string;
  standard: string;
  studyGroup: string;
  phoneNumber: string;
};

const EMPTY: ProfileForm = {
  fullName: "",
  institution: "",
  standard: "",
  studyGroup: "",
  phoneNumber: "",
};

function PersonalInfoPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState<ProfileForm>(EMPTY);
  const [draft, setDraft] = useState<ProfileForm>(EMPTY);

  // Load existing profile
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data: row } = await supabase
        .from("profiles")
        .select("full_name, name, institution, standard, study_group, phone_number, phone")
        .eq("id", user.id)
        .maybeSingle();
      if (cancelled) return;
      const next: ProfileForm = {
        fullName: row?.full_name || row?.name || "",
        institution: row?.institution || "",
        standard: row?.standard || "",
        studyGroup: row?.study_group || "",
        phoneNumber: row?.phone_number || row?.phone || "",
      };
      setData(next);
      setDraft(next);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const startEdit = () => {
    setDraft(data);
    setEditing(true);
  };

  const cancelEdit = () => {
    setDraft(data);
    setEditing(false);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("আগে লগ ইন করো");
      navigate({ to: "/" });
      return;
    }
    const { fullName, institution, standard, studyGroup, phoneNumber } = draft;
    if (!fullName.trim() || !institution.trim() || !standard || !studyGroup || !phoneNumber.trim()) {
      toast.error("সব তথ্য পূরণ করো");
      return;
    }
    if (!/^\d{6,}$/.test(phoneNumber.trim())) {
      toast.error("সঠিক ফোন নম্বর দাও (শুধু সংখ্যা)");
      return;
    }
    setSaving(true);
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
      const saved: ProfileForm = {
        fullName: fullName.trim(),
        institution: institution.trim(),
        standard,
        studyGroup,
        phoneNumber: phoneNumber.trim(),
      };
      setData(saved);
      setDraft(saved);
      setEditing(false);
      toast.success("তথ্য সংরক্ষিত হয়েছে");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "সংরক্ষণ ব্যর্থ";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <PageShell title="ব্যক্তিগত তথ্য">
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> লোড হচ্ছে...
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell title="ব্যক্তিগত তথ্য">
      <div className="mb-4 flex items-center justify-between">
        <Link
          to="/profile"
          className="text-[14px] font-semibold text-muted-foreground hover:text-foreground"
        >
          ← প্রোফাইলে ফিরে যাও
        </Link>
        {!editing ? (
          <button
            type="button"
            onClick={startEdit}
            className="flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-[14px] font-semibold text-brand-foreground transition-transform active:scale-[0.97]"
          >
            <Pencil className="h-3.5 w-3.5" />
            সম্পাদনা করো
          </button>
        ) : (
          <button
            type="button"
            onClick={cancelEdit}
            disabled={saving}
            className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-[14px] font-semibold text-foreground hover:bg-accent/50 disabled:opacity-60"
          >
            <X className="h-3.5 w-3.5" />
            বাতিল
          </button>
        )}
      </div>

      {!editing ? (
        <section className="space-y-2.5">
          <InfoRow
            icon={<UserIcon className="h-4 w-4" />}
            iconBg="#3b82f6"
            label="পুরো নাম"
            value={data.fullName}
          />
          <InfoRow
            icon={<Phone className="h-4 w-4" />}
            iconBg="#22c55e"
            label="মোবাইল নম্বর"
            value={data.phoneNumber}
          />
          <InfoRow
            icon={<GraduationCap className="h-4 w-4" />}
            iconBg="#f59e0b"
            label="ক্যাটাগরি"
            value={data.standard}
          />
          <InfoRow
            icon={<BookOpen className="h-4 w-4" />}
            iconBg="#a855f7"
            label="গ্রুপ"
            value={data.studyGroup}
          />
          <InfoRow
            icon={<School className="h-4 w-4" />}
            iconBg="#ef4444"
            label="প্রতিষ্ঠান"
            value={data.institution}
          />
        </section>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="পুরো নাম">
            <input
              required
              value={draft.fullName}
              onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
              placeholder="তোমার পুরো নাম"
              className="input-base"
            />
          </Field>

          <Field label="মোবাইল নম্বর">
            <input
              required
              type="tel"
              inputMode="numeric"
              value={draft.phoneNumber}
              onChange={(e) =>
                setDraft({ ...draft, phoneNumber: e.target.value })
              }
              placeholder="01XXXXXXXXX"
              className="input-base"
            />
          </Field>

          <Field label="ক্যাটাগরি">
            <Select
              value={draft.standard}
              onValueChange={(v) => setDraft({ ...draft, standard: v })}
            >
              <SelectTrigger className="input-base h-auto">
                <SelectValue placeholder="ক্যাটাগরি নির্বাচন করো" />
              </SelectTrigger>
              <SelectContent>
                {STANDARDS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field label="গ্রুপ">
            <Select
              value={draft.studyGroup}
              onValueChange={(v) => setDraft({ ...draft, studyGroup: v })}
            >
              <SelectTrigger className="input-base h-auto">
                <SelectValue placeholder="গ্রুপ নির্বাচন করো" />
              </SelectTrigger>
              <SelectContent>
                {GROUPS.map((g) => (
                  <SelectItem key={g} value={g}>
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field label="প্রতিষ্ঠান">
            <input
              required
              value={draft.institution}
              onChange={(e) =>
                setDraft({ ...draft, institution: e.target.value })
              }
              placeholder="তোমার প্রতিষ্ঠানের নাম"
              className="input-base"
            />
          </Field>

          <button
            type="submit"
            disabled={saving}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand px-5 py-3.5 text-[16px] font-semibold text-brand-foreground transition-transform active:scale-[0.98] glow-brand disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                সংরক্ষণ হচ্ছে...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                সংরক্ষণ করো
              </>
            )}
          </button>
        </form>
      )}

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
    </PageShell>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-[14px] font-semibold text-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}

function InfoRow({
  icon,
  iconBg,
  label,
  value,
}: {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3.5">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white shadow-sm"
        style={{ background: iconBg }}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-medium text-muted-foreground">{label}</p>
        <p className="truncate text-[16px] font-semibold text-foreground">
          {value || <span className="text-muted-foreground">—</span>}
        </p>
      </div>
    </div>
  );
}
