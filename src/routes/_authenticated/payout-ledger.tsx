import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { ClaimButton, IncomeSummary, LedgerExport, LedgerFiltersForm, LedgerTable } from "@/components/member/IncomeLedger";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { Pager } from "@/components/member/Pager";
import { PageHeader, panel } from "@/components/member/ui";
import { ledgerFilters, ledgerSearch } from "@/lib/income";
import { ledgerQuery } from "@/lib/income.queries";

export const Route = createFileRoute("/_authenticated/payout-ledger")({
  validateSearch: ledgerSearch,
  head: () => ({ meta: [{ title: "Payout Ledger — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loaderDeps: ({ search }) => search,
  loader: ({ context: { queryClient, user }, deps }) => queryClient.ensureQueryData(ledgerQuery(user.id, ledgerFilters(deps, "mine"), deps.page ?? 1)),
  component: PayoutLedgerPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function PayoutLedgerPage() {
  const { user } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const filters = ledgerFilters(search, "mine");
  const page = search.page ?? 1;
  const { data } = useSuspenseQuery(ledgerQuery(user.id, filters, page));
  const { page: _page, ...withoutPage } = search;
  return (
    <>
      <PageHeader eyebrow="Income" title="Payout ledger" text="Every income you earned, how it was worked out, what was deducted and what reached your wallet." />
      <div className="mt-6">
        <IncomeSummary summary={data.summary} />
      </div>
      <section className={`${panel} mt-4`}>
        <LedgerFiltersForm key={JSON.stringify(withoutPage)} value={withoutPage} admin={false} onApply={(next) => void navigate({ to: ".", search: next })} />
        <div className="mt-5 mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {data.total} {data.total === 1 ? "entry" : "entries"}
          </p>
          <LedgerExport filters={filters} admin={false} />
        </div>
        <LedgerTable rows={data.rows} admin={false} action={(row) => <ClaimButton row={row} userId={user.id} />} />
        <Pager page={page} total={data.total} onPage={(p) => void navigate({ to: ".", search: { ...withoutPage, ...(p > 1 ? { page: p } : {}) } })} />
      </section>
    </>
  );
}
