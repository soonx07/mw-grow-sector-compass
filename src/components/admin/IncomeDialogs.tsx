import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { authField, authLabel } from "@/components/member/AuthShell";
import { goldButton } from "@/components/member/ui";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { releaseBreakdown } from "@/lib/income";
import type { LedgerRow } from "@/lib/income.queries";
import { money } from "@/lib/plan";

const cancelButton = "inline-flex h-11 items-center rounded-full border border-border px-6 text-sm font-medium";

function PinField({ pin, setPin }: { pin: string; setPin: (v: string) => void }) {
  return (
    <div>
      <label htmlFor="income-pin" className={authLabel}>
        Action password
      </label>
      <input id="income-pin" type="password" inputMode="numeric" autoComplete="one-time-code" value={pin} onChange={(e) => setPin(e.target.value)} className={authField} />
    </div>
  );
}

export type PinAction = { title: string; text: string; submit: string; run: (pin: string) => Promise<string> };

/** Asks for the action password before a closing is run or its settings are saved. */
export function PinActionDialog({ action, onClose }: { action: PinAction | null; onClose: () => void }) {
  return (
    <Dialog open={action !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">{action && <PinForm key={action.title} action={action} onClose={onClose} />}</DialogContent>
    </Dialog>
  );
}

function PinForm({ action, onClose }: { action: PinAction; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string>();
  const run = useMutation({
    mutationFn: () => action.run(pin),
    onSuccess: async (message) => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      toast.success(message);
      onClose();
    },
    onError: (e) => setError(e.message),
  });
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (pin === "") return setError("Enter the action password");
    setError(undefined);
    run.mutate();
  };
  return (
    <form onSubmit={onSubmit} noValidate>
      <DialogHeader>
        <DialogTitle className="text-xl font-medium">{action.title}</DialogTitle>
        <DialogDescription>{action.text}</DialogDescription>
      </DialogHeader>
      <div className="mt-5">
        <PinField pin={pin} setPin={setPin} />
      </div>
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onClose} className={cancelButton}>
          Cancel
        </button>
        <button type="submit" disabled={run.isPending} className={goldButton}>
          {run.isPending ? "Working…" : action.submit}
        </button>
      </div>
    </form>
  );
}

/** A pending claim opened by the admin: the figures, the two payment options, release or reject. */
export function ReleaseDialog({ row, onClose }: { row: LedgerRow | null; onClose: () => void }) {
  return (
    <Dialog open={row !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">{row && <ReleaseForm key={row.id} row={row} onClose={onClose} />}</DialogContent>
    </Dialog>
  );
}

function Line({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="min-w-0 text-right font-medium break-words">{children}</dd>
    </div>
  );
}

function ReleaseForm({ row, onClose }: { row: LedgerRow; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"full" | "deduct">(row.default_deduction_pct > 0 ? "deduct" : "full");
  const [percent, setPercent] = useState(row.default_deduction_pct > 0 ? String(row.default_deduction_pct) : "");
  const [note, setNote] = useState("");
  const [pin, setPin] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [error, setError] = useState<string>();

  const pct = mode === "deduct" ? Number(percent) : 0;
  const validPct = mode === "full" || (Number.isFinite(pct) && pct > 0 && pct < 100 && Math.round(pct * 100) === pct * 100);
  const { deduction, net } = releaseBreakdown(row.total_amount, validPct ? pct : 0);

  const run = useMutation({
    mutationFn: async () => {
      if (rejecting) {
        const { error: failed } = await supabase.rpc("admin_reject_income", { p_claim_id: row.id, p_note: note, p_pin: pin });
        if (failed) throw new Error(failed.message);
        return `Claim ${row.claim_ref} rejected`;
      }
      const { data, error: failed } = await supabase.rpc("admin_release_income", { p_claim_id: row.id, p_deduct: mode === "deduct", p_pct: pct, p_note: note, p_pin: pin });
      if (failed) throw new Error(failed.message);
      return `${money(net)} credited to ${row.member_id}. Transaction ${data}`;
    },
    onSuccess: async (message) => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      toast.success(message);
      onClose();
    },
    onError: (e) => setError(e.message),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const problem = rejecting
      ? note.trim().length < 3
        ? "Write why this claim is rejected"
        : null
      : !validPct
        ? "Enter a deduction above 0 and below 100 percent"
        : net <= 0
          ? "Nothing would be left to pay after this deduction"
          : null;
    if (problem ?? (pin === "" ? "Enter the action password" : null)) return setError(problem ?? "Enter the action password");
    setError(undefined);
    run.mutate();
  };

  const option = (value: "full" | "deduct", title: string) => (
    <label className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 text-sm ${mode === value ? "border-accent bg-accent/10" : "border-border"}`}>
      <input type="radio" name="pay-mode" value={value} checked={mode === value} onChange={() => setMode(value)} className="size-4 accent-[var(--accent)]" />
      <span className="font-medium">{title}</span>
    </label>
  );

  return (
    <form onSubmit={onSubmit} noValidate>
      <DialogHeader>
        <DialogTitle className="text-xl font-medium">{rejecting ? "Reject claim" : "Release payment"}</DialogTitle>
        <DialogDescription>
          Claim {row.claim_ref} · {row.closing_ref}
        </DialogDescription>
      </DialogHeader>
      <dl className="mt-4 divide-y divide-border rounded-2xl bg-card px-4 py-1 text-sm">
        <Line name="User ID">{row.member_id}</Line>
        <Line name="Username">{row.full_name}</Line>
        <Line name="Income type">{row.type_name}</Line>
        <Line name="Closing period">{row.period_label}</Line>
        <Line name="Total earnings">{money(row.total_amount)}</Line>
        {!rejecting && (
          <>
            <Line name="Deduction percentage">{validPct ? `${pct}%` : "—"}</Line>
            <Line name="Deduction amount">{money(deduction)}</Line>
            <Line name="Net payable">
              <span className="text-base">{money(net)}</span>
            </Line>
          </>
        )}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">{row.description}</p>

      <div className="mt-5 grid gap-4">
        {!rejecting && (
          <fieldset className="grid gap-2">
            <legend className={authLabel}>Payment option</legend>
            {option("full", "Pay full amount")}
            {option("deduct", "Pay after deduction (%)")}
            {mode === "deduct" && (
              <div className="mt-1">
                <label htmlFor="income-pct" className={authLabel}>
                  Deduction (%)
                </label>
                <input id="income-pct" inputMode="decimal" value={percent} onChange={(e) => setPercent(e.target.value)} className={authField} />
              </div>
            )}
          </fieldset>
        )}
        <div>
          <label htmlFor="income-note" className={authLabel}>
            {rejecting ? "Reason for rejecting" : "Note (optional)"}
          </label>
          <input id="income-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className={authField} />
        </div>
        <PinField pin={pin} setPin={setPin} />
      </div>
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setRejecting(!rejecting);
            setError(undefined);
          }}
          className="text-sm font-medium text-destructive underline"
        >
          {rejecting ? "Back to release payment" : "Reject this claim instead"}
        </button>
        <div className="flex gap-3">
          <button type="button" onClick={onClose} className={cancelButton}>
            Cancel
          </button>
          <button type="submit" disabled={run.isPending} className={goldButton}>
            {run.isPending ? "Working…" : rejecting ? "Reject claim" : "Release Payment"}
          </button>
        </div>
      </div>
    </form>
  );
}
