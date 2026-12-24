// Income closing and payout helpers shared by the member and admin screens.
// The database does the real work; the arithmetic here is only for on-screen previews.

const round2 = (n: number) => Math.round(n * 100) / 100;

export const FREQUENCIES = [
  { value: "daily", label: "Daily" },
  { value: "monthly", label: "Monthly" },
  { value: "one_time", label: "One-Time" },
] as const;
export const frequencyLabel = (f: string) => FREQUENCIES.find((x) => x.value === f)?.label ?? f;

export const INCOME_TYPE_OPTIONS = [
  { value: "short_roi", label: "Short-Term ROI" },
  { value: "brokerage", label: "Brokerage Commission" },
] as const;

export const CLAIM_STATUSES = ["available", "submitted", "paid", "rejected"] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

/** Members see a claim they sent as Submitted; the admin sees the same claim as Pending. */
export const claimStatusLabel = (status: string, forAdmin: boolean) =>
  status === "available" ? "Available" : status === "submitted" ? (forAdmin ? "Pending" : "Submitted") : status === "paid" ? "Paid" : "Rejected";
export const paymentStatusLabel = (status: string) => (status === "paid" ? "Paid" : status === "rejected" ? "Rejected" : "Pending");
export const statusTone = (status: string) => (status === "paid" ? "approved" : status === "rejected" ? "rejected" : status === "submitted" ? "pending" : "inactive");

/** What a release would deduct and credit. percent 0 pays the full amount. */
export function releaseBreakdown(total: number, percent: number) {
  const deduction = round2((total * percent) / 100);
  return { deduction, net: round2(total - deduction) };
}

const IST = "Asia/Kolkata";
export const istDateTime = (iso: string) =>
  `${new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso))} IST`;

/** An Indian-time "YYYY-MM-DDTHH:mm" form value for a saved moment, and back. */
export function istInputValue(iso: string | null) {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
export const istInputToIso = (value: string) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? new Date(`${value}:00+05:30`).toISOString() : null);

export type LedgerSearch = {
  member?: string;
  type?: string;
  freq?: string;
  closing?: string;
  claim?: string;
  pay?: string;
  txn?: string;
  from?: string;
  to?: string;
  page?: number;
};
const TEXT_KEYS = ["member", "type", "freq", "closing", "claim", "pay", "txn", "from", "to"] as const;

/** Reads ledger filters from the page address, dropping anything empty. */
export function ledgerSearch(s: Record<string, unknown>): LedgerSearch {
  const out: LedgerSearch = {};
  for (const key of TEXT_KEYS) {
    const raw = s[key];
    const value = typeof raw === "string" ? raw.trim().slice(0, 60) : typeof raw === "number" ? String(raw) : "";
    if (value) out[key] = value;
  }
  const page = Number(s["page"]);
  if (Number.isInteger(page) && page > 1) out.page = page;
  return out;
}

export type LedgerFilters = Record<string, string>;
/** The filter names the database expects. */
export function ledgerFilters(search: LedgerSearch, scope: "mine" | "all"): LedgerFilters {
  const f: LedgerFilters = {};
  if (scope === "all") f["scope"] = "all";
  if (search.member && scope === "all") f["member"] = search.member;
  if (search.type) f["type"] = search.type;
  if (search.freq) f["frequency"] = search.freq;
  if (search.closing) f["closing"] = search.closing;
  if (search.claim) f["claim"] = search.claim;
  if (search.pay) f["payment"] = search.pay;
  if (search.txn) f["txn"] = search.txn;
  if (search.from) f["from"] = search.from;
  if (search.to) f["to"] = search.to;
  return f;
}

/** A spreadsheet file body. Cells that a spreadsheet could read as a formula are made plain text. */
export function toCsv(header: string[], rows: (string | number | null)[][]) {
  const cell = (v: string | number | null) => {
    if (v === null) return "";
    if (typeof v === "number") return String(v);
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
