import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { LogOut, Settings, Bell, HelpCircle, Trophy, ChevronRight, User } from "lucide-react";
import { useAuth } from "@/lib/auth";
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

function ProfilePage() {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const user =
    typeof window !== "undefined"
      ? JSON.parse(window.localStorage.getItem("anushilan-user") || "{}")
      : {};
  const name = user.name || "শিক্ষার্থী";
  const klass = user.klass || "—";
  const year = user.year || "—";

  const handleLogout = async () => {
    try {
      await signOut();
      toast.success("লগ আউট সফল");
      // Hard redirect: wipes in-memory React state so the back button
      // cannot restore the dashboard from the bfcache.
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
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand text-2xl font-bold text-brand-foreground">
            {name.charAt(0)}
          </div>
          <h2 className="mt-3 text-[20px] font-bold text-foreground leading-tight">{name}</h2>
          <p className="text-[13px] text-muted-foreground">
            শ্রেণী {klass} • এইচএসসি {year}
          </p>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-4">
          <Stat label="পয়েন্ট" value="১,২৪০" />
          <Stat label="র‍্যাঙ্ক" value="#১২৪" />
          <Stat label="স্ট্রিক" value="৭" />
        </div>
      </section>

      {/* Account */}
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
            <User className="h-4 w-4" />
          </span>
          অ্যাকাউন্ট
        </h3>
        <div className="space-y-2.5">
          <Row icon={<Trophy className="h-4 w-4" />} label="অর্জনসমূহ" />
          <Row icon={<Bell className="h-4 w-4" />} label="নোটিফিকেশন" />
        </div>
      </section>

      {/* Preferences */}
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
