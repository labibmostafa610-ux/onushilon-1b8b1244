import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { BottomNav } from "./BottomNav";

interface PageShellProps {
  children: ReactNode;
  title?: string;
  greeting?: string;
  /** Full-width element rendered above the content area (e.g. banner). */
  banner?: ReactNode;
}

export function PageShell({ children, title, greeting, banner }: PageShellProps) {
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
      <main className="py-6">
        {title && (
          <h1 className="mx-auto max-w-md px-5 mb-5 text-3xl font-bold text-foreground leading-tight">{title}</h1>
        )}
        {banner && <div className="w-full mb-5">{banner}</div>}
        <div className="mx-auto max-w-screen-xl px-5">
          {children}
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
