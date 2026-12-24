import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { PageHeader, panel, PreviewNote, td, th, theadRow } from "@/components/member/ui";
import { brokeragePreview, money } from "@/lib/plan";
import { brokerageLevelsQuery, myTeamLevelsQuery, planSettingsQuery } from "@/lib/plan.queries";

export const Route = createFileRoute("/_authenticated/brokerage")({
  head: () => ({ meta: [{ title: "Brokerage Income — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context: { queryClient, user } }) =>
    Promise.all([
      queryClient.ensureQueryData(myTeamLevelsQuery(user.id)),
      queryClient.ensureQueryData(brokerageLevelsQuery()),
      queryClient.ensureQueryData(planSettingsQuery()),
    ]),
  component: BrokeragePage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function BrokeragePage() {
  const { user } = Route.useRouteContext();
  const { data: team } = useSuspenseQuery(myTeamLevelsQuery(user.id));
  const { data: levels } = useSuspenseQuery(brokerageLevelsQuery());
  const { data: settings } = useSuspenseQuery(planSettingsQuery());
  const preview = brokeragePreview(levels, team, settings.short_roi_monthly_pct);

  return (
    <>
      <PageHeader
        eyebrow="Brokerage income"
        title="15-level brokerage preview"
        text={`Brokerage is a share of the monthly Short-Term ROI of your team at each level (${preview.totalPercent}% across all levels). It is never worked out on the principal.`}
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-[22px] bg-primary p-6 text-primary-foreground">
          <p className="text-[11px] tracking-[0.06em] text-cream/70 uppercase">Monthly brokerage (preview)</p>
          <p className="mt-3 text-[2rem] leading-none font-medium">{money(preview.total)}</p>
        </div>
        <div className="rounded-[22px] bg-background p-6 shadow-soft">
          <p className="text-[11px] tracking-[0.06em] text-muted-foreground uppercase">Approved brokerage</p>
          <p className="mt-3 text-[2rem] leading-none font-medium">{money(0)}</p>
        </div>
      </div>

      <div className="mt-4">
        <PreviewNote>
          These figures are a preview based on your team's verified Short-Term principal at the current {settings.short_roi_monthly_pct}%
          monthly rate. They are estimates only, are not guaranteed, and cannot be withdrawn.
        </PreviewNote>
      </div>

      <section className={`${panel} mt-4`}>
        <h2 className="text-xl font-medium">Level-wise statement</h2>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className={theadRow}>
                <th className={th}>Level</th>
                <th className={th}>Brokerage</th>
                <th className={th}>Members</th>
                <th className={th}>Short-Term principal</th>
                <th className={th}>Monthly ROI</th>
                <th className={th}>Your share</th>
              </tr>
            </thead>
            <tbody>
              {preview.rows.map((r) => (
                <tr key={r.level} className="border-b border-border last:border-0">
                  <td className={`${td} font-medium`}>Level {r.level}</td>
                  <td className={td}>{r.percent}%</td>
                  <td className={td}>{r.members}</td>
                  <td className={td}>{money(r.principal)}</td>
                  <td className={td}>{money(r.roi)}</td>
                  <td className={`${td} font-medium`}>{money(r.brokerage)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border font-medium">
                <td className={td}>Total</td>
                <td className={td}>{preview.totalPercent}%</td>
                <td className={td} colSpan={3} />
                <td className={td}>{money(preview.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </>
  );
}
