import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { ClaimButton, IncomeSummary, LedgerTable } from "@/components/member/IncomeLedger";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { PageHeader, panel, PreviewNote } from "@/components/member/ui";
import { ledgerQuery } from "@/lib/income.queries";

export const Route = createFileRoute("/_authenticated/income")({
  head: () => ({ meta: [{ title: "My Income — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context: { queryClient, user } }) => queryClient.ensureQueryData(ledgerQuery(user.id, {}, 1)),
  component: IncomePage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function IncomePage() {
  const { user } = Route.useRouteContext();
  const { data } = useSuspenseQuery(ledgerQuery(user.id, {}, 1));
  return (
    <>
      <PageHeader eyebrow="Income" title="My income" text="Income appears here after each closing. Press Claim to ask for it to be paid into your wallet." />
      <div className="mt-6">
        <IncomeSummary summary={data.summary} />
      </div>
      <div className="mt-4">
        <PreviewNote>
          Claimed income is checked by the admin, who may apply a deduction before it is credited to your wallet. You can withdraw it from the Withdraw page once it is credited.
        </PreviewNote>
      </div>
      <section className={`${panel} mt-4`}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-medium">Income from closings</h2>
          <Link to="/payout-ledger" className="text-sm font-medium text-purple underline">
            Search the full payout ledger
          </Link>
        </div>
        <LedgerTable rows={data.rows} admin={false} action={(row) => <ClaimButton row={row} userId={user.id} />} />
      </section>
    </>
  );
}
