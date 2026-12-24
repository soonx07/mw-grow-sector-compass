import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { authField, authLabel, FieldError } from "@/components/member/AuthShell";
import { goldButton } from "@/components/member/ui";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { depositUsd, methodCurrency, methodLabel, money, paidMoney, PAY_METHODS, rupees, topupError, usdToPaid, type PayMethod } from "@/lib/plan";
import { paymentMethodsQuery, planSettingsQuery } from "@/lib/plan.queries";

export const PAY_TO_LABEL: Record<PayMethod, string> = { bank: "Account number", upi: "UPI ID", crypto: "Wallet address" };
const REFERENCE_LABEL: Record<PayMethod, string> = { bank: "UTR number", upi: "UTR number", crypto: "Transaction hash" };
const ACCOUNTS = [
  { value: "short", label: "Short-Term Shareholding" },
  { value: "long", label: "Long-Term Shareholding" },
] as const;

/** Bank / UPI / Crypto tabs: shows where to pay, then takes the amount paid and its UTR or hash. */
export function DepositForm({ kind, userId, onDone }: { kind: "activation" | "topup"; userId: string; onDone?: (txn: string) => void | Promise<void> }) {
  const queryClient = useQueryClient();
  const { data: settings } = useSuspenseQuery(planSettingsQuery());
  const { data: methods } = useSuspenseQuery(paymentMethodsQuery());
  const [method, setMethod] = useState<PayMethod>("bank");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [account, setAccount] = useState<"short" | "long">("short");
  const [amountError, setAmountError] = useState<string>();

  const rate = settings.usd_inr_rate;
  const inRupees = methodCurrency(method) === "INR";
  const paid = Number(amount);
  const usd = amount.trim() !== "" && Number.isFinite(paid) && paid > 0 ? depositUsd(method, paid, rate) : null;
  const current = methods.find((m) => m.method === method);
  const available = current !== undefined && current.enabled && current.pay_to.trim() !== "";
  const due = usdToPaid(method, settings.activation_amount, rate);

  const submit = useMutation({
    mutationFn: async (input: { paid: number }) => {
      const { data, error } = await supabase.rpc("submit_deposit", {
        p_kind: kind,
        p_method: method,
        p_paid_amount: input.paid,
        p_reference: reference.trim(),
        ...(kind === "topup" ? { p_account: account } : {}),
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async (txn) => {
      setAmount("");
      setReference("");
      await queryClient.invalidateQueries({ queryKey: ["member", userId] });
      toast.success(`Payment ${txn} submitted for verification`);
      await onDone?.(txn);
    },
    onError: (e) => toast.error(e.message),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    let problem: string | null = null;
    if (usd === null) problem = "Enter the amount you paid";
    else if (kind === "activation") {
      if (usd !== settings.activation_amount) problem = `The activation payment is ${paidMoney(due, methodCurrency(method))}`;
    } else {
      problem = topupError(usd, settings.topup_min, settings.topup_step);
      if (problem && inRupees) problem += ` (${rupees(usdToPaid(method, settings.topup_step, rate))})`;
    }
    if (problem) {
      setAmountError(problem);
      return;
    }
    setAmountError(undefined);
    submit.mutate({ paid });
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied");
    } catch {
      toast.error("Could not copy. Please copy it by hand.");
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      <Tabs
        value={method}
        onValueChange={(v) => {
          setMethod(v as PayMethod);
          setAmountError(undefined);
        }}
      >
        <TabsList aria-label="Payment method" className="grid h-11 w-full grid-cols-3 rounded-full bg-card p-1">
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
        {PAY_METHODS.map((m) => {
          const info = methods.find((x) => x.method === m);
          const ready = info !== undefined && info.enabled && info.pay_to.trim() !== "";
          return (
            <TabsContent key={m} value={m} className="mt-4">
              <div className="rounded-2xl border border-border bg-card p-4">
                {!ready || !info ? (
                  <p className="text-sm text-foreground/80">
                    {methodLabel(m)} payment details have not been published yet. Please choose another method or ask the company.
                  </p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                    <div className="min-w-0">
                      <p className="text-[11px] tracking-[0.06em] text-muted-foreground uppercase">{PAY_TO_LABEL[m]}</p>
                      <div className="mt-1 flex items-start gap-2">
                        <p className="min-w-0 text-base font-medium break-all">{info.pay_to}</p>
                        <button
                          type="button"
                          onClick={() => void copy(info.pay_to)}
                          aria-label={`Copy ${PAY_TO_LABEL[m]}`}
                          className="grid size-8 shrink-0 place-items-center rounded-full bg-background text-purple"
                        >
                          <Copy className="size-4" />
                        </button>
                      </div>
                      {info.details.trim() !== "" && <p className="mt-3 text-sm leading-relaxed break-words whitespace-pre-line text-foreground/80">{info.details}</p>}
                    </div>
                    {info.qrUrl && (
                      <img
                        src={info.qrUrl}
                        alt={`${methodLabel(m)} scanner code`}
                        width={160}
                        height={160}
                        className="size-40 rounded-xl border border-border bg-white object-contain"
                      />
                    )}
                  </div>
                )}
              </div>
            </TabsContent>
          );
        })}
      </Tabs>

      {kind === "activation" && (
        <p className="text-sm text-foreground/80">
          Pay exactly <strong className="font-medium">{paidMoney(due, methodCurrency(method))}</strong>
          {inRupees ? ` (${money(settings.activation_amount)} at $1 = ${rupees(rate)})` : ""}, then fill in the details below.
        </p>
      )}

      {kind === "topup" && (
        <fieldset>
          <legend className={authLabel}>Add to</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {ACCOUNTS.map((a) => (
              <label
                key={a.value}
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-input p-3 text-sm font-medium has-checked:border-gold-deep has-checked:bg-gold/15"
              >
                <input type="radio" name="account" value={a.value} checked={account === a.value} onChange={() => setAccount(a.value)} className="size-4 accent-(--navy)" />
                {a.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="deposit-amount" className={authLabel}>
            Amount paid ({inRupees ? "₹" : "USD"})
          </label>
          <input
            id="deposit-amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={kind === "activation" ? String(due) : String(usdToPaid(method, settings.topup_min, rate))}
            aria-invalid={amountError ? true : undefined}
            aria-describedby="deposit-amount-error deposit-amount-note"
            className={authField}
          />
          <FieldError id="deposit-amount-error" message={amountError} />
          <p id="deposit-amount-note" className="mt-1.5 text-[13px] text-muted-foreground">
            {inRupees
              ? usd !== null
                ? `${rupees(paid)} = ${money(usd)} at $1 = ${rupees(rate)}`
                : `$1 = ${rupees(rate)}`
              : "Crypto amounts are counted in US dollars."}
          </p>
        </div>
        <div>
          <label htmlFor="deposit-reference" className={authLabel}>
            {REFERENCE_LABEL[method]}
          </label>
          <input
            id="deposit-reference"
            required
            minLength={4}
            maxLength={100}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder={method === "crypto" ? "Hash of your transfer" : "UTR from your payment"}
            className={authField}
          />
        </div>
      </div>

      <button type="submit" disabled={submit.isPending || !available || reference.trim().length < 4} className={goldButton}>
        {submit.isPending ? "Submitting…" : "Submit for verification"}
      </button>
      <p className="text-[13px] text-muted-foreground">Pay first, then submit. Nothing is credited until our team verifies your payment.</p>
    </form>
  );
}
