import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { BadgeCheck, Clock, HandCoins, Landmark, Percent, Receipt, TrendingUp, Users, Wallet } from "lucide-react";

import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { PageHeader, panel, PreviewNote, StatCard, td, th, theadRow } from "@/components/member/ui";
import { adminReportQuery, ensureAdmin } from "@/lib/admin.queries";
import { methodLabel, money, paidMoney } from "@/lib/plan";

export const Route = createFileRoute("/_authenticated/admin_/reports")({
  head: () => ({ meta: [{ title: "Reports — MW Grow Admin" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: ({ context: { queryClient, user } }) => ensureAdmin(queryClient, user.id),
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(adminReportQuery()),
  component: ReportsPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function ReportsPage() {
  const { data: r } = useSuspenseQuery(adminReportQuery());
  const cards = [
    { label: "Registered members", value: String(r.members), note: `${r.active_members} active`, icon: Users },
    { label: "Verified deposits", value: money(r.deposits_approved), note: `${r.deposits_pending_count} waiting (${money(r.deposits_pending)})`, icon: BadgeCheck },
    { label: "Activations", value: money(r.activation_total), note: "From membership payments", icon: Receipt },
    { label: "Deposits after activation", value: money(r.topup_total), note: "Top-up deposits", icon: Wallet },
    { label: "Short-Term principal", value: money(r.short_principal), note: `About ${money(r.monthly_roi_estimate)} ROI a month`, icon: TrendingUp },
    { label: "Long-Term principal", value: money(r.long_principal), icon: Landmark },
    { label: "Added to wallets", value: money(r.wallet_credited), note: `${money(r.wallet_outstanding)} still in wallets`, icon: HandCoins },
    { label: "Withdrawals paid", value: money(r.withdrawals_paid), note: `${money(r.withdrawals_net)} sent to members`, icon: HandCoins },
    { label: "Charges collected", value: money(r.charges_collected), note: "Withdrawal deduction charges", icon: Percent },
    { label: "Withdrawals waiting", value: money(r.withdrawals_pending), note: `${r.withdrawals_pending_count} requests`, icon: Clock },
  ];

  return (
    <>
      <PageHeader eyebrow="Admin" title="Business plan reports" text="Totals from verified payments, investments, wallets and withdrawals." />
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map((c) => (
          <StatCard key={c.label} {...c} />
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className={panel}>
          <h2 className="text-xl font-medium">Verified deposits by method</h2>
          {r.by_method.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">No verified deposits yet.</p>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead>
                  <tr className={theadRow}>
                    <th className={th}>Method</th>
                    <th className={th}>Payments</th>
                    <th className={th}>Received</th>
                    <th className={th}>Credited</th>
                  </tr>
                </thead>
                <tbody>
                  {r.by_method.map((m) => (
                    <tr key={m.method} className="border-b border-border last:border-0">
                      <td className={`${td} font-medium`}>{m.method === "other" ? "Earlier payments" : methodLabel(m.method)}</td>
                      <td className={td}>{m.count}</td>
                      <td className={td}>{paidMoney(m.paid, m.currency)}</td>
                      <td className={td}>{money(m.usd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className={panel}>
          <h2 className="text-xl font-medium">Last six months</h2>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Month</th>
                  <th className={th}>New members</th>
                  <th className={th}>Deposits</th>
                  <th className={th}>Withdrawals</th>
                </tr>
              </thead>
              <tbody>
                {r.months.map((m) => (
                  <tr key={m.month} className="border-b border-border last:border-0">
                    <td className={`${td} font-medium`}>{format(new Date(`${m.month}-01T00:00:00`), "MMM yyyy")}</td>
                    <td className={td}>{m.new_members}</td>
                    <td className={td}>{money(m.deposits)}</td>
                    <td className={td}>{money(m.withdrawals)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="mt-4">
        <PreviewNote>The monthly ROI figure is an estimate at the current rate on verified Short-Term principal. Nothing is paid automatically.</PreviewNote>
      </div>
    </>
  );
}
