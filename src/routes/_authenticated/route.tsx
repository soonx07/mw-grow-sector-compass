import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  ChartColumn,
  Coins,
  ContactRound,
  Award,
  Banknote,
  CalendarClock,
  ScrollText,
  BadgeCheck,
  CirclePlus,
  FileText,
  GitBranch,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Network,
  Settings,
  ShieldCheck,
  TrendingUp,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

import { NotificationBell } from "@/components/member/NotificationBell";
import { Logo } from "@/components/site/Logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useSignOut } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { isDirectLoginTab } from "@/lib/direct-login";
import { myStatusQuery } from "@/lib/plan.queries";

// Member area gate. Client-only: the session lives in the browser, which the server cannot read.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    // Signed-out visitors to the admin area get the admin login, everyone else the member login.
    if (!data.user) throw redirect({ to: location.pathname.startsWith("/admin") ? "/admin/login" : "/auth" });
    return { user: data.user };
  },
  component: MemberLayout,
});

type MemberPath =
  | "/dashboard"
  | "/membership"
  | "/investments"
  | "/top-up"
  | "/withdraw"
  | "/income"
  | "/payout-ledger"
  | "/admin/income-closing"
  | "/admin/payout-ledger"
  | "/brokerage"
  | "/team"
  | "/view-tree"
  | "/rewards"
  | "/transactions"
  | "/profile"
  | "/welcome"
  | "/admin"
  | "/admin/members"
  | "/admin/investments"
  | "/admin/reports"
  | "/admin/settings";

const ALL_MENU: { to: MemberPath; label: string; icon: LucideIcon }[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/membership", label: "Membership", icon: BadgeCheck },
  { to: "/investments", label: "Portfolio", icon: TrendingUp },
  { to: "/top-up", label: "Deposit", icon: CirclePlus },
  { to: "/withdraw", label: "Withdraw", icon: HandCoins },
  { to: "/income", label: "My Income", icon: Banknote },
  { to: "/payout-ledger", label: "Payout Ledger", icon: ScrollText },
  { to: "/brokerage", label: "Brokerage Income", icon: Network },
  { to: "/team", label: "My Team & Referral", icon: Users },
  { to: "/view-tree", label: "View Tree", icon: GitBranch },
  { to: "/rewards", label: "Leadership & Rewards", icon: Award },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/profile", label: "Profile", icon: UserRound },
  { to: "/welcome", label: "Welcome Letter", icon: FileText },
];

const ADMIN_MENU: { to: MemberPath; label: string; icon: LucideIcon }[] = [
  { to: "/admin", label: "Admin Dashboard", icon: ShieldCheck },
  { to: "/admin/members", label: "Members", icon: ContactRound },
  { to: "/admin/investments", label: "All Investments", icon: Coins },
  { to: "/admin/income-closing", label: "Income Closing", icon: CalendarClock },
  { to: "/admin/payout-ledger", label: "Payout Ledger", icon: ScrollText },
  { to: "/admin/reports", label: "Reports", icon: ChartColumn },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

const itemClass =
  "h-10 text-[14px] text-sidebar-foreground/80 data-[status=active]:bg-sidebar-primary data-[status=active]:font-medium data-[status=active]:text-sidebar-primary-foreground";

function MemberMenu() {
  const { user } = Route.useRouteContext();
  const { setOpenMobile } = useSidebar();
  const signOut = useSignOut();
  const { data: status } = useQuery(myStatusQuery(user.id));
  // Leadership & Rewards is shown only to members the admin has switched on as Leader.
  const MENU = ALL_MENU.filter((item) => item.to !== "/rewards" || status?.isLeader === true);
  const groups = status?.isAdmin
    ? [
        { name: "Admin menu", title: "Admin", items: ADMIN_MENU },
        { name: "Member menu", title: "My account", items: MENU },
      ]
    : [{ name: "Member menu", title: null, items: MENU }];

  return (
    <Sidebar className="print:hidden">
      <SidebarHeader className="px-4 pt-5 pb-3">
        <Logo />
      </SidebarHeader>
      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.name}>
            {group.title && <p className="px-3 pb-1 text-[10px] tracking-[0.1em] text-sidebar-foreground/55 uppercase">{group.title}</p>}
            <SidebarGroupContent>
              <SidebarMenu aria-label={group.name}>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton asChild className={itemClass}>
                      <Link to={item.to} activeOptions={{ exact: true }} onClick={() => setOpenMobile(false)}>
                        <item.icon className="size-4" strokeWidth={1.75} />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="p-3">
        <button
          type="button"
          onClick={() => void signOut()}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-sidebar-accent text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-primary hover:text-sidebar-primary-foreground"
        >
          <LogOut className="size-4" /> Log out
        </button>
      </SidebarFooter>
    </Sidebar>
  );
}

function MemberLayout() {
  const { user } = Route.useRouteContext();
  const signOut = useSignOut();
  const { data: status } = useQuery(myStatusQuery(user.id));
  if (status?.blocked) {
    return (
      <div className="grid min-h-screen place-items-center bg-card p-6 text-center">
        <div className="max-w-md rounded-[22px] bg-background p-8 shadow-soft">
          <h1 className="text-xl font-medium">This account is blocked</h1>
          <p className="mt-2 text-sm text-muted-foreground">Please contact MW Grow support to have your account opened again.</p>
          <button type="button" onClick={() => void signOut()} className="mt-6 inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground">
            Log out
          </button>
        </div>
      </div>
    );
  }
  return (
    <SidebarProvider>
      <MemberMenu />
      <SidebarInset className="min-w-0 bg-card">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-card/90 px-4 backdrop-blur print:hidden">
          <SidebarTrigger aria-label="Open or close the menu" />
          <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{user.email}</p>
          <NotificationBell userId={user.id} />
        </header>
        {isDirectLoginTab() && (
          <p className="bg-accent px-4 py-2 text-center text-sm font-medium text-accent-foreground print:hidden">
            Admin view of this member's account. Close this tab when you are done.
          </p>
        )}
        <div className="mx-auto w-full max-w-[1200px] px-4 pt-6 pb-16 md:px-8 print:p-0">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
