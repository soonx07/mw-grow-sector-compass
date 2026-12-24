import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { CircleCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { authField, authLabel } from "@/components/member/AuthShell";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { goldButton, navyButton, PageHeader, panel, PaymentInstructions, StatusBadge } from "@/components/member/ui";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { myProfileQuery, mySponsorQuery } from "@/lib/member.queries";
import { money } from "@/lib/plan";
import { myInvestmentsQuery, myPaymentsQuery, myStatusQuery, planSettingsQuery } from "@/lib/plan.queries";

export const Route = createFileRoute("/_authenticated/membership")({
  head: () => ({ meta: [{ title: "Membership — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context: { queryClient, user } }) =>
    Promise.all([
      queryClient.ensureQueryData(myProfileQuery(user.id)),
      queryClient.ensureQueryData(mySponsorQuery(user.id)),
      queryClient.ensureQueryData(myStatusQuery(user.id)),
      queryClient.ensureQueryData(myPaymentsQuery(user.id)),
      queryClient.ensureQueryData(myInvestmentsQuery(user.id)),
      queryClient.ensureQueryData(planSettingsQuery()),
    ]),
  component: MembershipPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function MembershipPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: profile } = useSuspenseQuery(myProfileQuery(user.id));
  const { data: sponsor } = useSuspenseQuery(mySponsorQuery(user.id));
  const { data: status } = useSuspenseQuery(myStatusQuery(user.id));
  const { data: payments } = useSuspenseQuery(myPaymentsQuery(user.id));
  const { data: inv } = useSuspenseQuery(myInvestmentsQuery(user.id));
  const { data: settings } = useSuspenseQuery(planSettingsQuery());
  const [reference, setReference] = useState("");
  const [popup, setPopup] = useState(false);

  const activations = payments.filter((p) => p.kind === "activation");
  const pending = activations.find((p) => p.status === "pending");
  const approved = activations.find((p) => p.status === "approved");
  const lastRejected = activations[0]?.status === "rejected" ? activations[0] : undefined;
  const active = status.activatedAt !== null;
  const seenKey = `mw-activation-seen-${user.id}`;

  // Show the confirmation once, the first time the member sees their verified activation.
  useEffect(() => {
    if (active && window.localStorage.getItem(seenKey) === null) {
      setPopup(true);
      window.localStorage.setItem(seenKey, "1");
    }
  }, [active, seenKey]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["member", user.id] });

  const submit = useMutation({
    mutationFn: async (ref: string) => {
      const { data, error } = await supabase.rpc("submit_activation", { p_reference: ref });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async (txn) => {
      setReference("");
      await refresh();
      toast.success(`Payment ${txn} submitted for verification`);
    },
    onError: (e) => toast.error(e.message),
  });

  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("cancel_payment", { p_id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Payment request cancelled");
    },
    onError: (e) => toast.error(e.message),
  });

  if (!profile) return <MemberNotFound />;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit.mutate(reference);
  };

  const split = [
    { label: "Membership amount", value: money(settings.activation_amount) },
    { label: "Short-Term allocation", value: money(settings.activation_short) },
    { label: "Long-Term allocation", value: money(settings.activation_long) },
  ];
  const activationShort = inv.rows.find((r) => r.source === "activation" && r.account === "short")?.amount ?? 0;
  const activationLong = inv.rows.find((r) => r.source === "activation" && r.account === "long")?.amount ?? 0;
  const confirmation = [
    { label: "Membership amount", value: money(approved?.amount ?? activationShort + activationLong) },
    { label: "Short-Term allocation", value: money(activationShort) },
    { label: "Long-Term allocation", value: money(activationLong) },
    { label: "Membership ID", value: profile.member_id },
    { label: "Sponsor ID", value: sponsor?.member_id ?? "—" },
    { label: "Activation date", value: status.activatedAt ? format(new Date(status.activatedAt), "d MMM yyyy") : "—" },
    { label: "Transaction reference", value: approved?.txn_ref ?? "—" },
  ];
  const details = (
    <dl className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2">
      {confirmation.map((d) => (
        <div key={d.label} className="bg-card p-4">
          <dt className="text-[11px] tracking-[0.06em] text-muted-foreground uppercase">{d.label}</dt>
          <dd className="mt-1 text-base font-medium break-words">{d.value}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <>
      <PageHeader
        eyebrow="Membership"
        title={active ? "Your membership is active" : "Activate your membership"}
        action={<StatusBadge status={active ? "active" : pending ? "pending" : "inactive"} label={active ? "Active" : pending ? "Waiting for verification" : "Not active"} />}
      />

      {active ? (
        <section className={`${panel} mt-6`}>
          <div className="flex items-center gap-3">
            <CircleCheck className="size-6 text-blue" />
            <h2 className="text-xl font-medium">Membership Activated Successfully</h2>
          </div>
          <div className="mt-6">{details}</div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/top-up" className={goldButton}>
              Add a top-up
            </Link>
            <Link to="/investments" className={navyButton}>
              View investments
            </Link>
          </div>
        </section>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.1fr]">
          <section className="rounded-[22px] bg-primary p-6 text-primary-foreground md:p-8">
            <h2 className="text-xl font-medium">Activation breakdown</h2>
            <dl className="mt-5 grid gap-3">
              {split.map((s, i) => (
                <div key={s.label} className={`flex items-center justify-between gap-4 ${i === 0 ? "border-b border-cream/15 pb-3 text-lg font-medium" : "text-sm text-cream/85"}`}>
                  <dt>{s.label}</dt>
                  <dd className="font-medium">{s.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-sm text-cream/75">
              Your membership becomes active only after our team verifies your payment. Nothing is credited before that.
            </p>
          </section>

          <section className={panel}>
            {pending ? (
              <>
                <h2 className="text-xl font-medium">Payment waiting for verification</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  We received your payment reference and will activate your membership once it is verified.
                </p>
                <dl className="mt-5 grid gap-3 text-sm">
                  {[
                    { label: "Request", value: pending.txn_ref },
                    { label: "Amount", value: money(pending.amount) },
                    { label: "Your reference", value: pending.payment_reference },
                    { label: "Submitted", value: format(new Date(pending.created_at), "d MMM yyyy, h:mm a") },
                  ].map((d) => (
                    <div key={d.label} className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3">
                      <dt className="text-muted-foreground">{d.label}</dt>
                      <dd className="font-medium break-words">{d.value}</dd>
                    </div>
                  ))}
                </dl>
                <button
                  type="button"
                  disabled={cancel.isPending}
                  onClick={() => cancel.mutate(pending.id)}
                  className="mt-6 text-sm font-medium text-destructive underline-offset-4 hover:underline disabled:opacity-60"
                >
                  Cancel this request
                </button>
              </>
            ) : (
              <form onSubmit={onSubmit} className="grid gap-5">
                <h2 className="text-xl font-medium">Pay {money(settings.activation_amount)} and submit your reference</h2>
                {lastRejected && (
                  <p role="alert" className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
                    Your last payment ({lastRejected.txn_ref}) was not verified{lastRejected.admin_note ? `: ${lastRejected.admin_note}` : "."} Please
                    submit a new reference.
                  </p>
                )}
                <PaymentInstructions text={settings.payment_instructions} />
                <div>
                  <label htmlFor="activation-ref" className={authLabel}>
                    Payment reference
                  </label>
                  <input
                    id="activation-ref"
                    required
                    minLength={4}
                    maxLength={100}
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="Transaction ID or UTR from your payment"
                    className={authField}
                  />
                </div>
                <button type="submit" disabled={submit.isPending} className={goldButton}>
                  {submit.isPending ? "Submitting…" : "Submit for verification"}
                </button>
              </form>
            )}
          </section>
        </div>
      )}

      <Dialog open={popup} onOpenChange={setPopup}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <CircleCheck className="size-5 text-blue" /> Membership Activated Successfully
            </DialogTitle>
            <DialogDescription>Your payment was verified and your two accounts are open.</DialogDescription>
          </DialogHeader>
          {details}
        </DialogContent>
      </Dialog>
    </>
  );
}
