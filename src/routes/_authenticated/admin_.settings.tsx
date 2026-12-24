import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { AdminLoginForm, PopupNewsSettings, WebsiteSettings } from "@/components/admin/SiteSettingsForms";
import { authField, authLabel } from "@/components/member/AuthShell";
import { PAY_TO_LABEL } from "@/components/member/DepositForm";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { goldButton, PageHeader, panel } from "@/components/member/ui";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { adminMilestonesQuery, ensureAdmin } from "@/lib/admin.queries";
import { methodLabel, money, PAY_METHODS, type PayMethod } from "@/lib/plan";
import { brokerageLevelsQuery, paymentMethodsQuery, planSettingsQuery } from "@/lib/plan.queries";
import { siteSettingsQuery } from "@/lib/site-settings";

const TABS = [
  { id: "website", label: "Website" },
  { id: "popup", label: "Popup & News" },
  { id: "payments", label: "Payments" },
  { id: "plan", label: "Plan" },
  { id: "security", label: "Security" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export const Route = createFileRoute("/_authenticated/admin_/settings")({
  validateSearch: (s: Record<string, unknown>): { tab?: TabId } => {
    const tab = TABS.find((t) => t.id === s["tab"])?.id;
    return tab && tab !== "website" ? { tab } : {};
  },
  head: () => ({ meta: [{ title: "Settings — MW Grow Admin" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: ({ context: { queryClient, user } }) => ensureAdmin(queryClient, user.id),
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.ensureQueryData(planSettingsQuery()),
      queryClient.ensureQueryData(paymentMethodsQuery()),
      queryClient.ensureQueryData(brokerageLevelsQuery()),
      queryClient.ensureQueryData(adminMilestonesQuery()),
      queryClient.ensureQueryData(siteSettingsQuery()),
    ]),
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
  const { user } = Route.useRouteContext();
  const tab = Route.useSearch().tab ?? "website";
  const navigate = Route.useNavigate();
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
      <PageHeader eyebrow="Admin" title="Settings" text="Website, popup and news, payment details, plan numbers and security." />

      <Tabs value={tab} onValueChange={(v) => void navigate({ to: ".", search: v === "website" ? {} : { tab: v as TabId } })} className="mt-6">
        <div className="overflow-x-auto pb-1">
          <TabsList className="h-auto w-max gap-1 rounded-full bg-background p-1 shadow-soft">
            {TABS.map((t) => (
              <TabsTrigger key={t.id} value={t.id} className="rounded-full px-4 py-2 text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="website" className="mt-4">
          <WebsiteSettings />
        </TabsContent>
        <TabsContent value="popup" className="mt-4">
          <PopupNewsSettings />
        </TabsContent>
        <TabsContent value="payments" className="mt-4">
      <form onSubmit={onRates} className={panel}>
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

        </TabsContent>
        <TabsContent value="plan" className="mt-4 [&>*:first-child]:mt-0">
          <PlanNumbers />
          <BrokerageEditor />
          <MilestonesEditor />
        </TabsContent>
        <TabsContent value="security" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-2 [&>*]:mt-0">
            <ActionPinForm />
            <AdminLoginForm currentEmail={user.email ?? ""} />
          </div>
        </TabsContent>
      </Tabs>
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

const num = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));

function PlanNumbers() {
  const queryClient = useQueryClient();
  const { data: settings } = useSuspenseQuery(planSettingsQuery());
  const [form, setForm] = useState({
    short: String(settings.activation_short),
    long: String(settings.activation_long),
    min: String(settings.topup_min),
    step: String(settings.topup_step),
    roi: String(settings.short_roi_monthly_pct),
  });
  const total = num(form.short) + num(form.long);

  const save = useMutation({
    mutationFn: async () => {
      const v = { short: num(form.short), long: num(form.long), min: num(form.min), step: num(form.step), roi: num(form.roi) };
      if (!(v.short >= 0) || !(v.long >= 0) || !(v.short + v.long > 0)) throw new Error("Enter the Short-Term and Long-Term parts of the activation amount");
      if (!(v.min > 0) || !(v.step > 0)) throw new Error("Enter the smallest deposit and its step");
      if (!(v.roi >= 0 && v.roi <= 100)) throw new Error("The monthly ROI must be from 0 to 100 percent");
      const { data, error } = await supabase
        .from("plan_settings")
        .update({
          activation_amount: Math.round((v.short + v.long) * 100) / 100,
          activation_short: v.short,
          activation_long: v.long,
          topup_min: v.min,
          topup_step: v.step,
          short_roi_monthly_pct: v.roi,
          updated_at: new Date().toISOString(),
        })
        .eq("id", true)
        .select("id");
      if (error) throw new Error(error.message);
      if (data.length === 0) throw new Error("Only an admin can change this");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["plan", "settings"] });
      toast.success("Plan amounts saved");
    },
    onError: (e) => toast.error(e.message),
  });

  const fields: { key: keyof typeof form; label: string }[] = [
    { key: "short", label: "Activation: Short-Term part ($)" },
    { key: "long", label: "Activation: Long-Term part ($)" },
    { key: "min", label: "Smallest deposit ($)" },
    { key: "step", label: "Deposits in multiples of ($)" },
    { key: "roi", label: "Short-Term monthly ROI (%)" },
  ];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className={`${panel} mt-4`}
    >
      <h2 className="text-xl font-medium">Plan amounts and ROI</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Activation total: {Number.isFinite(total) ? money(total) : "—"}. Activation payments already waiting must be resubmitted if you change it.
      </p>
      <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map((f) => (
          <div key={f.key}>
            <label htmlFor={`plan-${f.key}`} className={authLabel}>
              {f.label}
            </label>
            <input
              id={`plan-${f.key}`}
              inputMode="decimal"
              value={form[f.key]}
              onChange={(e) => setForm((v) => ({ ...v, [f.key]: e.target.value }))}
              className={authField}
            />
          </div>
        ))}
      </div>
      <button type="submit" disabled={save.isPending} className={`${goldButton} mt-6`}>
        {save.isPending ? "Saving…" : "Save plan amounts"}
      </button>
    </form>
  );
}

function BrokerageEditor() {
  const queryClient = useQueryClient();
  const { data: levels } = useSuspenseQuery(brokerageLevelsQuery());
  const [values, setValues] = useState<Record<number, string>>(() => Object.fromEntries(levels.map((l) => [l.level, String(l.percent)])));
  const total = levels.reduce((s, l) => s + num(values[l.level] ?? ""), 0);

  const save = useMutation({
    mutationFn: async () => {
      const changed = levels.filter((l) => num(values[l.level] ?? "") !== l.percent);
      for (const l of changed) {
        const percent = num(values[l.level] ?? "");
        if (!(percent >= 0 && percent <= 100)) throw new Error(`Level ${l.level} must be from 0 to 100 percent`);
      }
      const results = await Promise.all(
        changed.map((l) => supabase.from("brokerage_levels").update({ percent: num(values[l.level] ?? "") }).eq("level", l.level).select("level")),
      );
      for (const r of results) {
        if (r.error) throw new Error(r.error.message);
        if (r.data.length === 0) throw new Error("Only an admin can change this");
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["plan", "brokerage-levels"] });
      toast.success("Brokerage levels saved");
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className={`${panel} mt-4`}
    >
      <h2 className="text-xl font-medium">Brokerage levels</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Percent of each level's monthly Short-Term ROI. Total: {Number.isFinite(total) ? `${Math.round(total * 1000) / 1000}%` : "—"}.
      </p>
      <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-5">
        {levels.map((l) => (
          <div key={l.level}>
            <label htmlFor={`level-${l.level}`} className="mb-1 block text-xs text-muted-foreground">
              Level {l.level} (%)
            </label>
            <input
              id={`level-${l.level}`}
              inputMode="decimal"
              value={values[l.level] ?? ""}
              onChange={(e) => setValues((v) => ({ ...v, [l.level]: e.target.value }))}
              className={`${authField} h-10 px-3`}
            />
          </div>
        ))}
      </div>
      <button type="submit" disabled={save.isPending} className={`${goldButton} mt-6`}>
        {save.isPending ? "Saving…" : "Save brokerage levels"}
      </button>
    </form>
  );
}

const KIND_LABEL: Record<string, string> = { leadership: "Leadership", travel: "Travel", award: "Award" };
type MilestoneDraft = { clients: string; title: string; volume: string; active: boolean };

function MilestonesEditor() {
  const queryClient = useQueryClient();
  const { data: milestones } = useSuspenseQuery(adminMilestonesQuery());
  const toDraft = (m: (typeof milestones)[number]): MilestoneDraft => ({
    clients: String(m.clients),
    title: m.title ?? "",
    volume: m.volume_inr === null ? "" : String(m.volume_inr),
    active: m.active,
  });
  const [drafts, setDrafts] = useState<Record<string, MilestoneDraft>>(() => Object.fromEntries(milestones.map((m) => [m.id, toDraft(m)])));
  const set = (id: string, patch: Partial<MilestoneDraft>) =>
    setDrafts((d) => ({ ...d, [id]: { ...(d[id] ?? { clients: "", title: "", volume: "", active: true }), ...patch } }));

  const save = useMutation({
    mutationFn: async () => {
      const changed = milestones.filter((m) => JSON.stringify(drafts[m.id]) !== JSON.stringify(toDraft(m)));
      const updates = changed.map((m) => {
        const d = drafts[m.id] ?? toDraft(m);
        const clients = Number(d.clients);
        const volume = d.volume.trim() === "" ? null : Number(d.volume);
        if (!Number.isInteger(clients) || clients <= 0) throw new Error("Clients must be a whole number above zero");
        if (volume !== null && !(volume >= 0)) throw new Error("Business volume must be a number");
        return supabase
          .from("reward_milestones")
          .update({ clients, title: d.title.trim() === "" ? null : d.title.trim().slice(0, 100), volume_inr: volume, active: d.active })
          .eq("id", m.id)
          .select("id");
      });
      for (const r of await Promise.all(updates)) {
        if (r.error) throw new Error(/duplicate/i.test(r.error.message) ? "Two rewards of the same kind cannot have the same client count" : r.error.message);
        if (r.data.length === 0) throw new Error("Only an admin can change this");
      }
    },
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["plan", "milestones"] }), queryClient.invalidateQueries({ queryKey: ["admin", "milestones"] })]);
      toast.success("Rewards saved");
    },
    onError: (e) => toast.error(e.message),
  });

  const cell = `${authField} h-10 px-3`;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className={`${panel} mt-4`}
    >
      <h2 className="text-xl font-medium">Leadership, travel and award rewards</h2>
      <p className="mt-2 text-sm text-muted-foreground">Clients needed, the reward shown to members, and the business volume in rupees. Switch a row off to hide it from members.</p>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-[11px] tracking-[0.06em] text-muted-foreground uppercase">
              <th className="py-3 pr-4 font-medium">Kind</th>
              <th className="py-3 pr-4 font-medium">Clients</th>
              <th className="py-3 pr-4 font-medium">Reward</th>
              <th className="py-3 pr-4 font-medium">Business volume (₹)</th>
              <th className="py-3 pr-4 font-medium">Shown</th>
            </tr>
          </thead>
          <tbody>
            {milestones.map((m, i) => {
              const d = drafts[m.id] ?? toDraft(m);
              const name = `${KIND_LABEL[m.kind] ?? m.kind} row ${i + 1}`;
              return (
                <tr key={m.id} className="border-b border-border last:border-0">
                  <td className="py-2 pr-4 font-medium whitespace-nowrap">{KIND_LABEL[m.kind] ?? m.kind}</td>
                  <td className="w-28 py-2 pr-4">
                    <input aria-label={`${name} clients`} inputMode="numeric" value={d.clients} onChange={(e) => set(m.id, { clients: e.target.value })} className={cell} />
                  </td>
                  <td className="py-2 pr-4">
                    <input aria-label={`${name} reward`} maxLength={100} value={d.title} onChange={(e) => set(m.id, { title: e.target.value })} className={cell} />
                  </td>
                  <td className="w-44 py-2 pr-4">
                    <input aria-label={`${name} business volume`} inputMode="decimal" value={d.volume} onChange={(e) => set(m.id, { volume: e.target.value })} className={cell} />
                  </td>
                  <td className="py-2 pr-4">
                    <Switch aria-label={`${name} shown to members`} checked={d.active} onCheckedChange={(v) => set(m.id, { active: v })} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <button type="submit" disabled={save.isPending} className={`${goldButton} mt-6`}>
        {save.isPending ? "Saving…" : "Save rewards"}
      </button>
    </form>
  );
}

/** The password asked before every member control on the Members page. */
function ActionPinForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const save = useMutation({
    mutationFn: async () => {
      if (!/^[0-9]{4,12}$/.test(next)) throw new Error("The new action password must be 4 to 12 digits");
      const { error } = await supabase.rpc("admin_set_action_pin", { p_current: current, p_new: next });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setCurrent("");
      setNext("");
      toast.success("Action password changed");
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className={`${panel} mt-4`}
    >
      <h2 className="text-xl font-medium">Action password</h2>
      <p className="mt-2 text-sm text-muted-foreground">Asked before every member control on the Members page: edit, block, funds, activation, Leader, direct login and password reset.</p>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="pin-current" className={authLabel}>
            Current action password
          </label>
          <input id="pin-current" type="password" inputMode="numeric" autoComplete="off" value={current} onChange={(e) => setCurrent(e.target.value)} className={authField} />
        </div>
        <div>
          <label htmlFor="pin-new" className={authLabel}>
            New action password (4 to 12 digits)
          </label>
          <input id="pin-new" type="password" inputMode="numeric" autoComplete="off" value={next} onChange={(e) => setNext(e.target.value)} className={authField} />
        </div>
      </div>
      <button type="submit" disabled={save.isPending} className={`${goldButton} mt-6`}>
        {save.isPending ? "Saving…" : "Change action password"}
      </button>
    </form>
  );
}
