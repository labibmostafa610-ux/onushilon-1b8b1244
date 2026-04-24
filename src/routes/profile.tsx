import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import {
  LogOut,
  Settings,
  Bell,
  HelpCircle,
  Trophy,
  ChevronRight,
  User,
  Camera,
  Award,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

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

type Achievement = {
  id: string;
  examName: string;
  position: number;
  date: string;
};

function ProfilePage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState<string>("শিক্ষার্থী");
  const [klass, setKlass] = useState<string>("—");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [loadingAchievements, setLoadingAchievements] = useState(true);

  // Load profile from Supabase
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name, name, klass, avatar_url")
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
        setKlass(data.klass || "—");
        setAvatarUrl(data.avatar_url || null);
      } else {
        setFullName(user.email?.split("@")[0] || "শিক্ষার্থী");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.email]);

  // Load achievements: 1st-place finishes from exam_results across all users
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      setLoadingAchievements(true);
      try {
        // Get this user's exam results
        const { data: myResults } = await supabase
          .from("exam_results")
          .select("id, exam_key, exam_metadata, score, time_taken_sec, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (!myResults || cancelled) {
          setAchievements([]);
          return;
        }

        const wins: Achievement[] = [];
        for (const r of myResults) {
          const { data: rankData } = await supabase.rpc("get_exam_rank", {
            _exam_key: r.exam_key,
            _score: r.score,
            _time_taken_sec: r.time_taken_sec,
          });
          const rank = rankData?.[0]?.rank ?? null;
          if (rank === 1) {
            const meta = (r.exam_metadata ?? {}) as Record<string, unknown>;
            const examName =
              (typeof meta.title === "string" && meta.title) ||
              (typeof meta.name === "string" && meta.name) ||
              r.exam_key;
            wins.push({
              id: r.id,
              examName: String(examName),
              position: 1,
              date: r.created_at,
            });
          }
        }
        if (!cancelled) setAchievements(wins);
      } finally {
        if (!cancelled) setLoadingAchievements(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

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

  return (
    <PageShell title="প্রোফাইল">
      {/* Profile card */}
      <section
        className="mb-5 rounded-2xl border-2 bg-card p-5"
        style={{ borderColor: "color-mix(in oklab, var(--brand) 45%, transparent)" }}
      >
        <div className="flex flex-col items-center text-center">
          {/* Avatar with upload overlay */}
          <div className="relative">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-brand text-3xl font-bold text-brand-foreground ring-2 ring-[color:color-mix(in_oklab,var(--brand)_45%,transparent)]">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={fullName}
                  className="h-full w-full object-cover"
                />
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
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUpload}
            />
          </div>

          <h2 className="mt-4 text-[22px] font-bold text-foreground leading-tight">
            {fullName}
          </h2>
          <p className="mt-1 text-[13px] text-muted-foreground">
            শ্রেণী {klass}
          </p>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-4">
          <Stat label="পয়েন্ট" value="১,২৪০" />
          <Stat label="র‍্যাঙ্ক" value="#১২৪" />
          <Stat label="স্ট্রিক" value="৭" />
        </div>
      </section>

      {/* Achievements */}
      <section
        className="mb-5 rounded-2xl border-2 bg-card p-4"
        style={{ borderColor: "color-mix(in oklab, var(--chart-2) 45%, transparent)" }}
      >
        <h3 className="mb-3 flex items-center gap-2 text-[20px] font-bold text-foreground leading-tight">
          <span
            className="flex h-7 w-7 items-center justify-center rounded-md"
            style={{
              background: "color-mix(in oklab, var(--chart-2) 18%, transparent)",
              color: "var(--chart-2)",
            }}
          >
            <Award className="h-4 w-4" />
          </span>
          অর্জনসমূহ
        </h3>

        {loadingAchievements ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
        ) : achievements.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background/40 p-5 text-center">
            <Trophy className="mx-auto h-8 w-8 text-muted-foreground/50" />
            <p className="mt-2 text-[14px] text-muted-foreground">
              এখনো কোনো অর্জন নেই — পরীক্ষায় ১ম হও আর এখানে দেখো!
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {achievements.map((a) => (
              <AchievementCard key={a.id} achievement={a} />
            ))}
          </ul>
        )}
      </section>

      {/* Account */}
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
          <Row icon={<Bell className="h-4 w-4" />} label="নোটিফিকেশন" />
        </div>
      </section>

      {/* Preferences */}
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
          <Row icon={<Settings className="h-4 w-4" />} label="সেটিংস" />
          <Row icon={<HelpCircle className="h-4 w-4" />} label="সাহায্য ও সাপোর্ট" />
        </div>
      </section>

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

function AchievementCard({ achievement }: { achievement: Achievement }) {
  return (
    <li
      className="flex items-center gap-3 rounded-xl border border-amber-300/40 bg-gradient-to-r from-amber-50 to-yellow-50 p-3.5 shadow-sm transition-shadow hover:shadow-md dark:from-amber-950/30 dark:to-yellow-950/20 dark:border-amber-500/30"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-yellow-500 text-2xl shadow-inner">
        🏆
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold leading-tight text-foreground">
          1st position at {achievement.examName}
        </p>
        <p className="mt-0.5 text-[12px] text-muted-foreground">
          {new Date(achievement.date).toLocaleDateString("bn-BD", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      </div>
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center">
      <p className="text-[18px] font-bold text-foreground leading-tight">{value}</p>
      <p className="mt-0.5 text-[12px] text-muted-foreground">{label}</p>
    </div>
  );
}

function Row({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <button className="flex w-full items-center gap-3 rounded-xl border border-border bg-background/40 p-3.5 text-left hover:bg-accent/40">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
        {icon}
      </span>
      <span className="flex-1 text-[18px] font-semibold text-foreground leading-tight">{label}</span>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </button>
  );
}
