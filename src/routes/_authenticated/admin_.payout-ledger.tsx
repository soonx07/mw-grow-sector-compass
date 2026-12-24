import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { ReleaseDialog } from "@/components/admin/IncomeDialogs";
import { IncomeSummary, LedgerExport, LedgerFiltersForm, LedgerTable } from "@/components/member/IncomeLedger";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { Pager } from "@/components/member/Pager";
import { navyButton, PageHeader, panel } from "@/components/member/ui";
import { ensureAdmin } from "@/lib/admin.queries";
import { ledgerFilters, ledgerSearch } from "@/lib/income";
import { ledgerQuery, type LedgerRow } from "@/lib/income.queries";

export const Route = createFileRoute("/_authenticated/admin_/payout-ledger")({
  validateSearch: ledgerSearch,
  head: () => ({ meta: [{ title: "Payout Ledger — MW Grow Admin" }, { name: "robots", content: "noindex" }] }),
  loaderDeps: ({ search }) => search,
  beforeLoad: ({ context: { queryClient, user } }) => ensureAdmin(queryClient, user.id),
  loader: ({ context: { queryClient, user }, deps }) => queryClient.ensureQueryData(ledgerQuery(user.id, ledgerFilters(deps, "all"), deps.page ?? 1)),
  component: AdminPayoutLedgerPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function AdminPayoutLedgerPage() {
  const { user } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const filters = ledgerFilters(search, "all");
  const page = search.page ?? 1;
  const { data } = useSuspenseQuery(ledgerQuery(user.id, filters, page));
  const [opened, setOpened] = useState<LedgerRow | null>(null);
  const { page: _page, ...withoutPage } = search;
  return (
    <>
      <PageHeader eyebrow="Admin" title="Payout ledger" text="Every member's income, claim, deduction and wallet credit. The totals follow the filters you set." />
      <div className="mt-6">
        <IncomeSummary summary={data.summary} />
      </div>
      <section className={`${panel} mt-4`}>
        <LedgerFiltersForm key={JSON.stringify(withoutPage)} value={withoutPage} admin onApply={(next) => void navigate({ to: ".", search: next })} />
        <div className="mt-5 mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {data.total} {data.total === 1 ? "entry" : "entries"}
          </p>
          <LedgerExport filters={filters} admin />
        </div>
        <LedgerTable
          rows={data.rows}
          admin
          action={(row) =>
            row.status === "submitted" ? (
              <button type="button" onClick={() => setOpened(row)} className={`${navyButton} h-9 px-5`}>
                Open
              </button>
            ) : (
              <span className="text-xs text-muted-foreground">—</span>
            )
          }
        />
        <Pager page={page} total={data.total} onPage={(p) => void navigate({ to: ".", search: { ...withoutPage, ...(p > 1 ? { page: p } : {}) } })} />
      </section>
      <ReleaseDialog row={opened} onClose={() => setOpened(null)} />
    </>
  );
}
