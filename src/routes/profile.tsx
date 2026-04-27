import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import {
  LogOut,
  Settings,
  HelpCircle,
  Trophy,
  ChevronRight,
  User,
  Camera,
  UserCog,
  Loader2,
  Bell,
  Moon,
  Sun,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/personal";
import { useLeaderboard } from "@/hooks/useDashboardData";
import { useTheme } from "@/lib/theme";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "প্রোফাইল — অনুশীলন" },
      { name: "description", content: "তোমার প্রোফাইল ও সেটিংস।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <ProfilePage />
    </RequireAuth>
  ),
});

const NOTIF_KEY = "anushilan-notifications-enabled";

// Convert ASCII number to Bangla numerals
function toBangla(n: number | string): string {
  const map: Record<string, string> = {
    "0": "০", "1": "১", "2": "২", "3": "৩", "4": "৪",
    "5": "৫", "6": "৬", "7": "৭", "8": "৮", "9": "৯",
  };
  return String(n).replace(/\d/g, (d) => map[d] ?? d);
}

function formatPoints(n: number): string {
  return toBangla(n.toLocaleString("en-US"));
}

function ProfilePage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const qc = useQueryClient();

  const [fullName, setFullName] = useState<string>("শিক্ষার্থী");
  const [category, setCategory] = useState<string>("—");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Realtime points + rank from leaderboard hook
  const { me } = useLeaderboard(3);

  // Streak query (consecutive days with at least one exam result, ending today/yesterday)
  const streakQuery = useQuery({
    queryKey: ["profile-streak", user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<number> => {
      const { data, error } = await supabase
        .from("exam_results")
        .select("created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(365);
      if (error) throw error;
      if (!data || data.length === 0) return 0;
      const days = new Set<string>();
      for (const row of data) {
        const d = new Date(row.created_at as string);
        const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
        days.add(key);
      }
      // Count consecutive days starting from today (or yesterday if today empty)
      const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const today = new Date();
      let cursor = new Date(today);
      let streak = 0;
      if (!days.has(dayKey(cursor))) {
        // allow starting from yesterday
        cursor.setDate(cursor.getDate() - 1);
        if (!days.has(dayKey(cursor))) return 0;
      }
      while (days.has(dayKey(cursor))) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      }
      return streak;
    },
  });

  // Realtime: invalidate streak when exam_results change for this user
  useEffect(() => {
    if (!user?.id) return;
    const ch = supabase
      .channel(`profile-results-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "exam_results", filter: `user_id=eq.${user.id}` },
        () => qc.invalidateQueries({ queryKey: ["profile-streak", user.id] })
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user?.id, qc]);

  // Load profile from Supabase
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name, name, klass, standard, study_group, avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (data) {
        const display =
          (data.full_name && data.full_name.trim()) ||
          (data.name && data.name.trim()) ||
          user.email?.split("@")[0] ||
          "শিক্ষার্থী";
        setFullName(display);
        const cat =
          (data.standard && data.standard.trim()) ||
          (data.study_group && data.study_group.trim()) ||
          (data.klass && data.klass.trim()) ||
          "—";
        setCategory(cat);
        setAvatarUrl(data.avatar_url || null);
      } else {
        setFullName(user.email?.split("@")[0] || "শিক্ষার্থী");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.email]);

  const handlePickPhoto = () => fileInputRef.current?.click();

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user?.id) return;
    if (!file.type.startsWith("image/")) {
      toast.error("শুধুমাত্র ছবি আপলোড করা যাবে");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("ছবির আকার সর্বোচ্চ ৫ এমবি হতে পারে");
      return;
    }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;

      const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
      const publicUrl = pub.publicUrl;

      const { error: updErr } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", user.id);
      if (updErr) throw updErr;

      setAvatarUrl(publicUrl);
      toast.success("প্রোফাইল ছবি আপডেট হয়েছে");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "আপলোড ব্যর্থ হয়েছে";
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      toast.success("লগ আউট সফল");
      if (typeof window !== "undefined") {
        window.location.replace("/");
      } else {
        navigate({ to: "/", replace: true });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "লগ আউট ব্যর্থ হয়েছে";
      toast.error(msg);
    }
  };

  // Stats values
  const points = me.data?.total_points ?? 0;
  const rank = me.data?.rank ?? 0;
  const totalUsers = me.data?.total_users ?? 0;
  const streak = streakQuery.data ?? 0;
  const statsLoading = me.isLoading || streakQuery.isLoading;

  return (
    <PageShell title="প্রোফাইল">
      {/* Profile card */}
      <section
        className="mb-5 rounded-2xl border-2 bg-card p-5"
        style={{ borderColor: "color-mix(in oklab, var(--brand) 45%, transparent)" }}
      >
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-brand text-3xl font-bold text-brand-foreground ring-2 ring-[color:color-mix(in_oklab,var(--brand)_45%,transparent)]">
              {avatarUrl ? (
                <img src={avatarUrl} alt={fullName} className="h-full w-full object-cover" />
              ) : (
                <span>{fullName.charAt(0)}</span>
              )}
            </div>
            <button
              type="button"
              onClick={handlePickPhoto}
              disabled={uploading}
              aria-label="প্রোফাইল ছবি পরিবর্তন করো"
              className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-md ring-2 ring-card transition-transform hover:scale-105 disabled:opacity-60"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
          </div>

          <h2 className="mt-4 text-[22px] font-bold text-foreground leading-tight">{fullName}</h2>
          <p className="mt-1 text-[13px] font-semibold text-muted-foreground">{category}</p>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-4">
          <Stat
            label="পয়েন্ট"
            value={statsLoading ? "—" : formatPoints(points)}
          />
          <Stat
            label="র‍্যাঙ্ক"
            value={
              statsLoading
                ? "—"
                : rank > 0
                ? `#${toBangla(rank)}`
                : "—"
            }
            sublabel={
              !statsLoading && totalUsers > 0
                ? `${toBangla(totalUsers)} জন`
                : undefined
            }
          />
          <Stat
            label="স্ট্রিক"
            value={statsLoading ? "—" : toBangla(streak)}
          />
        </div>
      </section>

      {/* Account (FIRST) */}
      <section
        className="mb-5 rounded-2xl border-2 bg-card p-4"
        style={{ borderColor: "color-mix(in oklab, var(--chart-3) 45%, transparent)" }}
      >
        <h3 className="mb-3 flex items-center gap-2 text-[20px] font-bold text-foreground leading-tight">
          <span
            className="flex h-7 w-7 items-center justify-center rounded-md"
            style={{
              background: "color-mix(in oklab, var(--chart-3) 18%, transparent)",
              color: "var(--chart-3)",
            }}
          >
            <User className="h-4 w-4" />
          </span>
          অ্যাকাউন্ট
        </h3>
        <div className="space-y-2.5">
          <NavRow
            to="/personal-info"
            icon={<UserCog className="h-4 w-4" />}
            label="ব্যক্তিগত তথ্য"
            iconBg="#3b82f6"
          />
          <NavRow
            to="/achievements"
            icon={<Trophy className="h-4 w-4" />}
            label="অর্জিত সাফল্যসমূহ"
            iconBg="#f59e0b"
          />
        </div>
      </section>

      {/* Settings (SECOND) */}
      <SettingsSection />

      <button
        type="button"
        onClick={handleLogout}
        className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-destructive/30 bg-card py-3.5 text-[16px] font-semibold text-destructive transition-colors hover:bg-destructive/10"
      >
        <LogOut className="h-4 w-4" />
        লগ আউট
      </button>
    </PageShell>
  );
}

function SettingsSection() {
  const { theme, toggle: toggleTheme } = useTheme();
  const [notifEnabled, setNotifEnabled] = useState<boolean>(true);

  // Load persisted notification pref
  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = window.localStorage.getItem(NOTIF_KEY);
    if (stored === "false") setNotifEnabled(false);
    else setNotifEnabled(true);
  }, []);

  const handleToggleNotif = async () => {
    const next = !notifEnabled;
    setNotifEnabled(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(NOTIF_KEY, String(next));
    }
    if (next && typeof window !== "undefined" && "Notification" in window) {
      try {
        if (Notification.permission === "default") {
          const res = await Notification.requestPermission();
          if (res === "granted") toast.success("নোটিফিকেশন চালু হয়েছে");
          else if (res === "denied") {
            toast.error("ব্রাউজার নোটিফিকেশন ব্লক করেছে");
            setNotifEnabled(false);
            window.localStorage.setItem(NOTIF_KEY, "false");
          }
        } else if (Notification.permission === "granted") {
          toast.success("নোটিফিকেশন চালু হয়েছে");
        } else {
          toast.error("ব্রাউজার নোটিফিকেশন ব্লক করেছে");
          setNotifEnabled(false);
          window.localStorage.setItem(NOTIF_KEY, "false");
        }
      } catch {
        // silent
      }
    } else {
      toast.success("নোটিফিকেশন বন্ধ হয়েছে");
    }
  };

  const isDark = theme === "dark";

  return (
    <section
      className="mb-5 rounded-2xl border-2 bg-card p-4"
      style={{ borderColor: "color-mix(in oklab, var(--chart-4) 45%, transparent)" }}
    >
      <h3 className="mb-3 flex items-center gap-2 text-[20px] font-bold text-foreground leading-tight">
        <span
          className="flex h-7 w-7 items-center justify-center rounded-md"
          style={{
            background: "color-mix(in oklab, var(--chart-4) 18%, transparent)",
            color: "var(--chart-4)",
          }}
        >
          <Settings className="h-4 w-4" />
        </span>
        সেটিংস ও সহায়তা
      </h3>

      <div className="space-y-2.5">
        {/* Notifications toggle */}
        <ToggleRow
          icon={<Bell className="h-4 w-4" />}
          label="নোটিফিকেশন"
          iconBg="#8b5cf6"
          checked={notifEnabled}
          onChange={handleToggleNotif}
        />

        {/* Dark mode toggle */}
        <ToggleRow
          icon={isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          label="ডার্ক মোড"
          iconBg="#0ea5e9"
          checked={isDark}
          onChange={toggleTheme}
        />

        {/* Support → mail page */}
        <NavRow
          to="/support"
          icon={<HelpCircle className="h-4 w-4" />}
          label="সাহায্য ও সাপোর্ট"
          iconBg="#22c55e"
        />
      </div>
    </section>
  );
}

function Stat({
  label,
  value,
  sublabel,
}: {
  label: string;
  value: string;
  sublabel?: string;
}) {
  return (
    <div className="text-center">
      <p className="text-[18px] font-bold text-foreground leading-tight">{value}</p>
      <p className="mt-0.5 text-[12px] text-muted-foreground">{label}</p>
      {sublabel ? (
        <p className="mt-0.5 text-[10px] text-muted-foreground/70">{sublabel}</p>
      ) : null}
    </div>
  );
}

function NavRow({
  to,
  icon,
  label,
  iconBg,
}: {
  to: "/personal-info" | "/achievements" | "/support";
  icon: React.ReactNode;
  label: string;
  iconBg: string;
}) {
  return (
    <Link
      to={to}
      className="flex w-full items-center gap-3 rounded-xl border border-border bg-background/40 p-3.5 text-left transition-colors hover:bg-accent/40"
    >
      <span
        className="flex h-9 w-9 items-center justify-center rounded-lg text-white shadow-sm"
        style={{ background: iconBg }}
      >
        {icon}
      </span>
      <span className="flex-1 text-[18px] font-semibold text-foreground leading-tight">{label}</span>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  );
}

function ToggleRow({
  icon,
  label,
  iconBg,
  checked,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  iconBg: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      className="flex w-full items-center gap-3 rounded-xl border border-border bg-background/40 p-3.5 text-left transition-colors hover:bg-accent/40"
    >
      <span
        className="flex h-9 w-9 items-center justify-center rounded-lg text-white shadow-sm"
        style={{ background: iconBg }}
      >
        {icon}
      </span>
      <span className="flex-1 text-[18px] font-semibold text-foreground leading-tight">{label}</span>
      <span
        aria-hidden
        className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors"
        style={{
          background: checked
            ? "color-mix(in oklab, var(--brand) 80%, transparent)"
            : "color-mix(in oklab, var(--muted-foreground) 30%, transparent)",
        }}
      >
        <span
          className="inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform"
          style={{ transform: checked ? "translateX(22px)" : "translateX(2px)" }}
        />
      </span>
    </button>
  );
}
