import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Check } from "lucide-react";

import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { PageHeader, panel, PreviewNote } from "@/components/member/ui";
import { Progress } from "@/components/ui/progress";
import { CASHBACK_MONTHS, CASHBACK_SLABS_INR, cashbackMonthly, cashbackPreview, milestoneProgress, money, rupees, teamTotals } from "@/lib/plan";
import { milestonesQuery, myInvestmentsQuery, myStatusQuery, myTeamLevelsQuery, planSettingsQuery } from "@/lib/plan.queries";

export const Route = createFileRoute("/_authenticated/rewards")({
  head: () => ({ meta: [{ title: "Leadership & Rewards — MW Grow" }, { name: "robots", content: "noindex" }] }),
  // Only members the admin has switched on as Leader see this page.
  beforeLoad: async ({ context: { queryClient, user } }) => {
    const status = await queryClient.ensureQueryData(myStatusQuery(user.id));
    if (!status.isLeader) throw redirect({ to: "/dashboard" });
  },
  loader: ({ context: { queryClient, user } }) =>
    Promise.all([
      queryClient.ensureQueryData(myTeamLevelsQuery(user.id)),
      queryClient.ensureQueryData(milestonesQuery()),
      queryClient.ensureQueryData(myInvestmentsQuery(user.id)),
      queryClient.ensureQueryData(planSettingsQuery()),
    ]),
  component: RewardsPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

const SECTIONS = [
  { kind: "leadership", title: "Leadership achievement", fallback: "Achievement" },
  { kind: "travel", title: "Tour & Travel", fallback: "Destination to be announced" },
  { kind: "award", title: "Awards & Rewards", fallback: "Reward to be announced" },
] as const;

function RewardsPage() {
  const { user } = Route.useRouteContext();
  const { data: team } = useSuspenseQuery(myTeamLevelsQuery(user.id));
  const { data: milestones } = useSuspenseQuery(milestonesQuery());
  const { data: status } = useSuspenseQuery(myStatusQuery(user.id));
  const { data: inv } = useSuspenseQuery(myInvestmentsQuery(user.id));
  const { data: settings } = useSuspenseQuery(planSettingsQuery());
  const totals = teamTotals(team);
  const cashback = cashbackPreview(inv.short + inv.long, settings.usd_inr_rate, status.activatedAt ? new Date(status.activatedAt) : null, new Date());

  return (
    <>
      <PageHeader
        eyebrow="Leadership & rewards"
        title="Your progress towards rewards"
        text={`You have ${totals.active} active ${totals.active === 1 ? "client" : "clients"} in your team and ${money(totals.volume)} of team business volume.`}
      />

      <div className="mt-6">
        <PreviewNote>
          Clients are the activated members in your team, 15 levels deep. Business volume targets are listed as set by the company; a reward
          is confirmed only after the company checks both and approves it.
        </PreviewNote>
      </div>

      <section className={`${panel} mt-4`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-medium">60-month cashback</h2>
          <p className="text-sm text-muted-foreground">
            {cashback.slab === null
              ? `Starts at ${rupees(cashback.next ?? 0)} invested; you have ${rupees(cashback.investedInr)}`
              : `Month ${cashback.monthsDone} of ${CASHBACK_MONTHS} · ${rupees(cashback.monthly)} a month`}
          </p>
        </div>
        <Progress value={(cashback.monthsDone / CASHBACK_MONTHS) * 100} aria-label="Cashback months completed" className="mt-4 h-2" />
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {CASHBACK_SLABS_INR.map((slab) => (
            <li key={slab} className={`rounded-2xl border p-4 ${cashback.slab === slab ? "border-gold-deep bg-gold/15" : "border-border bg-card"}`}>
              <p className="text-[11px] tracking-[0.06em] text-muted-foreground uppercase">{rupees(slab)} invested</p>
              <p className="mt-2 text-base font-medium">{rupees(cashbackMonthly(slab))} / month</p>
              {cashback.slab === slab && <p className="mt-1 text-xs font-medium text-navy">Your slab</p>}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted-foreground">
          Your investment is counted in rupees at $1 = {rupees(settings.usd_inr_rate)}. Cashback is an estimate until the company approves and pays it.
        </p>
      </section>

      {SECTIONS.map((s) => {
        const ladder = milestones.filter((m) => m.kind === s.kind);
        const progress = milestoneProgress(totals.active, ladder);
        return (
          <section key={s.kind} className={`${panel} mt-4`}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="text-xl font-medium">{s.title}</h2>
              <p className="text-sm text-muted-foreground">
                {progress.next
                  ? `${Math.max(0, progress.next.clients - totals.active)} more clients to the next milestone`
                  : "Every client milestone reached"}
              </p>
            </div>
            <Progress value={progress.percent} aria-label={`${s.title} progress`} className="mt-4 h-2" />
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {ladder.map((m) => {
                const reached = totals.active >= m.clients;
                return (
                  <li key={m.id} className={`rounded-2xl border p-4 ${reached ? "border-gold-deep bg-gold/15" : "border-border bg-card"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] tracking-[0.06em] text-muted-foreground uppercase">{m.clients.toLocaleString("en-US")} clients</p>
                      {reached && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-navy">
                          <Check className="size-3.5" /> Clients reached
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-base font-medium">{m.title ?? s.fallback}</p>
                    {m.volume_inr !== null && <p className="mt-1 text-sm text-muted-foreground">Business volume {rupees(m.volume_inr)}</p>}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}
