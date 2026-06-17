import { Link, useRouterState } from "@tanstack/react-router";
import { BookOpen, ClipboardList, GraduationCap, Home, User } from "lucide-react";

const bottomNavItems = [
  { to: "/dashboard", icon: Home, label: "হোম", ariaLabel: "হোম", tone: "#2563eb" },
  { to: "/resources", icon: BookOpen, label: "রিসোর্স", ariaLabel: "রিসোর্স", tone: "#059669" },
  { to: "/exam", icon: ClipboardList, label: "পরীক্ষা", ariaLabel: "পরীক্ষা", tone: "#ea580c" },
  { to: "/teachers-content", icon: GraduationCap, label: "শিক্ষক", ariaLabel: "শিক্ষকের বিষয়বস্তু", tone: "#4f46e5" },
  { to: "/profile", icon: User, label: "প্রোফাইল", ariaLabel: "প্রোফাইল", tone: "#9333ea" },
] as const;

export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav
      data-bottom-nav="onushilon"
      data-nav-count={bottomNavItems.length}
      aria-label="Primary navigation"
      className="app-bottom-nav fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card/98 shadow-[0_-14px_35px_-28px_rgba(0,0,0,0.65)] backdrop-blur-xl"
    >
      <div className="app-bottom-nav-grid mx-auto grid w-full max-w-md grid-cols-5 items-start px-1 py-1.5 pb-[max(0.55rem,env(safe-area-inset-bottom))]">
        {bottomNavItems.map(({ to, icon: Icon, label, ariaLabel, tone }) => {
          const isActive = pathname === to || pathname.startsWith(to + "/");
          return (
            <Link
              key={to}
              to={to}
              data-nav-item={to}
              aria-label={ariaLabel ?? label}
              aria-current={isActive ? "page" : undefined}
              className="flex min-w-0 flex-col items-center justify-start gap-1 rounded-xl px-0.5 py-1 text-center transition-colors"
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl transition-all"
                style={{ background: isActive ? `color-mix(in oklab, ${tone} 16%, transparent)` : "transparent" }}
              >
                <Icon
                  className={isActive ? "h-[18px] w-[18px]" : "h-[17px] w-[17px]"}
                  style={{ color: isActive ? tone : "var(--muted-foreground)", strokeWidth: isActive ? 2.6 : 2.25 }}
                />
              </span>
              <span
                className="block w-full max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[8px] font-bold leading-[1.05] transition-colors min-[380px]:text-[9px] sm:text-[10px]"
                style={{ color: isActive ? tone : "var(--muted-foreground)" }}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
