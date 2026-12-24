import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { format } from "date-fns";
import { BadgeCheck, Clock, Landmark, TrendingUp, Users, Wallet } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { authField, authLabel } from "@/components/member/AuthShell";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { accountLabel, goldButton, kindLabel, navyButton, PageHeader, panel, StatCard, StatusBadge, td, th, theadRow } from "@/components/member/ui";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/plan";
import { adminOverviewQuery, adminPaymentsQuery, myStatusQuery, planSettingsQuery } from "@/lib/plan.queries";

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
      queryClient.ensureQueryData(planSettingsQuery()),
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
  const { data: settings } = useSuspenseQuery(planSettingsQuery());
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [instructions, setInstructions] = useState(settings.payment_instructions);
  const review = pending.find((p) => p.id === reviewId) ?? null;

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

  const saveInstructions = useMutation({
    mutationFn: async (text: string) => {
      const { data, error } = await supabase
        .from("plan_settings")
        .update({ payment_instructions: text.trim(), updated_at: new Date().toISOString() })
        .eq("id", true)
        .select("id");
      if (error) throw new Error(error.message);
      if (data.length === 0) throw new Error("Only an admin can change this");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["plan", "settings"] });
      toast.success("Payment instructions saved");
    },
    onError: (e) => toast.error(e.message),
  });

  const cards = [
    { label: "Registered members", value: String(overview?.members ?? 0), icon: Users },
    { label: "Active members", value: String(overview?.active_members ?? 0), icon: BadgeCheck },
    { label: "Pending payments", value: String(overview?.pending_payments ?? 0), icon: Clock },
    { label: "Verified deposits", value: money(overview?.verified_deposits ?? 0), icon: Wallet },
    { label: "Short-Term principal", value: money(overview?.short_principal ?? 0), icon: TrendingUp },
    { label: "Long-Term principal", value: money(overview?.long_principal ?? 0), icon: Landmark },
  ];

  return (
    <>
      <PageHeader eyebrow="Admin" title="Payments and members" text="Approve a payment only after you have confirmed the money was received." />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Request</th>
                  <th className={th}>Member</th>
                  <th className={th}>Type</th>
                  <th className={th}>Amount</th>
                  <th className={th}>Member's reference</th>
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
                    <td className="max-w-[14rem] py-3.5 pr-4 break-words">{p.payment_reference}</td>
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
        <h2 className="text-xl font-medium">Payment instructions for members</h2>
        <p className="mt-2 text-sm text-muted-foreground">Shown on the activation and top-up pages: where and how members should send their payment.</p>
        <label htmlFor="pay-instructions" className="sr-only">
          Payment instructions
        </label>
        <textarea
          id="pay-instructions"
          rows={5}
          maxLength={2000}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          className={`${authField} mt-5 h-auto py-3`}
        />
        <button type="button" disabled={saveInstructions.isPending} onClick={() => saveInstructions.mutate(instructions)} className={`${goldButton} mt-4`}>
          {saveInstructions.isPending ? "Saving…" : "Save instructions"}
        </button>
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
                  { label: "Amount", value: money(review.amount) },
                  { label: "Reference", value: review.payment_reference },
                ].map((d) => (
                  <div key={d.label} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3">
                    <dt className="text-muted-foreground">{d.label}</dt>
                    <dd className="font-medium break-words">{d.value}</dd>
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
    </>
  );
}
