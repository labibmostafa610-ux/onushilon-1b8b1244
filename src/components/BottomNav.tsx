import { Link } from "@tanstack/react-router";
import { Home, BookOpen, ClipboardList, GraduationCap, User } from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = {
  to: "/dashboard" | "/resources" | "/exam" | "/teachers-content" | "/profile";
  icon: typeof Home;
  label: string;
  ariaLabel?: string;
  // Solid color (active) and tinted bg (active pill)
  color: string;
  bg: string;
};

const items: NavItem[] = [
  {
    to: "/dashboard",
    icon: Home,
    label: "হোম",
    color: "#3b82f6", // blue-500
    bg: "rgba(59,130,246,0.15)",
  },
  {
    to: "/resources",
    icon: BookOpen,
    label: "রিসোর্স",
    color: "#22c55e", // green-500
    bg: "rgba(34,197,94,0.15)",
  },
  {
    to: "/exam",
    icon: ClipboardList,
    label: "পরীক্ষা",
    color: "#f97316", // orange-500
    bg: "rgba(249,115,22,0.15)",
  },
  {
    to: "/teachers-content",
    icon: GraduationCap,
    label: "শিক্ষক",
    ariaLabel: "শিক্ষকের বিষয়বস্তু",
    color: "#6366f1", // indigo-500
    bg: "rgba(99,102,241,0.15)",
  },
  {
    to: "/profile",
    icon: User,
    label: "প্রোফাইল",
    color: "#a855f7", // purple-500
    bg: "rgba(168,85,247,0.15)",
  },
];

export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card/95 backdrop-blur-xl">
      <div
        className="bottom-nav-grid mx-auto grid w-full max-w-md items-start gap-0 px-1 py-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        style={{ gridTemplateColumns: "repeat(5, minmax(0, 1fr))" }}
      >
        {items.map(({ to, icon: Icon, label, ariaLabel, color, bg }) => (
          <Link
            key={to}
            to={to}
            aria-label={ariaLabel ?? label}
            className="group flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-1.5 transition-colors"
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-2xl transition-all",
                  )}
                  style={{
                    background: isActive ? bg : "transparent",
                  }}
                >
                  <Icon
                    className={cn(
                      "transition-all",
                      isActive ? "h-7 w-7" : "h-6 w-6",
                    )}
                    style={{
                      color,
                      strokeWidth: isActive ? 2.5 : 2.25,
                    }}
                  />
                </span>
                <span
                  className={cn(
                    "max-w-[4.5rem] text-center text-[10px] font-semibold leading-[1.1] transition-colors",
                  )}
                  style={{
                    color: isActive ? color : "var(--muted-foreground)",
                  }}
                >
                  {label}
                </span>
              </>
            )}
          </Link>
        ))}
      </div>
    </nav>
  );
}
