import { Link, useRouterState } from "@tanstack/react-router";
import { BookOpen, ClipboardList, Home, User } from "lucide-react";

const bottomNavItems = [
  { to: "/dashboard", icon: Home, label: "হোম", ariaLabel: "হোম" },
  { to: "/resources", icon: BookOpen, label: "রিসোর্স", ariaLabel: "রিসোর্স" },
  { to: "/exam", icon: ClipboardList, label: "পরীক্ষা", ariaLabel: "পরীক্ষা কেন্দ্র" },
  { to: "/profile", icon: User, label: "প্রোফাইল", ariaLabel: "প্রোফাইল" },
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
      <div className="app-bottom-nav-grid mx-auto grid w-full grid-cols-4 items-center gap-3 px-3 py-2.5 pb-[max(0.7rem,env(safe-area-inset-bottom))] sm:gap-6 sm:px-8">
        {bottomNavItems.map(({ to, icon: Icon, label, ariaLabel }) => {
          const isActive = pathname === to || pathname.startsWith(to + "/");
          return (
            <Link
              key={to}
              to={to}
              data-nav-item={to}
              aria-label={ariaLabel ?? label}
              aria-current={isActive ? "page" : undefined}
              className={`flex h-[4.75rem] w-full min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl px-1 text-center transition-all active:scale-95 ${
                isActive
                  ? "bg-primary/20 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" strokeWidth={isActive ? 2.6 : 2.2} />
              <span className="block w-full max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[12px] font-bold leading-tight min-[380px]:text-[13px]">
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
