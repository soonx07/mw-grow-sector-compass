import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { authField, authLabel, FieldError } from "@/components/member/AuthShell";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { goldButton, PageHeader, panel, PreviewNote, StatusBadge, td, th, theadRow } from "@/components/member/ui";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { methodLabel, money, paidMoney, PAY_METHODS, rupees, withdrawalBreakdown, type PayMethod } from "@/lib/plan";
import { myWalletQuery, myWithdrawalsQuery, planSettingsQuery } from "@/lib/plan.queries";

export const Route = createFileRoute("/_authenticated/withdraw")({
  head: () => ({ meta: [{ title: "Withdraw — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context: { queryClient, user } }) =>
    Promise.all([
      queryClient.ensureQueryData(myWalletQuery(user.id)),
      queryClient.ensureQueryData(myWithdrawalsQuery(user.id)),
      queryClient.ensureQueryData(planSettingsQuery()),
    ]),
  component: WithdrawPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

const DETAILS_HINT: Record<PayMethod, string> = {
  bank: "Account holder name, account number, bank name and IFSC",
  upi: "Your UPI ID and the name on it",
  crypto: "Your wallet address and its network (for example USDT TRC20)",
};
const ENTRY_LABEL: Record<string, string> = { credit: "Added to wallet", debit: "Removed from wallet", withdrawal: "Withdrawal request", refund: "Returned to wallet" };

function WithdrawPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: wallet } = useSuspenseQuery(myWalletQuery(user.id));
  const { data: withdrawals } = useSuspenseQuery(myWithdrawalsQuery(user.id));
  const { data: settings } = useSuspenseQuery(planSettingsQuery());
  const [method, setMethod] = useState<PayMethod>("bank");
  const [amount, setAmount] = useState("");
  const [details, setDetails] = useState("");
  const [amountError, setAmountError] = useState<string>();

  const value = Number(amount);
  const valid = amount.trim() !== "" && Number.isFinite(value) && value > 0;
  const preview = valid ? withdrawalBreakdown(value, settings.withdrawal_charge_pct, settings.usd_inr_rate, method) : null;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["member", user.id] });

  const submit = useMutation({
    mutationFn: async (input: { amount: number }) => {
      const { data, error } = await supabase.rpc("request_withdrawal", { p_amount: input.amount, p_method: method, p_details: details.trim() });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async (txn) => {
      setAmount("");
      await refresh();
      toast.success(`Withdrawal ${txn} submitted for approval`);
    },
    onError: (e) => toast.error(e.message),
  });

  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("cancel_withdrawal", { p_id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Withdrawal cancelled and returned to your wallet");
    },
    onError: (e) => toast.error(e.message),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const problem = !valid
      ? "Enter the amount to withdraw"
      : value > wallet.balance
        ? `Your wallet balance is ${money(wallet.balance)}`
        : preview !== null && preview.net <= 0
          ? "This amount is too small to withdraw"
          : null;
    if (problem) {
      setAmountError(problem);
      return;
    }
    setAmountError(undefined);
    submit.mutate({ amount: value });
  };

  return (
    <>
      <PageHeader
        eyebrow="Withdraw"
        title="Withdraw from your wallet"
        text={`A ${settings.withdrawal_charge_pct}% deduction charge applies to every withdrawal. Bank and UPI payouts are sent in rupees at $1 = ${rupees(settings.usd_inr_rate)}.`}
      />

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <section className="rounded-[22px] bg-primary p-6 text-primary-foreground">
          <p className="text-[11px] tracking-[0.06em] text-cream/70 uppercase">Wallet balance</p>
          <p className="mt-2 text-3xl font-medium">{money(wallet.balance)}</p>
          <p className="mt-1 text-sm text-cream/75">{rupees(Math.round(wallet.balance * settings.usd_inr_rate * 100) / 100)} at today's rate</p>
          <p className="mt-5 text-sm text-cream/75">Only amounts our team has added to your wallet can be withdrawn. A request holds its amount until it is paid or returned.</p>
        </section>

        <section className={panel}>
          {!settings.payouts_live ? (
            <PreviewNote>Withdrawals are not open yet. You will be able to request one here as soon as the company opens them.</PreviewNote>
          ) : (
            <form onSubmit={onSubmit} noValidate className="grid gap-5">
              <div>
                <p className={authLabel}>Receive by</p>
                <Tabs value={method} onValueChange={(v) => setMethod(v as PayMethod)}>
                  <TabsList aria-label="Payout method" className="grid h-11 w-full grid-cols-3 rounded-full bg-card p-1">
                    {PAY_METHODS.map((m) => (
                      <TabsTrigger
                        key={m}
                        value={m}
                        className="h-9 rounded-full text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none"
                      >
                        {methodLabel(m)}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </div>
              <div>
                <label htmlFor="withdraw-amount" className={authLabel}>
                  Amount (USD)
                </label>
                <input
                  id="withdraw-amount"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="50"
                  aria-invalid={amountError ? true : undefined}
                  aria-describedby="withdraw-amount-error"
                  className={authField}
                />
                <FieldError id="withdraw-amount-error" message={amountError} />
              </div>
              <div>
                <label htmlFor="withdraw-details" className={authLabel}>
                  Where should we send it?
                </label>
                <textarea
                  id="withdraw-details"
                  rows={3}
                  maxLength={500}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder={DETAILS_HINT[method]}
                  className={`${authField} h-auto py-3`}
                />
              </div>
              {preview && (
                <dl className="grid gap-2 rounded-2xl border border-border bg-card p-4 text-sm">
                  {[
                    { label: "Withdrawal amount", value: money(value) },
                    { label: `Deduction charge (${settings.withdrawal_charge_pct}%)`, value: `− ${money(preview.charge)}` },
                    { label: "You receive", value: preview.currency === "INR" ? `${rupees(preview.payout)} (${money(preview.net)})` : money(preview.net) },
                  ].map((d, i) => (
                    <div key={d.label} className={`flex items-center justify-between gap-4 ${i === 2 ? "border-t border-border pt-2 font-medium" : ""}`}>
                      <dt>{d.label}</dt>
                      <dd>{d.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <button type="submit" disabled={submit.isPending || details.trim().length < 5} className={goldButton}>
                {submit.isPending ? "Submitting…" : "Request withdrawal"}
              </button>
            </form>
          )}
        </section>
      </div>

      <section className={`${panel} mt-4`}>
        <h2 className="text-xl font-medium">Your withdrawals</h2>
        {withdrawals.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">You have not requested a withdrawal yet.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Request</th>
                  <th className={th}>Amount</th>
                  <th className={th}>Charge</th>
                  <th className={th}>You receive</th>
                  <th className={th}>Method</th>
                  <th className={th}>Requested</th>
                  <th className={th}>Status</th>
                  <th className={th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {withdrawals.map((w) => (
                  <tr key={w.id} className="border-b border-border align-top last:border-0">
                    <td className={`${td} font-medium`}>{w.txn_ref}</td>
                    <td className={td}>{money(w.amount)}</td>
                    <td className={td}>
                      {money(w.charge_amount)}
                      <span className="block text-xs text-muted-foreground">{w.charge_pct}%</span>
                    </td>
                    <td className={td}>{paidMoney(w.payout_amount, w.payout_currency)}</td>
                    <td className={td}>{methodLabel(w.method)}</td>
                    <td className={`${td} text-muted-foreground`}>{format(new Date(w.created_at), "d MMM yyyy")}</td>
                    <td className="py-3.5 pr-4">
                      <StatusBadge status={w.status} {...(w.status === "approved" ? { label: "Paid" } : {})} />
                      {w.payout_reference && <p className="mt-1.5 max-w-[14rem] text-xs break-words text-muted-foreground">Ref: {w.payout_reference}</p>}
                      {w.admin_note && <p className="mt-1.5 max-w-[14rem] text-xs text-muted-foreground">{w.admin_note}</p>}
                    </td>
                    <td className={td}>
                      {w.status === "pending" && (
                        <button
                          type="button"
                          disabled={cancel.isPending}
                          onClick={() => cancel.mutate(w.id)}
                          aria-label={`Cancel ${w.txn_ref}`}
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

      <section className={`${panel} mt-4`}>
        <h2 className="text-xl font-medium">Wallet history</h2>
        {wallet.entries.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Nothing has been added to your wallet yet.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Entry</th>
                  <th className={th}>What</th>
                  <th className={th}>Amount</th>
                  <th className={th}>Date</th>
                </tr>
              </thead>
              <tbody>
                {wallet.entries.map((e) => (
                  <tr key={e.id} className="border-b border-border align-top last:border-0">
                    <td className={`${td} font-medium`}>{e.txn_ref}</td>
                    <td className="py-3.5 pr-4">
                      {ENTRY_LABEL[e.kind] ?? e.kind}
                      {e.note && <span className="block text-xs text-muted-foreground">{e.note}</span>}
                    </td>
                    <td className={`${td} ${e.amount < 0 ? "text-destructive" : ""}`}>{e.amount < 0 ? `− ${money(-e.amount)}` : `+ ${money(e.amount)}`}</td>
                    <td className={`${td} text-muted-foreground`}>{format(new Date(e.created_at), "d MMM yyyy")}</td>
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
