import { createFileRoute, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { PageShell } from "@/components/PageShell";
import { PageTransition } from "@/components/PageTransition";
import { FileText, ClipboardList, GraduationCap, Cog, Stethoscope, ChevronRight, Radio, LogIn } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/exam")({
  head: () => ({
    meta: [
      { title: "পরীক্ষা কেন্দ্র — অনুশীলন" },
      { name: "description", content: "বোর্ড স্ট্যান্ডার্ড ও অ্যাডমিশন প্রস্তুতির পরীক্ষা।" },
    ],
  }),
  component: ExamLayout,
});

function ExamLayout() {
  const location = useLocation();
  return location.pathname === "/exam" ? <ExamPage /> : <Outlet />;
}

function ExamPage() {
  const navigate = useNavigate();
  const openMockTest = () => navigate({ to: "/exam/select" });
  const openPractice = () => navigate({ to: "/exam/practice/subject" });

  return (
    <PageShell title="পরীক্ষা কেন্দ্র">
      <PageTransition>
      {/* Join Live Exam Room — premium card */}
      <JoinLiveRoomCard />

      {/* Board Standard */}
      <section
        className="mb-5 rounded-2xl border-2 bg-card p-4"
        style={{ borderColor: "color-mix(in oklab, var(--chart-2) 50%, transparent)" }}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[20px] font-bold text-foreground leading-tight">বোর্ড স্ট্যান্ডার্ড</h2>
          <span className="text-[18px] text-muted-foreground">এইচএসসি / এসএসসি</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <BigCard
            icon={<FileText className="h-7 w-7" />}
            title="মক টেস্ট"
            subtitle="সময়সীমাসহ পূর্ণ পরীক্ষা"
            tone="brand"
            onClick={openMockTest}
          />
          <BigCard
            icon={<ClipboardList className="h-7 w-7" />}
            title="প্র্যাকটিস"
            subtitle="অধ্যায়ভিত্তিক প্রশ্ন"
            tone="maroon"
            onClick={openPractice}
          />
        </div>
      </section>

      {/* Admission */}
      <section
        className="rounded-2xl border-2 bg-card p-4"
        style={{ borderColor: "color-mix(in oklab, var(--chart-1) 50%, transparent)" }}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[20px] font-bold text-foreground leading-tight">অ্যাডমিশন</h2>
          <span className="text-[18px] text-muted-foreground">প্রস্তুতি প্রোগ্রাম</span>
        </div>
        <div className="space-y-2.5">
          <AdmissionRow icon={<GraduationCap className="h-6 w-6" />} title="ভার্সিটি" desc="ঢাবি, রাবি, জাবি ও সমমান" />
          <AdmissionRow icon={<Cog className="h-6 w-6" />} title="ইঞ্জিনিয়ারিং" desc="বুয়েট, কুয়েট, রুয়েট, চুয়েট" />
          <AdmissionRow icon={<Stethoscope className="h-6 w-6" />} title="মেডিকেল" desc="MBBS, BDS ভর্তি প্রস্তুতি" />
        </div>
      </section>
      </PageTransition>
    </PageShell>
  );
}

function JoinLiveRoomCard() {
  const [code, setCode] = useState("");
  const navigate = useNavigate();

  const handleJoin = () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      toast.error("রুম কোড দিন");
      return;
    }
    if (!/^ONUSHILON-[A-Z0-9]{4}$/.test(trimmed)) {
      toast.error("সঠিক রুম কোড দিন (যেমন: ONUSHILON-CA95)");
      return;
    }
    toast.success(`রুম ${trimmed}-এ যোগ দেওয়া হচ্ছে…`);
    // Simulated join — route to mock test selection for now
    setTimeout(() => navigate({ to: "/exam/select" }), 600);
  };

  return (
    <section
      className="mb-5 overflow-hidden rounded-2xl border-2 p-4 shadow-lg"
      style={{
        borderColor: "color-mix(in oklab, var(--brand) 55%, transparent)",
        background:
          "linear-gradient(135deg, color-mix(in oklab, var(--brand) 14%, var(--card)), color-mix(in oklab, var(--maroon) 10%, var(--card)))",
      }}
    >
      <div className="mb-3 flex items-center gap-2">
        <span
          className="flex h-9 w-9 items-center justify-center rounded-xl"
          style={{ background: "var(--brand)", color: "var(--brand-foreground)" }}
        >
          <Radio className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[18px] font-bold text-foreground leading-tight">
            লাইভ এক্সাম রুমে যোগ দিন
          </h2>
          <p className="text-[12px] text-muted-foreground leading-snug">
            শিক্ষকের দেওয়া রুম কোড দিয়ে সরাসরি পরীক্ষায় অংশ নাও
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleJoin();
          }}
          placeholder="রুম কোড দিন (যেমন: ONUSHILON-CA95)"
          className="h-11 flex-1 bg-background/70 text-[14px] uppercase tracking-wide"
        />
        <Button
          onClick={handleJoin}
          className="h-11 gap-1.5 px-5 font-semibold shadow-md transition-all hover:-translate-y-[1px]"
          style={{ background: "var(--brand)", color: "var(--brand-foreground)" }}
        >
          <LogIn className="h-4 w-4" />
          পরীক্ষায় অংশ নিন
        </Button>
      </div>
    </section>
  );
}

function BigCard({
  icon,
  title,
  subtitle,
  tone,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  tone: "brand" | "maroon";
  onClick?: () => void;
}) {
  const isBrand = tone === "brand";
  const bg = isBrand ? "var(--brand)" : "var(--maroon)";
  const fg = isBrand ? "var(--brand-foreground)" : "var(--maroon-foreground)";
  return (
    <button
      onClick={onClick}
      className="group flex aspect-square flex-col justify-between rounded-2xl border p-4 text-left transition-all active:scale-[0.98]"
      style={{
        background: bg,
        color: fg,
        borderColor: `color-mix(in oklab, ${bg} 40%, transparent)`,
        boxShadow: `0 8px 32px -8px color-mix(in oklab, ${bg} 45%, transparent)`,
      }}
    >
      <span
        className="flex h-12 w-12 items-center justify-center rounded-xl"
        style={{ background: `color-mix(in oklab, ${fg} 18%, transparent)` }}
      >
        {icon}
      </span>
      <div>
        <p className="text-[20px] font-bold leading-tight">{title}</p>
        <p
          className="mt-1 text-[18px] leading-snug"
          style={{ color: `color-mix(in oklab, ${fg} 85%, transparent)` }}
        >
          {subtitle}
        </p>
      </div>
    </button>
  );
}

function AdmissionRow({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <button className="flex w-full items-center gap-3 rounded-xl border border-border bg-background/40 p-4 text-left transition-colors hover:bg-accent/40">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
        {icon}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[20px] font-semibold text-foreground leading-tight">{title}</p>
        <p className="mt-0.5 text-[18px] text-muted-foreground leading-snug">{desc}</p>
      </div>
      <ChevronRight className="h-5 w-5 text-muted-foreground" />
    </button>
  );
}
