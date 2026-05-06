import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { BottomNav } from "./BottomNav";

interface PageShellProps {
  children: ReactNode;
  title?: string;
  greeting?: string;
  /** When true the main area spans the full viewport width (background edge-to-edge) while inner content cards stay centred at max-w-md. */
  fullWidth?: boolean;
}

export function PageShell({ children, title, greeting, fullWidth }: PageShellProps) {
  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-5 py-3">
          <Logo size="sm" />
          {greeting && (
            <span className="flex-1 text-right text-[11px] text-muted-foreground leading-tight">
              {greeting}
            </span>
          )}
          <ThemeToggle />
        </div>
      </header>
      <main className={fullWidth ? "w-full px-5 sm:px-8 py-6" : "mx-auto max-w-md px-5 py-6"}>
        {title && (
          <h1 className={`mb-5 text-3xl font-bold text-foreground leading-tight ${fullWidth ? "mx-auto max-w-md" : ""}`}>{title}</h1>
        )}
        {fullWidth ? <div className="mx-auto max-w-md">{children}</div> : children}
      </main>
      <BottomNav />
    </div>
  );
}
