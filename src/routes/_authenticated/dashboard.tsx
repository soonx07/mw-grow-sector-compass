import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { CalendarDays, Check, Copy, IdCard, UserCheck, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { myProfileQuery, mySponsorQuery, myTeamQuery } from "@/lib/member.queries";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Member Dashboard — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(myProfileQuery(context.user.id)),
      context.queryClient.ensureQueryData(mySponsorQuery(context.user.id)),
      context.queryClient.ensureQueryData(myTeamQuery(context.user.id)),
    ]),
  component: DashboardPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

const day = (iso: string) => format(new Date(iso), "d MMM yyyy");

function DashboardPage() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(myProfileQuery(user.id));
  const { data: sponsor } = useSuspenseQuery(mySponsorQuery(user.id));
  const { data: team } = useSuspenseQuery(myTeamQuery(user.id));
  const [copied, setCopied] = useState(false);
  if (!profile) return <MemberNotFound />;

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

  const cards = [
    { label: "Member ID", value: profile.member_id, note: "Share this as a Sponsor ID", icon: IdCard },
    { label: "Sponsor", value: sponsor?.member_id ?? "—", note: sponsor?.full_name ?? "", icon: UserCheck },
    { label: "Direct team", value: String(team.total), note: team.total === 1 ? "member introduced" : "members introduced", icon: Users },
    { label: "Member since", value: day(profile.created_at), note: "Date of joining", icon: CalendarDays },
  ];

  return (
    <div className="site-container pt-6 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-[0.12em] text-purple uppercase">Member dashboard</p>
          <h1 className="mt-2 text-[2rem] leading-tight font-medium break-words md:text-[2.5rem]">Hello, {profile.full_name}</h1>
        </div>
        <Link to="/welcome" className="text-sm font-medium text-purple underline-offset-4 hover:underline">
          View welcome letter
        </Link>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-[22px] bg-background p-6 shadow-soft">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] tracking-[0.06em] text-muted-foreground uppercase">{c.label}</p>
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-card text-purple">
                <c.icon className="size-[18px]" strokeWidth={1.75} />
              </span>
            </div>
            <p className="mt-5 text-[1.6rem] leading-none font-medium">{c.value}</p>
            <p className="mt-2 min-h-5 truncate text-sm text-muted-foreground">{c.note}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <section className="rounded-[22px] bg-primary p-6 text-primary-foreground md:p-8">
          <h2 className="text-xl font-medium">Your referral link</h2>
          <p className="mt-2 max-w-lg text-sm text-cream/80">
            Anyone who registers through this link joins with your Member ID already filled in as their Sponsor ID.
          </p>
          <div className="mt-6 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <input
              readOnly
              aria-label="Referral link"
              value={referralLink}
              onFocus={(e) => e.target.select()}
              className="h-12 w-full min-w-0 rounded-full bg-cream/10 px-5 text-sm text-cream outline-hidden focus-visible:ring-3 focus-visible:ring-accent"
            />
            <button
              type="button"
              onClick={() => void copy()}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-accent px-6 text-sm font-medium text-accent-foreground transition-colors hover:bg-gold-deep"
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />} Copy link
            </button>
          </div>
        </section>

        <section className="rounded-[22px] bg-background p-6 shadow-soft md:p-8">
          <h2 className="text-xl font-medium">Your details</h2>
          <dl className="mt-5 grid gap-4 text-sm">
            {[
              { label: "Name", value: profile.full_name },
              { label: "Email", value: user.email ?? "—" },
              { label: "Mobile", value: profile.mobile },
            ].map((d) => (
              <div key={d.label} className="grid grid-cols-[5rem_minmax(0,1fr)] gap-3">
                <dt className="text-muted-foreground">{d.label}</dt>
                <dd className="font-medium break-words">{d.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <section className="mt-4 rounded-[22px] bg-background p-6 shadow-soft md:p-8">
        <h2 className="text-xl font-medium">Your direct team</h2>
        {team.members.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Nobody has joined with your Member ID yet. Share your referral link to introduce your first member.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-[11px] tracking-[0.06em] text-muted-foreground uppercase">
                  <th className="py-3 pr-4 font-medium">Member ID</th>
                  <th className="py-3 pr-4 font-medium">Name</th>
                  <th className="py-3 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody>
                {team.members.map((m) => (
                  <tr key={m.member_id} className="border-b border-border last:border-0">
                    <td className="py-3.5 pr-4 font-medium">{m.member_id}</td>
                    <td className="py-3.5 pr-4">{m.full_name}</td>
                    <td className="py-3.5 text-muted-foreground">{day(m.joined_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {team.total > team.members.length && (
              <p className="mt-4 text-sm text-muted-foreground">Showing your {team.members.length} newest members of {team.total}.</p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
