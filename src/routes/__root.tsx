import { Outlet, Link, createRootRouteWithContext, HeadContent, Scripts, useRouterState } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect } from "react";

import appCss from "../styles.css?url";
import { ThemeProvider } from "@/lib/theme";
import { AuthProvider } from "@/lib/auth";
import { Toaster } from "@/components/ui/sonner";
import { installServerFnAuthInterceptor } from "@/lib/serverFnAuth";
import { RouteLoadingOverlay } from "@/components/RouteLoadingOverlay";
import { OnushilonAiFab } from "@/components/OnushilonAiFab";

interface RouterContext {
  queryClient: QueryClient;
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "অনুশীলন — তোমার প্রস্তুতি সহায়ক" },
      { name: "description", content: "এইচএসসি, এসএসসি ও অ্যাডমিশনের জন্য প্রশ্ন, বই এবং এক্সাম সিস্টেম সমন্বিত প্লাটফর্ম।" },
      { name: "author", content: "Anushilan" },
      { property: "og:title", content: "অনুশীলন — তোমার প্রস্তুতি সহায়ক" },
      { property: "og:description", content: "এইচএসসি, এসএসসি ও অ্যাডমিশনের জন্য প্রশ্ন, বই এবং এক্সাম সিস্টেম সমন্বিত প্লাটফর্ম।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:site", content: "@Lovable" },
      { name: "twitter:title", content: "অনুশীলন — তোমার প্রস্তুতি সহায়ক" },
      { name: "twitter:description", content: "এইচএসসি, এসএসসি ও অ্যাডমিশনের জন্য প্রশ্ন, বই এবং এক্সাম সিস্টেম সমন্বিত প্লাটফর্ম।" },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/bcd72f4c-a063-4c14-a2a2-8b2782796935" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/bcd72f4c-a063-4c14-a2a2-8b2782796935" },
      { name: "google-site-verification", content: "mQgC3MqwXKFHdR5jHGQBB423XbDoA91HkW-aGEK3PDI" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Galada&family=Hind+Siliguri:wght@300;400;500;600;700&family=Mina:wght@400;700&display=swap" },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

const themeInitScript = `
try {
  var theme = localStorage.getItem("anushilan-theme");
  if (theme !== "light") document.documentElement.classList.add("dark");
  document.documentElement.style.colorScheme = theme === "light" ? "light" : "dark";
} catch (_) {
  document.documentElement.classList.add("dark");
  document.documentElement.style.colorScheme = "dark";
}
`;

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const showFab = pathname === "/dashboard";
  useEffect(() => {
    installServerFnAuthInterceptor();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <Outlet />
          <RouteLoadingOverlay />
          {showFab && <OnushilonAiFab />}
          <Toaster />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
