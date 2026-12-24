import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { PinActionDialog, ReleaseDialog, type PinAction } from "@/components/admin/IncomeDialogs";
import { IncomeSummary, LedgerTable } from "@/components/member/IncomeLedger";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { goldButton, navyButton, PageHeader, panel, PreviewNote, td, th, theadRow } from "@/components/member/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { ensureAdmin } from "@/lib/admin.queries";
import { FREQUENCIES, frequencyLabel, istDateTime, istInputToIso, istInputValue } from "@/lib/income";
import { adminActionLogQuery, adminClosingsQuery, incomeTypesQuery, ledgerQuery, type IncomeType, type LedgerRow } from "@/lib/income.queries";
import { money } from "@/lib/plan";

const ALL = { scope: "all" };
const PENDING = { scope: "all", claim: "submitted" };

export const Route = createFileRoute("/_authenticated/admin_/income-closing")({
  head: () => ({ meta: [{ title: "Income Closing — MW Grow Admin" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: ({ context: { queryClient, user } }) => ensureAdmin(queryClient, user.id),
  loader: ({ context: { queryClient, user } }) =>
    Promise.all([
      queryClient.ensureQueryData(incomeTypesQuery()),
      queryClient.ensureQueryData(adminClosingsQuery()),
      queryClient.ensureQueryData(adminActionLogQuery()),
      queryClient.ensureQueryData(ledgerQuery(user.id, ALL, 1)),
      queryClient.ensureQueryData(ledgerQuery(user.id, PENDING, 1)),
    ]),
  component: IncomeClosingPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

const field = "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-accent";
const label = "mb-1.5 block text-xs font-medium text-muted-foreground";

function TypeCard({ type, onAction }: { type: IncomeType; onAction: (a: PinAction) => void }) {
  const [frequency, setFrequency] = useState(type.frequency);
  const [day, setDay] = useState(String(type.closing_day));
  const [time, setTime] = useState(type.closing_time.slice(0, 5));
  const [oneTime, setOneTime] = useState(istInputValue(type.one_time_at));
  const [auto, setAuto] = useState(type.auto_run);
  const [deduction, setDeduction] = useState(String(type.deduction_pct));
  const id = (name: string) => `${type.code}-${name}`;

  const save = () =>
    onAction({
      title: `Save ${type.name} closing`,
      text: `${frequencyLabel(frequency)} closing${auto ? ", run automatically" : ", run by hand only"}. Times are Indian Standard Time.`,
      submit: "Save settings",
      run: async (pin) => {
        const { error } = await supabase.rpc("admin_save_income_type", {
          p_code: type.code,
          p_frequency: frequency,
          p_day: Number(day),
          p_time: time,
          // The generated type marks this as required, but an empty one-time date is saved as none.
          p_one_time_at: istInputToIso(oneTime) as string,
          p_auto: auto,
          p_deduction: Number(deduction),
          p_pin: pin,
        });
        if (error) throw new Error(error.message);
        return `${type.name} closing settings saved`;
      },
    });
  const runNow = () =>
    onAction({
      title: `Run ${type.name} closing now`,
      text: "Works out this income for every eligible member up to this moment and makes it available to claim. A period that is already closed cannot be closed again.",
      submit: "Run closing",
      run: async (pin) => {
        const { data, error } = await supabase.rpc("admin_run_income_closing", { p_type: type.code, p_pin: pin });
        if (error) throw new Error(error.message);
        return `${type.name} closing ${data} done`;
      },
    });

  return (
    <section className={panel} aria-label={`${type.name} closing`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-medium">{type.name}</h2>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={auto} onCheckedChange={setAuto} aria-label={`Run ${type.name} closing automatically`} />
          Automatic
        </label>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label htmlFor={id("freq")} className={label}>
            Closing
          </label>
          <Select value={frequency} onValueChange={setFrequency}>
            <SelectTrigger id={id("freq")} className="h-10 rounded-lg bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FREQUENCIES.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {frequency === "one_time" ? (
          <div className="col-span-2">
            <label htmlFor={id("once")} className={label}>
              Closing date and time (IST)
            </label>
            <input id={id("once")} type="datetime-local" value={oneTime} onChange={(e) => setOneTime(e.target.value)} className={field} />
          </div>
        ) : (
          <>
            {frequency === "monthly" && (
              <div>
                <label htmlFor={id("day")} className={label}>
                  Day of month (1–28)
                </label>
                <input id={id("day")} inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value)} className={field} />
              </div>
            )}
            <div className={frequency === "monthly" ? "" : "col-span-2"}>
              <label htmlFor={id("time")} className={label}>
                Closing time (IST)
              </label>
              <input id={id("time")} type="time" value={time} onChange={(e) => setTime(e.target.value)} className={field} />
            </div>
          </>
        )}
        <div className="col-span-2">
          <label htmlFor={id("ded")} className={label}>
            Usual deduction when paying (%)
          </label>
          <input id={id("ded")} inputMode="decimal" value={deduction} onChange={(e) => setDeduction(e.target.value)} className={field} />
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={save} className={`${navyButton} h-10`}>
          Save settings
        </button>
        <button type="button" onClick={runNow} className={`${goldButton} h-10`}>
          Run closing now
        </button>
      </div>
    </section>
  );
}

function IncomeClosingPage() {
  const { user } = Route.useRouteContext();
  const { data: types } = useSuspenseQuery(incomeTypesQuery());
  const { data: closings } = useSuspenseQuery(adminClosingsQuery());
  const { data: log } = useSuspenseQuery(adminActionLogQuery());
  const { data: all } = useSuspenseQuery(ledgerQuery(user.id, ALL, 1));
  const { data: pending } = useSuspenseQuery(ledgerQuery(user.id, PENDING, 1));
  const [action, setAction] = useState<PinAction | null>(null);
  const [opened, setOpened] = useState<LedgerRow | null>(null);

  return (
    <>
      <PageHeader eyebrow="Admin" title="Income closing" text="Close each income type, see what was generated and release the claims members send." />
      <div className="mt-6">
        <IncomeSummary summary={all.summary} />
      </div>
      <div className="mt-4">
        <PreviewNote>
          Automatic closings are checked once an hour, so a closing runs within the hour after the time you set. Short-Term ROI counts days from each investment: the first payout falls due 45 days after activation, then every 30 days, and a top-up every 30 days from its own date. A closing pays every payout that has fallen due, once; Brokerage Commission is worked out on that ROI, so run it after the ROI closing.
        </PreviewNote>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {types.map((t) => (
          <TypeCard key={`${t.code}-${t.frequency}-${t.closing_day}-${t.closing_time}-${t.one_time_at}-${t.auto_run}-${t.deduction_pct}`} type={t} onAction={setAction} />
        ))}
      </div>

      <section className={`${panel} mt-4`}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-medium">Pending claims ({pending.total})</h2>
          <Link to="/admin/payout-ledger" className="text-sm font-medium text-purple underline">
            Open the full payout ledger
          </Link>
        </div>
        {pending.rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No claims are waiting.</p>
        ) : (
          <LedgerTable
            rows={pending.rows}
            admin
            action={(row) => (
              <button type="button" onClick={() => setOpened(row)} className={`${navyButton} h-9 px-5`}>
                Open
              </button>
            )}
          />
        )}
      </section>

      <section className={`${panel} mt-4`}>
        <h2 className="text-xl font-medium">Closings</h2>
        {closings.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No closing has been run yet.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Closing ID</th>
                  <th className={th}>Income type</th>
                  <th className={th}>Period</th>
                  <th className={th}>Run</th>
                  <th className={th}>Total users</th>
                  <th className={th}>Total income</th>
                  <th className={th}>Pending claims</th>
                  <th className={th}>Not claimed</th>
                </tr>
              </thead>
              <tbody>
                {closings.map((c) => (
                  <tr key={c.closing_ref} className="border-b border-border last:border-0">
                    <td className={`${td} font-medium`}>{c.closing_ref}</td>
                    <td className={td}>{c.type_name}</td>
                    <td className={td}>{c.period_label}</td>
                    <td className={`${td} text-muted-foreground`}>
                      {istDateTime(c.run_at)}
                      <span className="block text-xs">{c.automatic ? "Automatic" : "By admin"}</span>
                    </td>
                    <td className={td}>{c.total_users}</td>
                    <td className={td}>{money(c.total_income)}</td>
                    <td className={td}>{c.pending_claims}</td>
                    <td className={td}>{c.unclaimed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={`${panel} mt-4`}>
        <h2 className="text-xl font-medium">Admin activity</h2>
        {log.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Nothing recorded yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border text-sm">
            {log.map((entry) => (
              <li key={entry.id} className="grid gap-0.5 py-2.5">
                <span className="font-medium">{entry.action}</span>
                <span className="text-foreground/80">{entry.details}</span>
                <span className="text-xs text-muted-foreground">{istDateTime(entry.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <PinActionDialog action={action} onClose={() => setAction(null)} />
      <ReleaseDialog row={opened} onClose={() => setOpened(null)} />
    </>
  );
}
