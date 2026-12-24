import type { LucideIcon } from "lucide-react";
import { Info } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export const panel = "rounded-[22px] bg-background p-6 shadow-soft md:p-8";
export const goldButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-accent px-6 text-sm font-medium text-accent-foreground transition-colors hover:bg-gold-deep disabled:opacity-60";
export const navyButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60";
export const th = "py-3 pr-4 font-medium whitespace-nowrap";
export const td = "py-3.5 pr-4 whitespace-nowrap";
export const theadRow = "border-b border-border text-[11px] tracking-[0.06em] text-muted-foreground uppercase";

export function PageHeader({ eyebrow, title, text, action }: { eyebrow: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[11px] font-medium tracking-[0.12em] text-purple uppercase">{eyebrow}</p>
        <h1 className="mt-2 text-[1.75rem] leading-tight font-medium break-words md:text-[2.25rem]">{title}</h1>
        {text && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{text}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, note, icon: Icon }: { label: string; value: string; note?: string; icon: LucideIcon }) {
  return (
    <div className="rounded-[22px] bg-background p-6 shadow-soft">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] tracking-[0.06em] text-muted-foreground uppercase">{label}</p>
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-card text-purple">
          <Icon className="size-[18px]" strokeWidth={1.75} />
        </span>
      </div>
      <p className="mt-5 text-[1.5rem] leading-none font-medium break-words">{value}</p>
      <p className="mt-2 min-h-5 truncate text-sm text-muted-foreground">{note ?? ""}</p>
    </div>
  );
}

const statusTone: Record<string, string> = {
  pending: "bg-gold/25 text-navy",
  approved: "bg-blue/15 text-blue",
  active: "bg-blue/15 text-blue",
  rejected: "bg-destructive/10 text-destructive",
  cancelled: "bg-card text-muted-foreground",
  inactive: "bg-card text-muted-foreground",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize", statusTone[status] ?? "bg-card text-foreground")}>
      {label ?? status}
    </span>
  );
}

/** Marks figures that are estimates, not money the member can claim. */
export function PreviewNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2.5 rounded-2xl border border-border bg-card p-4 text-sm text-foreground/80">
      <Info className="mt-0.5 size-4 shrink-0 text-purple" />
      <span>{children}</span>
    </p>
  );
}

export const accountLabel = (account: string | null) => (account === "short" ? "Short-Term" : account === "long" ? "Long-Term" : "Short-Term + Long-Term");
export const kindLabel = (kind: string) => (kind === "activation" ? "Membership activation" : "Top-up");

export function PaymentInstructions({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <h3 className="text-sm font-medium">How to pay</h3>
      <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-foreground/80">
        {text.trim() || "Payment details have not been published yet. Please ask your sponsor or the company where to send your payment."}
      </p>
    </div>
  );
}
