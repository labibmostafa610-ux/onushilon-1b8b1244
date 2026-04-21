import { Link } from "@tanstack/react-router";
import { Home, BookOpen, ClipboardList, User } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { to: "/dashboard" as const, icon: Home, label: "হোম" },
  { to: "/resources" as const, icon: BookOpen, label: "রিসোর্স" },
  { to: "/exam" as const, icon: ClipboardList, label: "পরীক্ষা" },
  { to: "/profile" as const, icon: User, label: "প্রোফাইল" },
];

export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-md items-center justify-around px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {items.map(({ to, icon: Icon, label }) => (
          <Link
            key={to}
            to={to}
            className="group flex min-w-16 flex-col items-center gap-1 rounded-xl px-3 py-2 text-muted-foreground transition-colors hover:text-foreground"
            activeProps={{ className: "!text-brand" }}
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full transition-all",
                    isActive && "bg-accent",
                  )}
                >
                  <Icon className={cn("h-[18px] w-[18px]", isActive && "stroke-[2.25]")} />
                </span>
                <span className={cn("text-[11px] font-medium", isActive && "text-brand")}>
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
