import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Award, BadgeCheck, Gift, HandCoins, CirclePlus, IdCard, Landmark, Network, Percent, Plane, TrendingUp, UserCheck, Users, Wallet } from "lucide-react";

import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { NewsTicker } from "@/components/site/SiteExtras";
import { goldButton, PageHeader, PreviewNote, StatCard } from "@/components/member/ui";
import { myProfileQuery, mySponsorQuery } from "@/lib/member.queries";
import { CASHBACK_MONTHS, brokeragePreview, cashbackPreview, milestoneProgress, money, monthlyRoi, rupees, teamTotals } from "@/lib/plan";
import { brokerageLevelsQuery, milestonesQuery, myInvestmentsQuery, myStatusQuery, myTeamLevelsQuery, planSettingsQuery } from "@/lib/plan.queries";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Member Dashboard — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context: { queryClient, user } }) =>
    Promise.all([
      queryClient.ensureQueryData(myProfileQuery(user.id)),
      queryClient.ensureQueryData(mySponsorQuery(user.id)),
      queryClient.ensureQueryData(myStatusQuery(user.id)),
      queryClient.ensureQueryData(myInvestmentsQuery(user.id)),
      queryClient.ensureQueryData(myTeamLevelsQuery(user.id)),
      queryClient.ensureQueryData(planSettingsQuery()),
      queryClient.ensureQueryData(brokerageLevelsQuery()),
      queryClient.ensureQueryData(milestonesQuery()),
    ]),
  component: DashboardPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function DashboardPage() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(myProfileQuery(user.id));
  const { data: sponsor } = useSuspenseQuery(mySponsorQuery(user.id));
  const { data: status } = useSuspenseQuery(myStatusQuery(user.id));
  const { data: inv } = useSuspenseQuery(myInvestmentsQuery(user.id));
  const { data: team } = useSuspenseQuery(myTeamLevelsQuery(user.id));
  const { data: settings } = useSuspenseQuery(planSettingsQuery());
  const { data: levels } = useSuspenseQuery(brokerageLevelsQuery());
  const { data: milestones } = useSuspenseQuery(milestonesQuery());
  if (!profile) return <MemberNotFound />;

  const totals = teamTotals(team);
  const brokerage = brokeragePreview(levels, team, settings.short_roi_monthly_pct);
  const rank = milestoneProgress(totals.active, milestones.filter((m) => m.kind === "leadership"));
  const travel = milestoneProgress(totals.active, milestones.filter((m) => m.kind === "travel"));
  const award = milestoneProgress(totals.active, milestones.filter((m) => m.kind === "award"));
  const cashback = cashbackPreview(inv.short + inv.long, settings.usd_inr_rate, status.activatedAt ? new Date(status.activatedAt) : null, new Date());
  const active = status.activatedAt !== null;
  // The four leader modules appear only for members the admin has switched on as Leader.
  const leaderCards = [
    {
      label: "60-month cashback (preview)",
      value: cashback.slab === null ? "—" : `${rupees(cashback.monthly)} / month`,
      note: cashback.slab === null ? `Starts at ${rupees(cashback.next ?? 0)} invested` : `Month ${cashback.monthsDone} of ${CASHBACK_MONTHS}`,
      icon: HandCoins,
    },
    { label: "Leadership rank", value: rank.current?.title ?? "—", note: rank.next ? `Next: ${rank.next.title} at ${rank.next.clients} clients` : "Top rank reached", icon: Award },
    { label: "Travel reward", value: travel.current?.title ?? "—", note: travel.next ? `Next: ${travel.next.title} at ${travel.next.clients} clients` : "All destinations reached", icon: Plane },
    { label: "Awards & rewards", value: award.current?.title ?? "—", note: award.next ? `Next at ${award.next.clients} clients` : "Every award reached", icon: Gift },
  ];

  const cards = [
    { label: "Member ID", value: profile.member_id, note: "Share this as a Sponsor ID", icon: IdCard },
    { label: "Membership", value: active ? "Active" : "Not active", note: active ? "Payment verified" : "Activate to start", icon: BadgeCheck },
    { label: "Sponsor", value: sponsor?.member_id ?? "—", note: sponsor?.full_name ?? "", icon: UserCheck },
    { label: "Short-Term principal", value: money(inv.short), note: `${settings.short_roi_monthly_pct}% monthly rate`, icon: TrendingUp },
    { label: "Long-Term principal", value: money(inv.long), note: "Held in your Long-Term account", icon: Landmark },
    { label: "Deposit total", value: money(inv.topups), note: "Verified deposits", icon: CirclePlus },
    { label: "Monthly ROI (preview)", value: money(monthlyRoi(inv.short, settings.short_roi_monthly_pct)), note: "Estimate, not yet payable", icon: Percent },
    { label: "Monthly brokerage (preview)", value: money(brokerage.total), note: "Estimate, not yet payable", icon: Network },
    { label: "Team members", value: String(totals.members), note: `${totals.active} active`, icon: Users },
    { label: "Team business volume", value: money(totals.volume), note: "Verified investments in your team", icon: Wallet },
    ...(status.isLeader ? leaderCards : []),
  ];

  return (
    <>
      <NewsTicker />
      <div className="mt-5">
        <PageHeader eyebrow="Member dashboard" title={`Hello, ${profile.full_name}`} />
      </div>

      {!active && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[22px] bg-primary p-6 text-primary-foreground md:p-8">
          <div className="min-w-0">
            <h2 className="text-xl font-medium">Activate your membership</h2>
            <p className="mt-2 max-w-xl text-sm text-cream/80">
              Activation is {money(settings.activation_amount)}: {money(settings.activation_short)} goes to your Short-Term account and{" "}
              {money(settings.activation_long)} to your Long-Term account.
            </p>
          </div>
          <Link to="/membership" className={goldButton}>
            Activate now
          </Link>
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <StatCard key={c.label} {...c} />
        ))}
      </div>

      <div className="mt-4">
        <PreviewNote>
          ROI and brokerage figures are previews worked out from verified investments. They are estimates only, are not guaranteed, and
          cannot be withdrawn.
        </PreviewNote>
      </div>
    </>
  );
}
