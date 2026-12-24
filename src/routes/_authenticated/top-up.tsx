import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { authField, authLabel, FieldError } from "@/components/member/AuthShell";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { goldButton, PageHeader, panel, PaymentInstructions } from "@/components/member/ui";
import { supabase } from "@/integrations/supabase/client";
import { money, topupError } from "@/lib/plan";
import { myStatusQuery, planSettingsQuery } from "@/lib/plan.queries";

export const Route = createFileRoute("/_authenticated/top-up")({
  head: () => ({ meta: [{ title: "Top-Up — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context: { queryClient, user } }) =>
    Promise.all([queryClient.ensureQueryData(myStatusQuery(user.id)), queryClient.ensureQueryData(planSettingsQuery())]),
  component: TopUpPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

const ACCOUNTS = [
  { value: "short", label: "Short-Term Shareholding" },
  { value: "long", label: "Long-Term Shareholding" },
] as const;

function TopUpPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: status } = useSuspenseQuery(myStatusQuery(user.id));
  const { data: settings } = useSuspenseQuery(planSettingsQuery());
  const [amount, setAmount] = useState("");
  const [account, setAccount] = useState<"short" | "long">("short");
  const [reference, setReference] = useState("");
  const [amountError, setAmountError] = useState<string>();

  const submit = useMutation({
    mutationFn: async (input: { amount: number; account: string; reference: string }) => {
      const { data, error } = await supabase.rpc("submit_topup", {
        p_amount: input.amount,
        p_account: input.account,
        p_reference: input.reference,
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async (txn) => {
      await queryClient.invalidateQueries({ queryKey: ["member", user.id] });
      toast.success(`Top-up ${txn} submitted for verification`);
      await navigate({ to: "/transactions" });
    },
    onError: (e) => toast.error(e.message),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    const problem = amount.trim() === "" ? "Enter an amount" : topupError(value, settings.topup_min, settings.topup_step);
    if (problem) {
      setAmountError(problem);
      return;
    }
    setAmountError(undefined);
    submit.mutate({ amount: value, account, reference });
  };

  return (
    <>
      <PageHeader
        eyebrow="Top-up"
        title="Add funds to your investment"
        text={`Minimum ${money(settings.topup_min)}, in multiples of ${money(settings.topup_step)}. Each top-up is recorded separately once your payment is verified.`}
      />

      {status.activatedAt === null ? (
        <section className={`${panel} mt-6`}>
          <h2 className="text-xl font-medium">Activate your membership first</h2>
          <p className="mt-2 text-sm text-muted-foreground">Top-ups open as soon as your activation payment is verified.</p>
          <Link to="/membership" className={`${goldButton} mt-6`}>
            Go to membership
          </Link>
        </section>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
          <form onSubmit={onSubmit} noValidate className={`${panel} grid gap-5`}>
            <div>
              <label htmlFor="topup-amount" className={authLabel}>
                Amount (USD)
              </label>
              <input
                id="topup-amount"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="100"
                aria-invalid={amountError ? true : undefined}
                aria-describedby="topup-amount-error"
                className={authField}
              />
              <FieldError id="topup-amount-error" message={amountError} />
            </div>
            <fieldset>
              <legend className={authLabel}>Add to</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {ACCOUNTS.map((a) => (
                  <label
                    key={a.value}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border border-input p-4 text-sm font-medium has-checked:border-gold-deep has-checked:bg-gold/15"
                  >
                    <input
                      type="radio"
                      name="account"
                      value={a.value}
                      checked={account === a.value}
                      onChange={() => setAccount(a.value)}
                      className="size-4 accent-(--navy)"
                    />
                    {a.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="topup-ref" className={authLabel}>
                Payment reference
              </label>
              <input
                id="topup-ref"
                required
                minLength={4}
                maxLength={100}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Transaction ID or UTR from your payment"
                className={authField}
              />
            </div>
            <button type="submit" disabled={submit.isPending || reference.trim().length < 4} className={goldButton}>
              {submit.isPending ? "Submitting…" : "Submit top-up for verification"}
            </button>
          </form>
          <div className="grid content-start gap-4">
            <PaymentInstructions text={settings.payment_instructions} />
            <p className="text-sm text-muted-foreground">
              Pay first, then enter the reference from your payment. Your balance changes only after our team verifies it.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
