import { Link, useRouterState } from "@tanstack/react-router";
import { BookOpen, ClipboardList, GraduationCap, Home, User } from "lucide-react";

const bottomNavItems = [
  { to: "/dashboard", icon: Home, label: "হোম", ariaLabel: "হোম", tone: "#3b82f6" },
  { to: "/resources", icon: BookOpen, label: "রিসোর্স", ariaLabel: "রিসোর্স", tone: "#10b981" },
  { to: "/exam", icon: ClipboardList, label: "পরীক্ষা", ariaLabel: "পরীক্ষা", tone: "#f97316" },
  { to: "/teachers-content", icon: GraduationCap, label: "শিক্ষক", ariaLabel: "শিক্ষকের বিষয়বস্তু", tone: "#6366f1" },
  { to: "/profile", icon: User, label: "প্রোফাইল", ariaLabel: "প্রোফাইল", tone: "#a855f7" },
] as const;

export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav
      data-bottom-nav="onushilon"
      data-nav-count={bottomNavItems.length}
      aria-label="Primary navigation"
      className="app-bottom-nav fixed inset-x-0 bottom-0 z-50 border-t border-border/60 bg-card/95 shadow-[0_-12px_40px_-20px_rgba(0,0,0,0.55)] backdrop-blur-xl"
    >
      <div className="app-bottom-nav-grid mx-auto grid w-full max-w-md grid-cols-5 items-start px-1 py-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
        {bottomNavItems.map(({ to, icon: Icon, label, ariaLabel, tone }) => {
          const isActive = pathname === to || pathname.startsWith(to + "/");
          return (
            <Link
              key={to}
              to={to}
              data-nav-item={to}
              aria-label={ariaLabel ?? label}
              aria-current={isActive ? "page" : undefined}
              className="flex min-w-0 flex-col items-center justify-start gap-1.5 rounded-2xl px-1 py-1.5 text-center transition-all active:scale-95"
              style={{
                background: isActive ? `color-mix(in oklab, ${tone} 18%, transparent)` : "transparent",
              }}
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl transition-all"
                style={{
                  background: isActive ? `color-mix(in oklab, ${tone} 25%, transparent)` : "transparent",
                  boxShadow: isActive ? `0 0 18px -4px ${tone}` : "none",
                }}
              >
                <Icon
                  className={isActive ? "h-[22px] w-[22px]" : "h-[21px] w-[21px]"}
                  style={{
                    color: isActive ? tone : `color-mix(in oklab, ${tone} 55%, var(--muted-foreground))`,
                    strokeWidth: isActive ? 2.7 : 2.3,
                  }}
                />
              </span>
              <span
                className="block w-full max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[10px] font-bold leading-tight transition-colors min-[380px]:text-[11px] sm:text-xs"
                style={{
                  color: isActive ? tone : `color-mix(in oklab, ${tone} 45%, var(--muted-foreground))`,
                }}
              >
                {label}
              </span>
              {isActive && (
                <span
                  className="mt-0.5 block h-1 w-1 rounded-full"
                  style={{ background: tone }}
                />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

