import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { format } from "date-fns";
import { BadgeCheck, Clock, Landmark, TrendingUp, Users, Wallet } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { authField, authLabel } from "@/components/member/AuthShell";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { accountLabel, goldButton, kindLabel, navyButton, PageHeader, panel, StatCard, StatusBadge, td, th, theadRow } from "@/components/member/ui";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { methodLabel, money, paidMoney } from "@/lib/plan";
import { adminOverviewQuery, adminPaymentsQuery, adminWithdrawalsQuery, myStatusQuery } from "@/lib/plan.queries";

// The redirect only tidies the screen for non-admins; the database refuses every admin read and action for them.
export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — MW Grow" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: async ({ context: { queryClient, user } }) => {
    const status = await queryClient.ensureQueryData(myStatusQuery(user.id));
    if (!status.isAdmin) throw redirect({ to: "/dashboard" });
  },
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.ensureQueryData(adminOverviewQuery()),
      queryClient.ensureQueryData(adminPaymentsQuery("pending")),
      queryClient.ensureQueryData(adminPaymentsQuery("decided")),
      queryClient.ensureQueryData(adminWithdrawalsQuery("pending")),
      queryClient.ensureQueryData(adminWithdrawalsQuery("decided")),
    ]),
  component: AdminPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function AdminPage() {
  const queryClient = useQueryClient();
  const { data: overview } = useSuspenseQuery(adminOverviewQuery());
  const { data: pending } = useSuspenseQuery(adminPaymentsQuery("pending"));
  const { data: decided } = useSuspenseQuery(adminPaymentsQuery("decided"));
  const { data: payouts } = useSuspenseQuery(adminWithdrawalsQuery("pending"));
  const { data: paidOut } = useSuspenseQuery(adminWithdrawalsQuery("decided"));
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [payoutId, setPayoutId] = useState<string | null>(null);
  const [payoutNote, setPayoutNote] = useState("");
  const [payoutRef, setPayoutRef] = useState("");
  const [credit, setCredit] = useState({ memberId: "", amount: "", note: "" });
  const review = pending.find((p) => p.id === reviewId) ?? null;
  const payout = payouts.find((p) => p.id === payoutId) ?? null;
  const refreshAll = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["admin"] }), queryClient.invalidateQueries({ queryKey: ["member"] })]);

  const decide = useMutation({
    mutationFn: async (input: { id: string; approve: boolean; note: string }) => {
      const { error } = await supabase.rpc("admin_decide_payment", { p_id: input.id, p_approve: input.approve, p_note: input.note });
      if (error) throw new Error(error.message);
      return input.approve;
    },
    onSuccess: async (approved) => {
      setReviewId(null);
      setNote("");
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["admin"] }), queryClient.invalidateQueries({ queryKey: ["member"] })]);
      toast.success(approved ? "Payment approved and credited" : "Payment rejected");
    },
    onError: (e) => toast.error(e.message),
  });

  const decideWithdrawal = useMutation({
    mutationFn: async (input: { id: string; approve: boolean }) => {
      const { error } = await supabase.rpc("admin_decide_withdrawal", {
        p_id: input.id,
        p_approve: input.approve,
        p_note: payoutNote,
        p_reference: payoutRef,
      });
      if (error) throw new Error(error.message);
      return input.approve;
    },
    onSuccess: async (approved) => {
      setPayoutId(null);
      setPayoutNote("");
      setPayoutRef("");
      await refreshAll();
      toast.success(approved ? "Withdrawal marked as paid" : "Withdrawal rejected and returned to the member's wallet");
    },
    onError: (e) => toast.error(e.message),
  });

  const addCredit = useMutation({
    mutationFn: async (input: { memberId: string; amount: number; note: string }) => {
      const { data, error } = await supabase.rpc("admin_credit_wallet", { p_member_id: input.memberId, p_amount: input.amount, p_note: input.note });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async (txn) => {
      setCredit({ memberId: "", amount: "", note: "" });
      await refreshAll();
      toast.success(`Added to the member's wallet (${txn})`);
    },
    onError: (e) => toast.error(e.message),
  });

  const onCredit = (e: FormEvent) => {
    e.preventDefault();
    addCredit.mutate({ memberId: credit.memberId, amount: Number(credit.amount), note: credit.note });
  };

  const cards = [
    { label: "Registered members", value: String(overview?.members ?? 0), icon: Users },
    { label: "Active members", value: String(overview?.active_members ?? 0), icon: BadgeCheck },
    { label: "Pending payments", value: String(overview?.pending_payments ?? 0), note: `${payouts.length} withdrawals waiting`, icon: Clock },
    { label: "Verified deposits", value: money(overview?.verified_deposits ?? 0), icon: Wallet },
    { label: "Short-Term principal", value: money(overview?.short_principal ?? 0), icon: TrendingUp },
    { label: "Long-Term principal", value: money(overview?.long_principal ?? 0), icon: Landmark },
  ];

  return (
    <>
      <PageHeader eyebrow="Admin" title="Payments and withdrawals" text="Approve a payment only after you have confirmed the money was received." />

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {cards.map((c) => (
          <StatCard key={c.label} {...c} />
        ))}
      </div>

      <section className={`${panel} mt-4`}>
        <h2 className="text-xl font-medium">Payments waiting for verification</h2>
        {pending.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No payments are waiting.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Request</th>
                  <th className={th}>Member</th>
                  <th className={th}>Type</th>
                  <th className={th}>Amount</th>
                  <th className={th}>Paid</th>
                  <th className={th}>UTR / hash</th>
                  <th className={th}>Submitted</th>
                  <th className={th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pending.map((p) => (
                  <tr key={p.id} className="border-b border-border align-top last:border-0">
                    <td className={`${td} font-medium`}>{p.txn_ref}</td>
                    <td className={td}>
                      {p.profiles.member_id}
                      <span className="block text-xs text-muted-foreground">{p.profiles.full_name}</span>
                    </td>
                    <td className={td}>
                      {kindLabel(p.kind)}
                      <span className="block text-xs text-muted-foreground">{accountLabel(p.account)}</span>
                    </td>
                    <td className={td}>{money(p.amount)}</td>
                    <td className={td}>
                      {p.paid_amount !== null ? paidMoney(p.paid_amount, p.paid_currency) : "—"}
                      <span className="block text-xs text-muted-foreground">{methodLabel(p.method)}</span>
                    </td>
                    <td className="max-w-[14rem] py-3.5 pr-4 break-all">{p.payment_reference}</td>
                    <td className={`${td} text-muted-foreground`}>{format(new Date(p.created_at), "d MMM yyyy")}</td>
                    <td className={td}>
                      <button type="button" onClick={() => setReviewId(p.id)} aria-label={`Review ${p.txn_ref}`} className={`${navyButton} h-9 px-4`}>
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={`${panel} mt-4`}>
        <h2 className="text-xl font-medium">Recently decided</h2>
        {decided.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Nothing has been decided yet.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Request</th>
                  <th className={th}>Member</th>
                  <th className={th}>Type</th>
                  <th className={th}>Amount</th>
                  <th className={th}>Decided</th>
                  <th className={th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {decided.map((p) => (
                  <tr key={p.id} className="border-b border-border last:border-0">
                    <td className={`${td} font-medium`}>{p.txn_ref}</td>
                    <td className={td}>{p.profiles.member_id}</td>
                    <td className={td}>{kindLabel(p.kind)}</td>
                    <td className={td}>{money(p.amount)}</td>
                    <td className={`${td} text-muted-foreground`}>{p.decided_at ? format(new Date(p.decided_at), "d MMM yyyy") : "—"}</td>
                    <td className={td}>
                      <StatusBadge status={p.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={`${panel} mt-4`}>
        <h2 className="text-xl font-medium">Withdrawals waiting for payment</h2>
        {payouts.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No withdrawals are waiting.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Request</th>
                  <th className={th}>Member</th>
                  <th className={th}>Amount</th>
                  <th className={th}>Charge</th>
                  <th className={th}>To send</th>
                  <th className={th}>Method</th>
                  <th className={th}>Requested</th>
                  <th className={th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((w) => (
                  <tr key={w.id} className="border-b border-border align-top last:border-0">
                    <td className={`${td} font-medium`}>{w.txn_ref}</td>
                    <td className={td}>
                      {w.profiles.member_id}
                      <span className="block text-xs text-muted-foreground">{w.profiles.full_name}</span>
                    </td>
                    <td className={td}>{money(w.amount)}</td>
                    <td className={td}>
                      {money(w.charge_amount)}
                      <span className="block text-xs text-muted-foreground">{w.charge_pct}%</span>
                    </td>
                    <td className={`${td} font-medium`}>{paidMoney(w.payout_amount, w.payout_currency)}</td>
                    <td className={td}>{methodLabel(w.method)}</td>
                    <td className={`${td} text-muted-foreground`}>{format(new Date(w.created_at), "d MMM yyyy")}</td>
                    <td className={td}>
                      <button type="button" onClick={() => setPayoutId(w.id)} aria-label={`Review ${w.txn_ref}`} className={`${navyButton} h-9 px-4`}>
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {paidOut.length > 0 && (
          <div className="mt-6 overflow-x-auto">
            <h3 className="text-sm font-medium">Recently decided withdrawals</h3>
            <table className="mt-3 w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Request</th>
                  <th className={th}>Member</th>
                  <th className={th}>Sent</th>
                  <th className={th}>Payout reference</th>
                  <th className={th}>Decided</th>
                  <th className={th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {paidOut.map((w) => (
                  <tr key={w.id} className="border-b border-border last:border-0">
                    <td className={`${td} font-medium`}>{w.txn_ref}</td>
                    <td className={td}>{w.profiles.member_id}</td>
                    <td className={td}>{paidMoney(w.payout_amount, w.payout_currency)}</td>
                    <td className="max-w-[14rem] py-3.5 pr-4 break-all">{w.payout_reference ?? "—"}</td>
                    <td className={`${td} text-muted-foreground`}>{w.decided_at ? format(new Date(w.decided_at), "d MMM yyyy") : "—"}</td>
                    <td className={td}>
                      <StatusBadge status={w.status} {...(w.status === "approved" ? { label: "Paid" } : {})} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={`${panel} mt-4`}>
        <h2 className="text-xl font-medium">Add income to a member's wallet</h2>
        <p className="mt-2 text-sm text-muted-foreground">Members can only withdraw what you add here. Each entry is recorded and cannot be edited afterwards.</p>
        <form onSubmit={onCredit} className="mt-5 grid gap-4 sm:grid-cols-[10rem_8rem_minmax(0,1fr)_auto] sm:items-end">
          <div>
            <label htmlFor="credit-member" className={authLabel}>
              Member ID
            </label>
            <input
              id="credit-member"
              required
              maxLength={12}
              value={credit.memberId}
              onChange={(e) => setCredit((c) => ({ ...c, memberId: e.target.value.toUpperCase() }))}
              placeholder="MW875623"
              className={authField}
            />
          </div>
          <div>
            <label htmlFor="credit-amount" className={authLabel}>
              Amount (USD)
            </label>
            <input
              id="credit-amount"
              required
              inputMode="decimal"
              value={credit.amount}
              onChange={(e) => setCredit((c) => ({ ...c, amount: e.target.value }))}
              className={authField}
            />
          </div>
          <div>
            <label htmlFor="credit-note" className={authLabel}>
              What is it for?
            </label>
            <input
              id="credit-note"
              required
              minLength={3}
              maxLength={300}
              value={credit.note}
              onChange={(e) => setCredit((c) => ({ ...c, note: e.target.value }))}
              placeholder="Monthly ROI, brokerage, reward…"
              className={authField}
            />
          </div>
          <button type="submit" disabled={addCredit.isPending} className={`${goldButton} h-12`}>
            {addCredit.isPending ? "Adding…" : "Add to wallet"}
          </button>
        </form>
      </section>

      <Dialog
        open={review !== null}
        onOpenChange={(open) => {
          if (!open) setReviewId(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Review payment {review?.txn_ref}</DialogTitle>
            <DialogDescription>Approving credits the member straight away and cannot be undone here.</DialogDescription>
          </DialogHeader>
          {review && (
            <>
              <dl className="grid gap-3 text-sm">
                {[
                  { label: "Member", value: `${review.profiles.member_id} — ${review.profiles.full_name}` },
                  { label: "Type", value: `${kindLabel(review.kind)} (${accountLabel(review.account)})` },
                  { label: "Credit", value: money(review.amount) },
                  {
                    label: "Paid",
                    value:
                      review.paid_amount !== null
                        ? `${paidMoney(review.paid_amount, review.paid_currency)} by ${methodLabel(review.method)}${review.paid_currency === "INR" ? ` (at $1 = ₹${review.usd_inr_rate})` : ""}`
                        : "—",
                  },
                  { label: review.method === "crypto" ? "Hash" : "UTR", value: review.payment_reference },
                ].map((d) => (
                  <div key={d.label} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3">
                    <dt className="text-muted-foreground">{d.label}</dt>
                    <dd className="font-medium break-all">{d.value}</dd>
                  </div>
                ))}
              </dl>
              <div>
                <label htmlFor="admin-note" className={authLabel}>
                  Note to the member (optional)
                </label>
                <input id="admin-note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={authField} />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={decide.isPending}
                  onClick={() => decide.mutate({ id: review.id, approve: false, note })}
                  className="inline-flex h-11 items-center justify-center rounded-full border border-destructive px-6 text-sm font-medium text-destructive disabled:opacity-60"
                >
                  Reject
                </button>
                <button type="button" disabled={decide.isPending} onClick={() => decide.mutate({ id: review.id, approve: true, note })} className={goldButton}>
                  Approve payment
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={payout !== null}
        onOpenChange={(open) => {
          if (!open) setPayoutId(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Review withdrawal {payout?.txn_ref}</DialogTitle>
            <DialogDescription>Send the money first, then enter its UTR or hash and mark it as paid. Rejecting returns the amount to the member's wallet.</DialogDescription>
          </DialogHeader>
          {payout && (
            <>
              <dl className="grid gap-3 text-sm">
                {[
                  { label: "Member", value: `${payout.profiles.member_id} — ${payout.profiles.full_name}` },
                  { label: "Requested", value: money(payout.amount) },
                  { label: "Charge", value: `${money(payout.charge_amount)} (${payout.charge_pct}%)` },
                  {
                    label: "To send",
                    value: `${paidMoney(payout.payout_amount, payout.payout_currency)} by ${methodLabel(payout.method)}${payout.payout_currency === "INR" ? ` (${money(payout.net_amount)} at $1 = ₹${payout.usd_inr_rate})` : ""}`,
                  },
                  { label: "Send to", value: payout.payout_details },
                ].map((d) => (
                  <div key={d.label} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3">
                    <dt className="text-muted-foreground">{d.label}</dt>
                    <dd className="font-medium break-words whitespace-pre-line">{d.value}</dd>
                  </div>
                ))}
              </dl>
              <div>
                <label htmlFor="payout-ref" className={authLabel}>
                  UTR or hash of the payment you sent
                </label>
                <input id="payout-ref" maxLength={100} value={payoutRef} onChange={(e) => setPayoutRef(e.target.value)} className={authField} />
              </div>
              <div>
                <label htmlFor="payout-note" className={authLabel}>
                  Note to the member (optional)
                </label>
                <input id="payout-note" maxLength={500} value={payoutNote} onChange={(e) => setPayoutNote(e.target.value)} className={authField} />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={decideWithdrawal.isPending}
                  onClick={() => decideWithdrawal.mutate({ id: payout.id, approve: false })}
                  className="inline-flex h-11 items-center justify-center rounded-full border border-destructive px-6 text-sm font-medium text-destructive disabled:opacity-60"
                >
                  Reject
                </button>
                <button
                  type="button"
                  disabled={decideWithdrawal.isPending || payoutRef.trim().length < 4}
                  onClick={() => decideWithdrawal.mutate({ id: payout.id, approve: true })}
                  className={goldButton}
                >
                  Mark as paid
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
