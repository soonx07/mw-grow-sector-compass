import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";

import { DepositForm } from "@/components/member/DepositForm";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { goldButton, PageHeader, panel } from "@/components/member/ui";
import { money, rupees } from "@/lib/plan";
import { myStatusQuery, paymentMethodsQuery, planSettingsQuery } from "@/lib/plan.queries";

export const Route = createFileRoute("/_authenticated/top-up")({
  head: () => ({ meta: [{ title: "Deposit — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context: { queryClient, user } }) =>
    Promise.all([
      queryClient.ensureQueryData(myStatusQuery(user.id)),
      queryClient.ensureQueryData(planSettingsQuery()),
      queryClient.ensureQueryData(paymentMethodsQuery()),
    ]),
  component: TopUpPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function TopUpPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const { data: status } = useSuspenseQuery(myStatusQuery(user.id));
  const { data: settings } = useSuspenseQuery(planSettingsQuery());

  return (
    <>
      <PageHeader
        eyebrow="Deposit"
        title="Top up your investment"
        text={`Minimum ${money(settings.topup_min)}, in multiples of ${money(settings.topup_step)}. Bank and UPI payments are counted at $1 = ${rupees(settings.usd_inr_rate)}. Every top-up goes to your Short-Term account once your payment is verified.`}
      />

      {status.activatedAt === null ? (
        <section className={`${panel} mt-6`}>
          <h2 className="text-xl font-medium">Activate your membership first</h2>
          <p className="mt-2 text-sm text-muted-foreground">Deposits open as soon as your activation payment is verified.</p>
          <Link to="/membership" className={`${goldButton} mt-6`}>
            Go to membership
          </Link>
        </section>
      ) : (
        <section className={`${panel} mt-6 max-w-3xl`}>
          <DepositForm kind="topup" userId={user.id} onDone={() => navigate({ to: "/transactions" })} />
        </section>
      )}
    </>
  );
}
