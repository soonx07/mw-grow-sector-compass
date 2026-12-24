import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";

import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { accountLabel, goldButton, PageHeader, panel, PreviewNote, th, theadRow } from "@/components/member/ui";
import { earnedToDate, money, monthlyRoi } from "@/lib/plan";
import { myInvestmentsQuery, planSettingsQuery } from "@/lib/plan.queries";

export const Route = createFileRoute("/_authenticated/investments")({
  head: () => ({ meta: [{ title: "Portfolio — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context: { queryClient, user } }) =>
    Promise.all([queryClient.ensureQueryData(myInvestmentsQuery(user.id)), queryClient.ensureQueryData(planSettingsQuery())]),
  component: PortfolioPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

const cell = "py-3.5 pr-4 whitespace-nowrap tabular-nums";

function PortfolioPage() {
  const { user } = Route.useRouteContext();
  const { data: inv } = useSuspenseQuery(myInvestmentsQuery(user.id));
  const { data: settings } = useSuspenseQuery(planSettingsQuery());
  const rate = settings.short_roi_monthly_pct;
  const now = new Date();

  // ROI applies to Short-Term money only; Long-Term terms are not announced yet.
  const rows = inv.rows.map((r) => ({
    ...r,
    monthly: r.account === "short" ? monthlyRoi(r.amount, rate) : null,
    earned: r.account === "short" ? earnedToDate(r.amount, rate, new Date(`${r.accrual_start}T00:00:00`), now, r.source === "activation" ? settings.roi_first_payout_days : settings.roi_cycle_days, settings.roi_cycle_days) : null,
  }));
  const total = Math.round((inv.short + inv.long) * 100) / 100;
  const earned = Math.round(rows.reduce((s, r) => s + (r.earned ?? 0), 0) * 100) / 100;
  const topups = rows.filter((r) => r.source === "topup");

  const summary = [
    { label: "Short-Term", value: money(inv.short), note: `${rate}% a month` },
    { label: "Long-Term", value: money(inv.long), note: "Terms to be announced" },
    { label: "Top-ups", value: money(inv.topups), note: `${topups.length} ${topups.length === 1 ? "top-up" : "top-ups"}` },
    { label: "Earned so far (estimate)", value: money(earned), note: `${money(monthlyRoi(inv.short, rate))} a month now` },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Portfolio"
        title="Your investments"
        action={
          <Link to="/top-up" className={goldButton}>
            Add a top-up
          </Link>
        }
      />

      <section className="mt-6 overflow-hidden rounded-[22px] bg-primary text-primary-foreground">
        <div className="p-6 md:p-8">
          <p className="text-[11px] tracking-[0.1em] text-cream/70 uppercase">Total invested</p>
          <p className="mt-2 text-[2.25rem] leading-none font-medium tabular-nums md:text-[2.75rem]">{money(total)}</p>
          <p className="mt-2 text-sm text-cream/75">
            {rows.length} verified {rows.length === 1 ? "investment" : "investments"} · as of {format(now, "d MMM yyyy")}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-px border-t border-cream/15 bg-cream/15 lg:grid-cols-4">
          {summary.map((s) => (
            <div key={s.label} className="bg-primary p-4 md:px-8">
              <dt className="text-[10px] tracking-[0.08em] text-cream/65 uppercase">{s.label}</dt>
              <dd className="mt-1 text-lg font-medium tabular-nums">{s.value}</dd>
              <dd className="text-xs text-cream/65">{s.note}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={`${panel} mt-4`}>
        <h2 className="text-xl font-medium">Investment statement</h2>
        {rows.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No investments yet. They appear here once your activation or top-up payment is verified.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Date</th>
                  <th className={th}>Reference</th>
                  <th className={th}>Description</th>
                  <th className={th}>Account</th>
                  <th className={`${th} text-right`}>Monthly ROI</th>
                  <th className={`${th} text-right`}>Earned so far</th>
                  <th className={`${th} text-right`}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-border">
                    <td className={`${cell} text-muted-foreground`}>{format(new Date(`${r.accrual_start}T00:00:00`), "d MMM yyyy")}</td>
                    <td className={`${cell} font-medium`}>{r.txn_ref}</td>
                    <td className={cell}>{r.source === "activation" ? "Membership activation" : "Top-up"}</td>
                    <td className={cell}>{accountLabel(r.account)}</td>
                    <td className={`${cell} text-right`}>{r.monthly === null ? "—" : money(r.monthly)}</td>
                    <td className={`${cell} text-right text-blue`}>{r.earned === null ? "—" : money(r.earned)}</td>
                    <td className={`${cell} text-right font-medium`}>{money(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-medium">
                  <td className={cell} colSpan={5}>
                    Total
                  </td>
                  <td className={`${cell} text-right text-blue`}>{money(earned)}</td>
                  <td className={`${cell} text-right`}>{money(total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <div className="mt-4">
        <PreviewNote>
          Earnings are an estimate: {rate}% on each Short-Term investment for every payout that has fallen due. The first payout comes {settings.roi_first_payout_days} days after
          activation, then one every {settings.roi_cycle_days} days; a top-up pays every {settings.roi_cycle_days} days from its own date. They are
          not guaranteed, and only amounts the company adds to your wallet can be withdrawn.
        </PreviewNote>
      </div>
    </>
  );
}
