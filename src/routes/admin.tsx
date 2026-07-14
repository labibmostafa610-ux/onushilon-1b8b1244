import { createFileRoute, Outlet, Link } from "@tanstack/react-router";
import { RequireAdmin } from "@/components/RequireAdmin";
import { Shield } from "lucide-react";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin — Anushilan" }] }),
  component: AdminLayout,
});

function AdminLayout() {
  return (
    <RequireAdmin>
      <div className="min-h-screen bg-background">
        <header className="border-b border-border bg-card">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <Link to="/admin" className="flex items-center gap-2 text-foreground">
              <Shield className="h-5 w-5 text-brand" />
              <span className="text-[15px] font-bold">Admin Console</span>
            </Link>
            <nav className="flex items-center gap-1 text-[13px] font-medium">
              <Link
                to="/admin"
                activeOptions={{ exact: true }}
                className="rounded-full px-3 py-1.5 text-muted-foreground hover:bg-accent/40 hover:text-foreground"
                activeProps={{ className: "bg-accent text-foreground" }}
              >
                Dashboard
              </Link>
              <Link
                to="/admin/mcq/upload"
                className="rounded-full px-3 py-1.5 text-muted-foreground hover:bg-accent/40 hover:text-foreground"
                activeProps={{ className: "bg-accent text-foreground" }}
              >
                Upload PDF
              </Link>
              <Link
                to="/admin/mcq/json"
                className="rounded-full px-3 py-1.5 text-muted-foreground hover:bg-accent/40 hover:text-foreground"
                activeProps={{ className: "bg-accent text-foreground" }}
              >
                JSON
              </Link>
              <Link
                to="/admin/mcq/review"
                className="rounded-full px-3 py-1.5 text-muted-foreground hover:bg-accent/40 hover:text-foreground"
                activeProps={{ className: "bg-accent text-foreground" }}
              >
                Review
              </Link>
              <Link
                to="/admin/notes"
                className="rounded-full px-3 py-1.5 text-muted-foreground hover:bg-accent/40 hover:text-foreground"
                activeProps={{ className: "bg-accent text-foreground" }}
              >
                Notes
              </Link>
              <Link
                to="/admin/ai-cache"
                className="rounded-full px-3 py-1.5 text-muted-foreground hover:bg-accent/40 hover:text-foreground"
                activeProps={{ className: "bg-accent text-foreground" }}
              >
                AI Cache
              </Link>
              <Link
                to="/dashboard"
                className="ml-2 rounded-full border border-border px-3 py-1.5 text-muted-foreground hover:bg-accent/40 hover:text-foreground"
              >
                ← App
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-6">
          <Outlet />
        </main>
      </div>
    </RequireAdmin>
  );
}
