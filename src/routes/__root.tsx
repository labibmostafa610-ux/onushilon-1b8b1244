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

const bottomNavGuardScript = `
(function () {
  var tabs = [
    ["/dashboard", "হোম", "⌂", "#3b82f6"],
    ["/resources", "রিসোর্স", "▤", "#22c55e"],
    ["/exam", "পরীক্ষা", "▣", "#f97316"],
    ["/teachers-content", "শিক্ষক", "◉", "#6366f1"],
    ["/profile", "প্রোফাইল", "♙", "#a855f7"]
  ];
  var fixing = false;
  function fixNav() {
    try {
      if (fixing) return;
      var nav = document.querySelector('nav[data-bottom-nav="onushilon"], nav.fixed.bottom-0, nav[class*="bottom-0"]');
      if (!nav) return;
      var links = nav.querySelectorAll('a[href]');
      var hasTeacher = nav.querySelector('a[href$="/teachers-content"]');
      if (links.length >= 5 && hasTeacher) return;
      fixing = true;
      nav.setAttribute("data-bottom-nav", "onushilon");
      nav.innerHTML = tabs.map(function (tab) {
        var active = location.pathname === tab[0] || location.pathname.indexOf(tab[0] + "/") === 0;
        return '<a href="' + tab[0] + '" aria-label="' + tab[1] + '" style="min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 0;color:' + (active ? tab[3] : 'var(--muted-foreground)') + ';font-size:9px;font-weight:700;line-height:1.1;text-decoration:none"><span style="height:36px;width:36px;display:flex;align-items:center;justify-content:center;border-radius:16px;background:' + (active ? 'color-mix(in oklab, ' + tab[3] + ' 18%, transparent)' : 'transparent') + ';font-size:22px;color:' + tab[3] + '">' + tab[2] + '</span><span>' + tab[1] + '</span></a>';
      }).join("");
      nav.style.display = "grid";
      nav.style.gridTemplateColumns = "repeat(5,minmax(0,1fr))";
      nav.style.alignItems = "start";
      nav.style.padding = "6px max(0px,calc((100vw - 448px)/2)) max(8px,env(safe-area-inset-bottom))";
      nav.style.background = "color-mix(in oklab, var(--card) 96%, transparent)";
      nav.style.backdropFilter = "blur(18px)";
      nav.style.webkitBackdropFilter = "blur(18px)";
      nav.style.borderTop = "1px solid var(--border)";
      fixing = false;
    } catch (_) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fixNav); else fixNav();
  setTimeout(fixNav, 400);
  setTimeout(fixNav, 1400);
  setTimeout(function () {
    try { new MutationObserver(fixNav).observe(document.body, { childList: true, subtree: true }); } catch (_) {}
  }, 0);
})();
`;

const dashboardThemeGuardScript = `
(function () {
  var css = '.dark .dashboard-contrast-card,.dark a.dashboard-contrast-card,.dark section.dashboard-contrast-card{background:#131926!important;background-image:none!important;background-color:#131926!important;border-color:transparent!important;box-shadow:0 14px 40px -24px rgba(0,0,0,.75)!important}.dark .dashboard-contrast-card :is(h1,h2,h3,p,span){color:#fff!important}.dark .dashboard-contrast-card .text-muted-foreground,.dark .dashboard-contrast-card p:not(:first-child){color:#cbd5e1!important}.dark main:has(a[href$="/history"]) :is(a[href$="/admin"],a[href$="/routine"],a[href$="/syllabus"],a[href$="/history"],section){background:#131926!important;background-image:none!important;background-color:#131926!important}.dark main:has(a[href$="/history"]) :is(a[href$="/admin"],a[href$="/routine"],a[href$="/syllabus"],a[href$="/history"],section) :is(h1,h2,h3,p,span){color:#fff!important}.dark main:has(a[href$="/history"]) :is(a[href$="/admin"],a[href$="/routine"],a[href$="/syllabus"],a[href$="/history"],section) p:not(:first-child){color:#cbd5e1!important}';
  function install() {
    try {
      if (document.getElementById('onushilon-theme-guard')) return;
      var style = document.createElement('style');
      style.id = 'onushilon-theme-guard';
      style.textContent = css;
      document.head.appendChild(style);
    } catch (_) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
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
        <script dangerouslySetInnerHTML={{ __html: dashboardThemeGuardScript }} />
        <script dangerouslySetInnerHTML={{ __html: bottomNavGuardScript }} />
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
