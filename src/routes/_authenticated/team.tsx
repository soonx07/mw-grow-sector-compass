import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { goldButton, PageHeader, panel, td, th, theadRow } from "@/components/member/ui";
import { myProfileQuery, myTeamQuery } from "@/lib/member.queries";
import { money, teamTotals } from "@/lib/plan";
import { myTeamLevelsQuery } from "@/lib/plan.queries";

export const Route = createFileRoute("/_authenticated/team")({
  head: () => ({ meta: [{ title: "My Team — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context: { queryClient, user } }) =>
    Promise.all([
      queryClient.ensureQueryData(myProfileQuery(user.id)),
      queryClient.ensureQueryData(myTeamQuery(user.id)),
      queryClient.ensureQueryData(myTeamLevelsQuery(user.id)),
    ]),
  component: TeamPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

const day = (iso: string) => format(new Date(iso), "d MMM yyyy");

function TeamPage() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(myProfileQuery(user.id));
  const { data: team } = useSuspenseQuery(myTeamQuery(user.id));
  const { data: levels } = useSuspenseQuery(myTeamLevelsQuery(user.id));
  const [copied, setCopied] = useState(false);
  if (!profile) return <MemberNotFound />;

  const totals = teamTotals(levels);
  const referralLink = `${window.location.origin}/register?ref=${profile.member_id}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      toast.success("Referral link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy. Please select the link and copy it.");
    }
  };

  return (
    <>
      <PageHeader eyebrow="My team" title="Your team and referral link" />

      <section className="mt-6 rounded-[22px] bg-primary p-6 text-primary-foreground md:p-8">
        <h2 className="text-xl font-medium">Your referral link</h2>
        <p className="mt-2 max-w-lg text-sm text-cream/80">
          Anyone who registers through this link joins with your Member ID ({profile.member_id}) already filled in as their Sponsor ID.
        </p>
        <div className="mt-6 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <input
            readOnly
            aria-label="Referral link"
            value={referralLink}
            onFocus={(e) => e.target.select()}
            className="h-12 w-full min-w-0 rounded-full bg-cream/10 px-5 text-sm text-cream outline-hidden focus-visible:ring-3 focus-visible:ring-accent"
          />
          <button type="button" onClick={() => void copy()} className={`${goldButton} h-12`}>
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />} Copy link
          </button>
        </div>
      </section>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Team members", value: String(totals.members) },
          { label: "Active members", value: String(totals.active) },
          { label: "Team business volume", value: money(totals.volume) },
        ].map((c) => (
          <div key={c.label} className="rounded-[22px] bg-background p-6 shadow-soft">
            <p className="text-[11px] tracking-[0.06em] text-muted-foreground uppercase">{c.label}</p>
            <p className="mt-3 text-[1.6rem] leading-none font-medium">{c.value}</p>
          </div>
        ))}
      </div>

      <section className={`${panel} mt-4`}>
        <h2 className="text-xl font-medium">Team by level</h2>
        {levels.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Your team is empty for now. It fills in, level by level, as members join under you.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Level</th>
                  <th className={th}>Members</th>
                  <th className={th}>Active</th>
                  <th className={th}>Business volume</th>
                </tr>
              </thead>
              <tbody>
                {levels.map((l) => (
                  <tr key={l.level} className="border-b border-border last:border-0">
                    <td className={`${td} font-medium`}>Level {l.level}</td>
                    <td className={td}>{l.members}</td>
                    <td className={td}>{l.active}</td>
                    <td className={td}>{money(l.volume)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={`${panel} mt-4`}>
        <h2 className="text-xl font-medium">Your direct team</h2>
        {team.members.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Nobody has joined with your Member ID yet. Share your referral link to introduce your first member.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Member ID</th>
                  <th className={th}>Name</th>
                  <th className={th}>Joined</th>
                </tr>
              </thead>
              <tbody>
                {team.members.map((m) => (
                  <tr key={m.member_id} className="border-b border-border last:border-0">
                    <td className={`${td} font-medium`}>{m.member_id}</td>
                    <td className={td}>{m.full_name}</td>
                    <td className={`${td} text-muted-foreground`}>{day(m.joined_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {team.total > team.members.length && (
              <p className="mt-4 text-sm text-muted-foreground">
                Showing your {team.members.length} newest members of {team.total}.
              </p>
            )}
          </div>
        )}
      </section>
    </>
  );
}
