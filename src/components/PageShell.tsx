import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { BottomNav } from "./BottomNav";
import { SideMenu } from "./SideMenu";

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
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-5 py-3">
          <div className="flex items-center gap-2">
            <SideMenu />
            <Logo size="sm" />
          </div>
          {greeting && (
            <span className="flex-1 text-right text-[11px] text-muted-foreground leading-tight">
              {greeting}
            </span>
          )}
          <ThemeToggle />
        </div>
      </header>
      <main className="py-6">
        <div className="mx-auto max-w-md px-5">
          {title && (
            <h1 className="mb-5 text-3xl font-extrabold text-foreground leading-tight tracking-normal">{title}</h1>
          )}
          {banner && <div className="mb-5">{banner}</div>}
          {children}
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
