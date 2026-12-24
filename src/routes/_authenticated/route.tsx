import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

import { Logo } from "@/components/site/Logo";
import { useSignOut } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

// Member area gate. Client-only: the session lives in the browser, which the server cannot read.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: MemberLayout,
});

const navLink =
  "rounded-full px-4 py-2 text-sm font-medium text-cream/80 transition-colors hover:text-cream data-[status=active]:bg-cream/10 data-[status=active]:text-cream";

function MemberLayout() {
  const signOut = useSignOut();
  return (
    <div className="min-h-screen bg-card">
      <header className="p-2.5 print:hidden">
        <div className="rounded-[22px] bg-primary text-primary-foreground">
          <div className="site-container flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
            <Logo />
            <nav aria-label="Member" className="order-3 flex w-full items-center gap-1 sm:order-none sm:w-auto">
              <Link to="/dashboard" className={navLink}>
                Dashboard
              </Link>
              <Link to="/welcome" className={navLink}>
                Welcome Letter
              </Link>
            </nav>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-accent-foreground transition-colors hover:bg-gold-deep"
            >
              <LogOut className="size-4" /> Log out
            </button>
          </div>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
