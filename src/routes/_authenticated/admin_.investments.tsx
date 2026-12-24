import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";

import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { Pager } from "@/components/member/Pager";
import { accountLabel, PageHeader, panel, td, th, theadRow } from "@/components/member/ui";
import { adminInvestmentsQuery, ensureAdmin, pageSearch } from "@/lib/admin.queries";
import { money } from "@/lib/plan";

export const Route = createFileRoute("/_authenticated/admin_/investments")({
  validateSearch: pageSearch,
  head: () => ({ meta: [{ title: "Investments — MW Grow Admin" }, { name: "robots", content: "noindex" }] }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  beforeLoad: ({ context: { queryClient, user } }) => ensureAdmin(queryClient, user.id),
  loader: ({ context: { queryClient }, deps }) => queryClient.ensureQueryData(adminInvestmentsQuery(deps.page)),
  component: InvestmentsAdminPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function InvestmentsAdminPage() {
  const page = Route.useSearch().page ?? 1;
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(adminInvestmentsQuery(page));

  return (
    <>
      <PageHeader eyebrow="Admin" title="Investments" text={`${data.total} verified ${data.total === 1 ? "investment" : "investments"} across all members, newest first.`} />
      <section className={`${panel} mt-6`}>
        {data.rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No investments yet. They appear once a payment is approved.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Reference</th>
                  <th className={th}>Member</th>
                  <th className={th}>Account</th>
                  <th className={th}>Type</th>
                  <th className={th}>Amount</th>
                  <th className={th}>Start date</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id} className="border-b border-border align-top last:border-0">
                    <td className={`${td} font-medium`}>{r.txn_ref}</td>
                    <td className={td}>
                      {r.profiles.member_id}
                      <span className="block text-xs text-muted-foreground">{r.profiles.full_name}</span>
                    </td>
                    <td className={td}>{accountLabel(r.account)}</td>
                    <td className={td}>{r.source === "activation" ? "Activation" : "Deposit"}</td>
                    <td className={td}>{money(r.amount)}</td>
                    <td className={`${td} text-muted-foreground`}>{format(new Date(r.accrual_start), "d MMM yyyy")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} total={data.total} onPage={(p) => void navigate({ to: ".", search: p > 1 ? { page: p } : {} })} />
      </section>
    </>
  );
}
