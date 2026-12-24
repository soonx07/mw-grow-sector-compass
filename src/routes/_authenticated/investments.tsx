import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";

import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { accountLabel, goldButton, PageHeader, panel, PreviewNote, td, th, theadRow } from "@/components/member/ui";
import { money, monthlyRoi } from "@/lib/plan";
import { myInvestmentsQuery, planSettingsQuery } from "@/lib/plan.queries";

export const Route = createFileRoute("/_authenticated/investments")({
  head: () => ({ meta: [{ title: "Investments — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context: { queryClient, user } }) =>
    Promise.all([queryClient.ensureQueryData(myInvestmentsQuery(user.id)), queryClient.ensureQueryData(planSettingsQuery())]),
  component: InvestmentsPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function InvestmentsPage() {
  const { user } = Route.useRouteContext();
  const { data: inv } = useSuspenseQuery(myInvestmentsQuery(user.id));
  const { data: settings } = useSuspenseQuery(planSettingsQuery());
  const rate = settings.short_roi_monthly_pct;

  const accounts = [
    {
      name: "Short-Term Shareholding",
      principal: inv.short,
      lines: [
        { label: "Monthly rate", value: `${rate}%` },
        { label: "Monthly ROI (preview)", value: money(monthlyRoi(inv.short, rate)) },
        { label: "Approved ROI", value: money(0) },
        { label: "Paid ROI", value: money(0) },
      ],
    },
    {
      name: "Long-Term Shareholding",
      principal: inv.long,
      lines: [
        { label: "Tenure", value: "To be announced" },
        { label: "Return terms", value: "To be announced" },
      ],
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Investments"
        title="Your investment accounts"
        action={
          <Link to="/top-up" className={goldButton}>
            Add a deposit
          </Link>
        }
      />

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {accounts.map((a) => (
          <section key={a.name} className={panel}>
            <h2 className="text-lg font-medium">{a.name}</h2>
            <p className="mt-4 text-[11px] tracking-[0.06em] text-muted-foreground uppercase">Total principal</p>
            <p className="mt-1 text-[2rem] leading-none font-medium">{money(a.principal)}</p>
            <dl className="mt-6 grid gap-3 border-t border-border pt-5 text-sm">
              {a.lines.map((l) => (
                <div key={l.label} className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">{l.label}</dt>
                  <dd className="font-medium">{l.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <div className="mt-4">
        <PreviewNote>
          The monthly ROI shown is a preview at the current {rate}% rate on your verified Short-Term principal. It is an estimate, is not
          guaranteed, and nothing is credited or payable until the company enables payouts.
        </PreviewNote>
      </div>

      <section className={`${panel} mt-4`}>
        <h2 className="text-xl font-medium">Investment history</h2>
        {inv.rows.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No investments yet. They appear here once your activation or top-up payment is verified.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Reference</th>
                  <th className={th}>Account</th>
                  <th className={th}>Type</th>
                  <th className={th}>Amount</th>
                  <th className={th}>Start date</th>
                </tr>
              </thead>
              <tbody>
                {inv.rows.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-0">
                    <td className={`${td} font-medium`}>{r.txn_ref}</td>
                    <td className={td}>{accountLabel(r.account)}</td>
                    <td className={td}>{r.source === "activation" ? "Activation" : "Top-up"}</td>
                    <td className={td}>{money(r.amount)}</td>
                    <td className={`${td} text-muted-foreground`}>{format(new Date(r.accrual_start), "d MMM yyyy")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
