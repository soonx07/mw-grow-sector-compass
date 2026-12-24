import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Download, FileSpreadsheet, ListChecks, HandCoins, Hourglass, PiggyBank, Scissors, Wallet } from "lucide-react";
import { Fragment, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { goldButton, navyButton, StatCard, StatusBadge, td, th, theadRow } from "@/components/member/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import {
  claimStatusLabel,
  FREQUENCIES,
  frequencyLabel,
  INCOME_TYPE_OPTIONS,
  istDateTime,
  paymentStatusLabel,
  statusTone,
  toCsv,
  type LedgerFilters,
  type LedgerSearch,
} from "@/lib/income";
import { claimLinesQuery, fetchLedger, type LedgerRow, type LedgerSummary } from "@/lib/income.queries";
import { money } from "@/lib/plan";

const field = "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-accent";
const label = "mb-1.5 block text-xs font-medium text-muted-foreground";
const ANY = "any";

/** The six totals shown above a ledger. */
export function IncomeSummary({ summary }: { summary: LedgerSummary }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
      <StatCard label="Total income generated" value={money(summary.income_generated)} icon={PiggyBank} />
      <StatCard label="Total claims" value={String(summary.claims)} note={`${summary.unclaimed} not claimed yet`} icon={ListChecks} />
      <StatCard label="Pending claims" value={String(summary.pending_claims)} icon={Hourglass} />
      <StatCard label="Total paid" value={money(summary.paid_total)} icon={HandCoins} />
      <StatCard label="Total deductions" value={money(summary.deductions)} icon={Scissors} />
      <StatCard label="Total amount credited" value={money(summary.credited)} icon={Wallet} />
    </div>
  );
}

function Pick({ id, value, onChange, options, text }: { id: string; value: string; onChange: (v: string) => void; options: readonly { value: string; label: string }[]; text: string }) {
  return (
    <div>
      <label htmlFor={id} className={label}>
        {text}
      </label>
      <Select value={value || ANY} onValueChange={(v) => onChange(v === ANY ? "" : v)}>
        <SelectTrigger id={id} className="h-10 rounded-lg bg-background">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>All</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** Search and filters. Nothing is applied until the form is sent. */
export function LedgerFiltersForm({ value, admin, onApply }: { value: LedgerSearch; admin: boolean; onApply: (next: LedgerSearch) => void }) {
  const [f, setF] = useState<LedgerSearch>(value);
  const set = (key: keyof Omit<LedgerSearch, "page">, v: string) =>
    setF((prev) => {
      const next = { ...prev };
      if (v) next[key] = v;
      else delete next[key];
      return next;
    });
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const { page: _page, ...rest } = f;
    onApply(rest);
  };
  const text = (key: "member" | "closing" | "txn" | "from" | "to", id: string, name: string, extra: { type?: string; placeholder?: string } = {}) => (
    <div>
      <label htmlFor={id} className={label}>
        {name}
      </label>
      <input id={id} type={extra.type ?? "text"} value={f[key] ?? ""} onChange={(e) => set(key, e.target.value)} placeholder={extra.placeholder} maxLength={60} className={field} />
    </div>
  );
  return (
    <form onSubmit={onSubmit} role="search" aria-label="Ledger filters" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {admin && text("member", "lf-member", "User ID or username", { placeholder: "MW875623 or name" })}
      <Pick id="lf-type" text="Income type" value={f.type ?? ""} onChange={(v) => set("type", v)} options={INCOME_TYPE_OPTIONS} />
      <Pick id="lf-freq" text="Daily / Monthly" value={f.freq ?? ""} onChange={(v) => set("freq", v)} options={FREQUENCIES} />
      {text("closing", "lf-closing", "Closing ID", { placeholder: "CLS1001" })}
      <Pick
        id="lf-claim"
        text="Claim status"
        value={f.claim ?? ""}
        onChange={(v) => set("claim", v)}
        options={[
          { value: "available", label: "Available" },
          { value: "submitted", label: admin ? "Pending" : "Submitted" },
          { value: "paid", label: "Paid" },
          { value: "rejected", label: "Rejected" },
        ]}
      />
      <Pick
        id="lf-pay"
        text="Payment status"
        value={f.pay ?? ""}
        onChange={(v) => set("pay", v)}
        options={[
          { value: "pending", label: "Pending" },
          { value: "paid", label: "Paid" },
          { value: "rejected", label: "Rejected" },
        ]}
      />
      {text("txn", "lf-txn", "Transaction ID", { placeholder: "WAL1001" })}
      {text("from", "lf-from", "From date", { type: "date" })}
      {text("to", "lf-to", "To date", { type: "date" })}
      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-1">
        <button type="submit" className={`${navyButton} h-10 flex-1`}>
          Search
        </button>
        <button
          type="button"
          onClick={() => {
            setF({});
            onApply({});
          }}
          className="inline-flex h-10 items-center rounded-full border border-input px-4 text-sm font-medium"
        >
          Clear
        </button>
      </div>
    </form>
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Collects every matching row first, then offers the file, so the download starts straight from the click. */
export function LedgerExport({ filters, admin }: { filters: LedgerFilters; admin: boolean }) {
  const [file, setFile] = useState<{ blob: Blob; rows: number; key: string }>();
  const key = JSON.stringify(filters);
  const prepare = useMutation({
    mutationFn: async () => {
      const all: LedgerRow[] = [];
      for (;;) {
        const page = await fetchLedger(filters, all.length, 1000);
        all.push(...page.rows);
        if (page.rows.length === 0 || all.length >= page.total) break;
      }
      const header = [
        "Date and time (IST)",
        ...(admin ? ["User ID", "Username"] : ["User ID"]),
        "Income type",
        "Closing",
        "Closing period",
        "Closing ID",
        "Claim ID",
        "Income description",
        "Total earnings ($)",
        "Deduction %",
        "Deduction amount ($)",
        "Net payable ($)",
        "Wallet credited ($)",
        "Transaction ID",
        "Claim status",
        "Payment status",
        "Admin note",
      ];
      const rows = all.map((r) => [
        istDateTime(r.created_at),
        ...(admin ? [r.member_id, r.full_name] : [r.member_id]),
        r.type_name,
        frequencyLabel(r.frequency),
        r.period_label,
        r.closing_ref,
        r.claim_ref,
        r.description,
        r.total_amount,
        r.deduction_pct,
        r.deduction_amount,
        r.net_amount ?? r.total_amount,
        r.status === "paid" ? r.net_amount : null,
        r.wallet_txn_ref,
        claimStatusLabel(r.status, admin),
        paymentStatusLabel(r.status),
        r.admin_note,
      ]);
      return { blob: new Blob([`\uFEFF${toCsv(header, rows)}`], { type: "text/csv;charset=utf-8" }), rows: all.length, key };
    },
    onSuccess: setFile,
    onError: (e) => toast.error(e.message),
  });
  const ready = file && file.key === key ? file : undefined;
  const button = "inline-flex h-10 items-center gap-2 rounded-full border border-input bg-background px-4 text-sm font-medium disabled:opacity-60";
  return ready ? (
    <button type="button" onClick={() => downloadBlob(ready.blob, "payout-ledger.csv")} className={`${goldButton} h-10`}>
      <Download className="size-4" /> Download Excel / CSV ({ready.rows} {ready.rows === 1 ? "row" : "rows"})
    </button>
  ) : (
    <button type="button" disabled={prepare.isPending} onClick={() => prepare.mutate()} className={button}>
      <FileSpreadsheet className="size-4" /> {prepare.isPending ? "Preparing…" : "Export Excel / CSV"}
    </button>
  );
}

function ClaimLines({ claimId }: { claimId: string }) {
  const { data, isPending, error } = useQuery(claimLinesQuery(claimId));
  if (isPending) return <p className="text-xs text-muted-foreground">Loading the calculation…</p>;
  if (error) return <p className="text-xs text-destructive">The calculation could not be loaded.</p>;
  return (
    <ol className="grid gap-1.5 text-xs text-foreground/80">
      {data.map((l, i) => (
        <li key={l.id} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-1">
          <span className="text-muted-foreground">{i + 1}.</span>
          <span className="whitespace-normal">{l.description}</span>
        </li>
      ))}
    </ol>
  );
}

/** The ledger itself. Each row carries its story underneath, and opens to the full line-by-line calculation. */
export function LedgerTable({ rows, admin, action }: { rows: LedgerRow[]; admin: boolean; action?: (row: LedgerRow) => ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">No income entries found.</p>;
  const columns = (admin ? 12 : 11) + (action ? 1 : 0);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1180px] text-left text-sm">
        <thead>
          <tr className={theadRow}>
            <th className={th}>Date and time</th>
            {admin && <th className={th}>User</th>}
            <th className={th}>Income type</th>
            <th className={th}>Closing period</th>
            <th className={th}>Total earnings</th>
            <th className={th}>Deduction %</th>
            <th className={th}>Deduction</th>
            <th className={th}>Net payable</th>
            <th className={th}>Wallet credited</th>
            <th className={th}>Transaction ID</th>
            <th className={th}>Claim</th>
            <th className={th}>Payment</th>
            {action && <th className={th}>Action</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <Fragment key={r.id}>
              <tr className="align-top">
                <td className={`${td} pb-1 text-muted-foreground`}>{istDateTime(r.created_at)}</td>
                {admin && (
                  <td className={`${td} pb-1 font-medium`}>
                    {r.member_id}
                    <span className="block max-w-[10rem] truncate text-xs font-normal text-muted-foreground">{r.full_name}</span>
                  </td>
                )}
                <td className={`${td} pb-1`}>{r.type_name}</td>
                <td className={`${td} pb-1`}>
                  {r.period_label}
                  <span className="block text-xs text-muted-foreground">
                    {r.closing_ref} · {r.claim_ref}
                  </span>
                </td>
                <td className={`${td} pb-1 font-medium`}>{money(r.total_amount)}</td>
                <td className={`${td} pb-1`}>{r.deduction_pct === null ? "—" : `${r.deduction_pct}%`}</td>
                <td className={`${td} pb-1`}>{r.deduction_amount === null ? "—" : money(r.deduction_amount)}</td>
                <td className={`${td} pb-1`}>{money(r.net_amount ?? r.total_amount)}</td>
                <td className={`${td} pb-1`}>{r.status === "paid" && r.net_amount !== null ? money(r.net_amount) : "—"}</td>
                <td className={`${td} pb-1`}>{r.wallet_txn_ref ?? "—"}</td>
                <td className={`${td} pb-1`}>
                  <StatusBadge status={statusTone(r.status)} label={claimStatusLabel(r.status, admin)} />
                </td>
                <td className={`${td} pb-1`}>
                  <StatusBadge status={statusTone(r.status === "available" ? "submitted" : r.status)} label={paymentStatusLabel(r.status)} />
                </td>
                {action && <td className="pt-2.5 pb-1">{action(r)}</td>}
              </tr>
              <tr className="border-b border-border last:border-0">
                <td colSpan={columns} className="pb-3.5">
                  <p className="max-w-4xl text-xs whitespace-normal text-foreground/80">
                    {r.description}
                    {r.admin_note ? ` Admin note: ${r.admin_note}` : ""}
                  </p>
                  <button
                    type="button"
                    aria-expanded={open === r.id}
                    onClick={() => setOpen(open === r.id ? null : r.id)}
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-purple"
                  >
                    <ChevronDown className={`size-3.5 transition-transform ${open === r.id ? "rotate-180" : ""}`} />
                    {open === r.id ? "Hide" : "Show"} full calculation ({r.lines_count} {r.lines_count === 1 ? "entry" : "entries"})
                  </button>
                  {open === r.id && (
                    <div className="mt-2 max-w-4xl rounded-2xl bg-card p-4">
                      <ClaimLines claimId={r.id} />
                    </div>
                  )}
                </td>
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The member's Claim button. A claim can be sent once; the database refuses a second one. */
export function ClaimButton({ row, userId }: { row: LedgerRow; userId: string }) {
  const queryClient = useQueryClient();
  const claim = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("claim_income", { p_claim_id: row.id });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => toast.success(`Claim sent for ${money(row.total_amount)}. The admin has been notified.`),
    onError: (e) => toast.error(e.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["member", userId] }),
  });
  if (row.status !== "available") return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <button type="button" disabled={claim.isPending} onClick={() => claim.mutate()} className={`${goldButton} h-9 px-5`}>
      {claim.isPending ? "Sending…" : "Claim"}
    </button>
  );
}
