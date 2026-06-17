import { Link, useRouterState } from "@tanstack/react-router";
import { Home, BookOpen, ClipboardList, GraduationCap, User } from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = {
  to: "/dashboard" | "/resources" | "/exam" | "/teachers-content" | "/profile";
  icon: typeof Home;
  label: string;
  ariaLabel?: string;
  color: string;
  bg: string;
};

type FiveNavItems = readonly [NavItem, NavItem, NavItem, NavItem, NavItem];

const NAV_ITEM_COUNT = 5;

const items: FiveNavItems = [
  { to: "/dashboard", icon: Home, label: "হোম", color: "#3b82f6", bg: "rgba(59,130,246,0.15)" },
  { to: "/resources", icon: BookOpen, label: "রিসোর্স", color: "#22c55e", bg: "rgba(34,197,94,0.15)" },
  { to: "/exam", icon: ClipboardList, label: "পরীক্ষা", color: "#f97316", bg: "rgba(249,115,22,0.15)" },
  {
    to: "/teachers-content",
    icon: GraduationCap,
    label: "শিক্ষক",
    ariaLabel: "শিক্ষকের বিষয়বস্তু",
    color: "#6366f1",
    bg: "rgba(99,102,241,0.15)",
  },
  { to: "/profile", icon: User, label: "প্রোফাইল", color: "#a855f7", bg: "rgba(168,85,247,0.15)" },
];

export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav
      data-bottom-nav="onushilon"
      data-nav-count={NAV_ITEM_COUNT}
      aria-label="Primary navigation"
      className="app-bottom-nav fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card/95 backdrop-blur-xl"
    >
      <div
        className="app-bottom-nav-grid mx-auto grid w-full max-w-md items-start px-1 py-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        style={{ gridTemplateColumns: `repeat(${NAV_ITEM_COUNT}, minmax(0, 1fr))` }}
      >
        {items.map(({ to, icon: Icon, label, ariaLabel, color, bg }) => {
          const isActive = pathname === to || pathname.startsWith(to + "/");
          return (
            <Link
              key={to}
              to={to}
              data-nav-item={to}
              aria-label={ariaLabel ?? label}
              aria-current={isActive ? "page" : undefined}
              className="group flex min-w-0 flex-col items-center gap-1 rounded-xl px-0 py-1.5 text-center transition-colors"
            >
              <span
                className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl transition-all")}
                style={{ background: isActive ? bg : "transparent" }}
              >
                <Icon
                  className={cn("transition-all", isActive ? "h-5 w-5" : "h-[18px] w-[18px]")}
                  style={{ color, strokeWidth: isActive ? 2.5 : 2.25 }}
                />
              </span>
              <span
                className="block w-full max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[8px] font-semibold leading-[1.1] transition-colors min-[380px]:text-[8.5px] sm:text-[10px]"
                style={{ color: isActive ? color : "var(--muted-foreground)" }}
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
