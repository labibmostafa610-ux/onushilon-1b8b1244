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
