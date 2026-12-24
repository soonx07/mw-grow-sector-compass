import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { authField, authLabel } from "@/components/member/AuthShell";
import { PAY_TO_LABEL } from "@/components/member/DepositForm";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { goldButton, PageHeader, panel } from "@/components/member/ui";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { methodLabel, PAY_METHODS, type PayMethod } from "@/lib/plan";
import { myStatusQuery, paymentMethodsQuery, planSettingsQuery } from "@/lib/plan.queries";

// The redirect only tidies the screen for non-admins; the database refuses every change from them.
export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — MW Grow" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: async ({ context: { queryClient, user } }) => {
    const status = await queryClient.ensureQueryData(myStatusQuery(user.id));
    if (!status.isAdmin) throw redirect({ to: "/dashboard" });
  },
  loader: ({ context: { queryClient } }) =>
    Promise.all([queryClient.ensureQueryData(planSettingsQuery()), queryClient.ensureQueryData(paymentMethodsQuery())]),
  component: SettingsPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

const DETAILS_LABEL: Record<PayMethod, string> = {
  bank: "Account name, bank name and IFSC",
  upi: "Name shown on the UPI ID",
  crypto: "Coin and network (for example USDT TRC20)",
};
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const PHOTO_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

function SettingsPage() {
  const queryClient = useQueryClient();
  const { data: settings } = useSuspenseQuery(planSettingsQuery());
  const { data: methods } = useSuspenseQuery(paymentMethodsQuery());
  const [rate, setRate] = useState(String(settings.usd_inr_rate));
  const [charge, setCharge] = useState(String(settings.withdrawal_charge_pct));
  const [open, setOpen] = useState(settings.payouts_live);

  const saveRates = useMutation({
    mutationFn: async (input: { rate: number; charge: number; open: boolean }) => {
      if (!Number.isFinite(input.rate) || input.rate <= 0) throw new Error("Enter the rupee value of one dollar");
      if (!Number.isFinite(input.charge) || input.charge < 0 || input.charge >= 100) throw new Error("The withdrawal charge must be from 0 to under 100 percent");
      const { data, error } = await supabase
        .from("plan_settings")
        .update({ usd_inr_rate: input.rate, withdrawal_charge_pct: input.charge, payouts_live: input.open, updated_at: new Date().toISOString() })
        .eq("id", true)
        .select("id");
      if (error) throw new Error(error.message);
      if (data.length === 0) throw new Error("Only an admin can change this");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["plan", "settings"] });
      toast.success("Settings saved");
    },
    onError: (e) => toast.error(e.message),
  });

  const onRates = (e: FormEvent) => {
    e.preventDefault();
    saveRates.mutate({ rate: Number(rate), charge: Number(charge), open });
  };

  return (
    <>
      <PageHeader eyebrow="Admin" title="Settings" text="Dollar rate, withdrawal charge, and where members send their Bank, UPI and Crypto payments." />

      <form onSubmit={onRates} className={`${panel} mt-6`}>
        <h2 className="text-xl font-medium">Rate and withdrawals</h2>
        <p className="mt-2 text-sm text-muted-foreground">New requests use these values. Requests already submitted keep the rate and charge they were made with.</p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="set-rate" className={authLabel}>
              Dollar rate (₹ for $1)
            </label>
            <input id="set-rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} className={authField} />
          </div>
          <div>
            <label htmlFor="set-charge" className={authLabel}>
              Withdrawal deduction charge (%)
            </label>
            <input id="set-charge" inputMode="decimal" value={charge} onChange={(e) => setCharge(e.target.value)} className={authField} />
          </div>
        </div>
        <div className="mt-5 flex items-center gap-3">
          <Switch id="set-open" checked={open} onCheckedChange={setOpen} />
          <label htmlFor="set-open" className="text-sm font-medium">
            Members can request withdrawals
          </label>
        </div>
        <button type="submit" disabled={saveRates.isPending} className={`${goldButton} mt-6`}>
          {saveRates.isPending ? "Saving…" : "Save settings"}
        </button>
      </form>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {PAY_METHODS.map((m) => {
          const info = methods.find((x) => x.method === m);
          return info ? <MethodCard key={m} info={info} /> : null;
        })}
      </div>
    </>
  );
}

type MethodInfo = { method: PayMethod; enabled: boolean; pay_to: string; details: string; qr_path: string | null; qrUrl: string | null };

function MethodCard({ info }: { info: MethodInfo }) {
  const queryClient = useQueryClient();
  const m = info.method;
  const [enabled, setEnabled] = useState(info.enabled);
  const [payTo, setPayTo] = useState(info.pay_to);
  const [details, setDetails] = useState(info.details);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["plan", "methods"] });

  const update = async (values: { enabled?: boolean; pay_to?: string; details?: string; qr_path?: string | null }) => {
    const { data, error } = await supabase
      .from("payment_methods")
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq("method", m)
      .select("method");
    if (error) throw new Error(error.message);
    if (data.length === 0) throw new Error("Only an admin can change this");
  };

  const save = useMutation({
    mutationFn: () => update({ enabled, pay_to: payTo.trim(), details: details.trim() }),
    onSuccess: async () => {
      await refresh();
      toast.success(`${methodLabel(m)} details saved`);
    },
    onError: (e) => toast.error(e.message),
  });

  const photo = useMutation({
    mutationFn: async (file: File | null) => {
      const old = info.qr_path;
      if (file) {
        const ext = PHOTO_TYPES[file.type];
        if (!ext) throw new Error("Choose a PNG, JPG or WebP photo");
        if (file.size > MAX_PHOTO_BYTES) throw new Error("The photo must be 2 MB or smaller");
        const path = `${m}-${Date.now()}.${ext}`;
        const uploaded = await supabase.storage.from("payment-qr").upload(path, file, { contentType: file.type });
        if (uploaded.error) throw new Error(uploaded.error.message);
        await update({ qr_path: path });
      } else {
        await update({ qr_path: null });
      }
      if (old) await supabase.storage.from("payment-qr").remove([old]);
      return file !== null;
    },
    onSuccess: async (added) => {
      await refresh();
      toast.success(added ? "Scanner photo saved" : "Scanner photo removed");
    },
    onError: (e) => toast.error(e.message),
  });

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) photo.mutate(file);
  };

  return (
    <section className={`${panel} md:p-6`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-medium">{methodLabel(m)}</h2>
        <div className="flex items-center gap-2">
          <label htmlFor={`${m}-enabled`} className="text-xs text-muted-foreground">
            Show to members
          </label>
          <Switch id={`${m}-enabled`} checked={enabled} onCheckedChange={setEnabled} />
        </div>
      </div>
      <div className="mt-5 grid gap-4">
        <div>
          <label htmlFor={`${m}-pay-to`} className={authLabel}>
            {PAY_TO_LABEL[m]}
          </label>
          <input id={`${m}-pay-to`} maxLength={200} value={payTo} onChange={(e) => setPayTo(e.target.value)} className={authField} />
        </div>
        <div>
          <label htmlFor={`${m}-details`} className={authLabel}>
            {DETAILS_LABEL[m]}
          </label>
          <textarea id={`${m}-details`} rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} className={`${authField} h-auto py-3`} />
        </div>
        <button type="button" disabled={save.isPending} onClick={() => save.mutate()} className={goldButton}>
          {save.isPending ? "Saving…" : `Save ${methodLabel(m)} details`}
        </button>
      </div>

      <div className="mt-6 border-t border-border pt-5">
        <p className="text-sm font-medium">Scanner photo</p>
        {info.qrUrl ? (
          <img src={info.qrUrl} alt={`${methodLabel(m)} scanner code`} width={160} height={160} className="mt-3 size-40 rounded-xl border border-border bg-white object-contain" />
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No photo yet.</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label
            htmlFor={`${m}-photo`}
            className="inline-flex h-9 cursor-pointer items-center justify-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground has-disabled:opacity-60"
          >
            {photo.isPending ? "Working…" : info.qrUrl ? "Replace photo" : "Upload photo"}
            <input id={`${m}-photo`} type="file" accept="image/png,image/jpeg,image/webp" disabled={photo.isPending} onChange={onFile} className="sr-only" />
          </label>
          {info.qr_path && (
            <button type="button" disabled={photo.isPending} onClick={() => photo.mutate(null)} className="text-sm font-medium text-destructive underline-offset-4 hover:underline disabled:opacity-60">
              Remove photo
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
