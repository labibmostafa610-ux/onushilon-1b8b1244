import { Link, useRouterState } from "@tanstack/react-router";
import { CircleUser, FileText, House, Library } from "lucide-react";

const bottomNavItems = [
  { to: "/dashboard", icon: House, label: "হোম", ariaLabel: "হোম" },
  { to: "/resources", icon: Library, label: "রিসোর্স", ariaLabel: "রিসোর্স" },
  { to: "/exam", icon: FileText, label: "পরীক্ষা", ariaLabel: "পরীক্ষা কেন্দ্র" },
  { to: "/profile", icon: CircleUser, label: "প্রোফাইল", ariaLabel: "প্রোফাইল" },
] as const;

export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav
      data-bottom-nav="onushilon"
      data-nav-count={bottomNavItems.length}
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border/60 bg-card/95 shadow-[0_-12px_40px_-20px_rgba(0,0,0,0.55)] backdrop-blur-xl"
    >
      <div className="app-bottom-nav-grid mx-auto grid w-full grid-cols-4 items-center gap-0 px-0 py-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {bottomNavItems.map(({ to, icon: Icon, label, ariaLabel }) => {
          const isActive = pathname === to || pathname.startsWith(to + "/");
          return (
            <Link
              key={to}
              to={to}
              data-nav-item={to}
              aria-label={ariaLabel ?? label}
              aria-current={isActive ? "page" : undefined}
              className={`flex h-[3.75rem] w-full min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-center transition-all active:scale-95 ${
                isActive
                  ? "bg-primary/20 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" strokeWidth={isActive ? 2.4 : 2} />
              <span className="block w-full max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[12px] font-semibold leading-tight min-[380px]:text-[13px]">
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
