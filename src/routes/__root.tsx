import { Outlet, Link, createRootRouteWithContext, HeadContent, Scripts } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect } from "react";

import appCss from "../styles.css?url";
import { ThemeProvider } from "@/lib/theme";
import { AuthProvider } from "@/lib/auth";
import { Toaster } from "@/components/ui/sonner";
import { installServerFnAuthInterceptor } from "@/lib/serverFnAuth";
import { RouteLoadingOverlay } from "@/components/RouteLoadingOverlay";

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

const dashboardUiLockScript = `
(function () {
  var css = '.dashboard-contrast-card,main a[href$="/admin"],main a[href$="/routine"],main a[href$="/syllabus"],main a[href$="/history"],main section{background:#fff!important;background-image:none!important;color:#0f172a!important}.dashboard-contrast-card h1,.dashboard-contrast-card h2,.dashboard-contrast-card h3,.dashboard-contrast-card p,.dashboard-contrast-card span,main a[href$="/admin"] h1,main a[href$="/admin"] h2,main a[href$="/admin"] h3,main a[href$="/admin"] p,main a[href$="/admin"] span,main a[href$="/routine"] h1,main a[href$="/routine"] h2,main a[href$="/routine"] h3,main a[href$="/routine"] p,main a[href$="/routine"] span,main a[href$="/syllabus"] h1,main a[href$="/syllabus"] h2,main a[href$="/syllabus"] h3,main a[href$="/syllabus"] p,main a[href$="/syllabus"] span,main a[href$="/history"] h1,main a[href$="/history"] h2,main a[href$="/history"] h3,main a[href$="/history"] p,main a[href$="/history"] span,main section h1,main section h2,main section h3,main section p,main section span{color:#0f172a!important;opacity:1!important}.dark .dashboard-contrast-card,.dark main a[href$="/admin"],.dark main a[href$="/routine"],.dark main a[href$="/syllabus"],.dark main a[href$="/history"],.dark main section{background:#131926!important;background-image:none!important;color:#fff!important}.dark .dashboard-contrast-card h1,.dark .dashboard-contrast-card h2,.dark .dashboard-contrast-card h3,.dark .dashboard-contrast-card p,.dark .dashboard-contrast-card span,.dark main a[href$="/admin"] h1,.dark main a[href$="/admin"] h2,.dark main a[href$="/admin"] h3,.dark main a[href$="/admin"] p,.dark main a[href$="/admin"] span,.dark main a[href$="/routine"] h1,.dark main a[href$="/routine"] h2,.dark main a[href$="/routine"] h3,.dark main a[href$="/routine"] p,.dark main a[href$="/routine"] span,.dark main a[href$="/syllabus"] h1,.dark main a[href$="/syllabus"] h2,.dark main a[href$="/syllabus"] h3,.dark main a[href$="/syllabus"] p,.dark main a[href$="/syllabus"] span,.dark main a[href$="/history"] h1,.dark main a[href$="/history"] h2,.dark main a[href$="/history"] h3,.dark main a[href$="/history"] p,.dark main a[href$="/history"] span,.dark main section h1,.dark main section h2,.dark main section h3,.dark main section p,.dark main section span{color:#fff!important;opacity:1!important}nav[data-bottom-nav="onushilon"]>div,.app-bottom-nav-grid{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important}nav[data-bottom-nav="onushilon"] a,.app-bottom-nav-grid>a{display:flex!important;visibility:visible!important;opacity:1!important;min-width:0!important}';
  function ensureStyle() {
    if (document.getElementById('onushilon-dashboard-ui-lock')) return;
    var style = document.createElement('style');
    style.id = 'onushilon-dashboard-ui-lock';
    style.textContent = css;
    document.head.appendChild(style);
  }
  function ensureTeacherTab() {
    var nav = document.querySelector('nav[data-bottom-nav="onushilon"], nav.fixed.bottom-0, nav[class*="bottom-0"]');
    if (!nav) return;
    var grid = nav.querySelector('.app-bottom-nav-grid') || nav.firstElementChild || nav;
    if (grid.querySelector('a[href$="/teachers-content"], a[data-nav-item="/teachers-content"]')) return;
    var link = document.createElement('a');
    link.href = '/teachers-content';
    link.setAttribute('data-nav-item', '/teachers-content');
    link.setAttribute('aria-label', 'শিক্ষকের বিষয়বস্তু');
    link.style.cssText = 'display:flex;min-width:0;flex-direction:column;align-items:center;gap:4px;padding:6px 0;text-align:center;text-decoration:none;color:#6366f1;font:600 8.5px Hind Siliguri,system-ui,sans-serif';
    link.innerHTML = '<span style="display:flex;height:36px;width:36px;align-items:center;justify-content:center;border-radius:16px;background:rgba(99,102,241,.15);font-size:20px;line-height:1">🎓</span><span style="display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#6366f1">শিক্ষক</span>';
    var profile = grid.querySelector('a[href$="/profile"], a[data-nav-item="/profile"]');
    grid.insertBefore(link, profile || null);
    grid.style.setProperty('grid-template-columns', 'repeat(5, minmax(0, 1fr))', 'important');
  }
  function run() { ensureStyle(); ensureTeacherTab(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true });
})();
`;

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: dashboardUiLockScript }} />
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
  useEffect(() => {
    installServerFnAuthInterceptor();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <Outlet />
          <RouteLoadingOverlay />
          <Toaster />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
