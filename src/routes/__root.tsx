import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { Toaster } from "@/components/ui/sonner";
import { SitePopup } from "@/components/site/SiteExtras";
import { AuthProvider } from "@/hooks/use-auth";
import { DEFAULT_DESCRIPTION, siteSettingsQuery, themeCss } from "@/lib/site-settings";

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

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: ({ context }) => context.queryClient.ensureQueryData(siteSettingsQuery()),
  head: ({ loaderData }) => {
    // The admin can replace the description in Plan Settings; each page may still set its own.
    const description = loaderData?.metaDescription.trim() || DEFAULT_DESCRIPTION;
    return {
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "MW Grow — Invest · Grow · Prosper" },
      { name: "description", content: description },
      { name: "author", content: "MW Grow" },
      { property: "og:site_name", content: "MW Grow" },
      { property: "og:title", content: "MW Grow — Invest · Grow · Prosper" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Work+Sans:wght@400;500;600&display=swap",
      },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
    ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

// The member area has its own header, so the marketing header and footer step aside there.
const MEMBER_PATHS = ["/direct-login", "/dashboard", "/welcome", "/membership", "/investments", "/top-up", "/withdraw", "/income", "/payout-ledger", "/team", "/view-tree", "/brokerage", "/rewards", "/transactions", "/profile", "/admin"];

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const inMemberArea = useRouterState({
    select: (s) =>
      s.location.pathname !== "/admin/login" && MEMBER_PATHS.some((p) => s.location.pathname === p || s.location.pathname.startsWith(`${p}/`)),
  });

  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const site = Route.useLoaderData();

  return (
    <QueryClientProvider client={queryClient}>
      <SiteShell initial={site} pathname={pathname} inMemberArea={inMemberArea} />
    </QueryClientProvider>
  );
}

type Site = ReturnType<typeof Route.useLoaderData>;

function SiteShell({ initial, pathname, inMemberArea }: { initial: Site; pathname: string; inMemberArea: boolean }) {
  // Fresh after an admin saves; the loader's copy covers the first paint.
  const { data: site = initial } = useQuery(siteSettingsQuery());
  const css = themeCss(site);
  // "Block website" blanks every page except the admin area, so the admin can switch it off again.
  const blocked = site.siteBlocked && pathname !== "/admin" && !pathname.startsWith("/admin/");

  return (
    <>
      {css && <style>{css}</style>}
      {blocked ? (
        <div className="min-h-screen bg-white" />
      ) : (
      <AuthProvider>
        {!inMemberArea && <Header />}
        <main>
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <Outlet />
        </main>
        {!inMemberArea && <Footer />}
        <SitePopup path={pathname} />
        <Toaster position="top-center" />
      </AuthProvider>
      )}
    </>
  );
}
