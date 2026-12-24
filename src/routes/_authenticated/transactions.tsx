import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { toast } from "sonner";

import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { accountLabel, kindLabel, PageHeader, panel, StatusBadge, td, th, theadRow } from "@/components/member/ui";
import { supabase } from "@/integrations/supabase/client";
import { methodLabel, money, paidMoney } from "@/lib/plan";
import { myPaymentsQuery } from "@/lib/plan.queries";

export const Route = createFileRoute("/_authenticated/transactions")({
  head: () => ({ meta: [{ title: "Transactions — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context: { queryClient, user } }) => queryClient.ensureQueryData(myPaymentsQuery(user.id)),
  component: TransactionsPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function TransactionsPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: payments } = useSuspenseQuery(myPaymentsQuery(user.id));

  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("cancel_payment", { p_id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["member", user.id] });
      toast.success("Payment request cancelled");
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <>
      <PageHeader eyebrow="Transactions" title="Your payments" text="Every activation and deposit payment you have submitted, with its verification status." />
      <section className={`${panel} mt-6`}>
        {payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">You have not submitted any payments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Request</th>
                  <th className={th}>Type</th>
                  <th className={th}>Account</th>
                  <th className={th}>Amount</th>
                  <th className={th}>Paid</th>
                  <th className={th}>Your reference</th>
                  <th className={th}>Submitted</th>
                  <th className={th}>Status</th>
                  <th className={th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b border-border align-top last:border-0">
                    <td className={`${td} font-medium`}>{p.txn_ref}</td>
                    <td className={td}>{kindLabel(p.kind)}</td>
                    <td className={td}>{accountLabel(p.account)}</td>
                    <td className={td}>{money(p.amount)}</td>
                    <td className={td}>
                      {p.paid_amount !== null ? paidMoney(p.paid_amount, p.paid_currency) : "—"}
                      <span className="block text-xs text-muted-foreground">{methodLabel(p.method)}</span>
                    </td>
                    <td className="max-w-[14rem] py-3.5 pr-4 break-words">{p.payment_reference}</td>
                    <td className={`${td} text-muted-foreground`}>{format(new Date(p.created_at), "d MMM yyyy")}</td>
                    <td className="py-3.5 pr-4">
                      <StatusBadge status={p.status} />
                      {p.admin_note && <p className="mt-1.5 max-w-[14rem] text-xs text-muted-foreground">{p.admin_note}</p>}
                    </td>
                    <td className={td}>
                      {p.status === "pending" && (
                        <button
                          type="button"
                          disabled={cancel.isPending}
                          onClick={() => cancel.mutate(p.id)}
                          aria-label={`Cancel ${p.txn_ref}`}
                          className="text-sm font-medium text-destructive underline-offset-4 hover:underline disabled:opacity-60"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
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
