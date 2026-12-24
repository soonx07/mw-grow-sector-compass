import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { Printer } from "lucide-react";

import { mwGrowMarkPng as emblem } from "@/assets/media";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { myProfileQuery, mySponsorQuery } from "@/lib/member.queries";
import { site } from "@/lib/site";

export const Route = createFileRoute("/_authenticated/welcome")({
  head: () => ({ meta: [{ title: "Welcome Letter — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(myProfileQuery(context.user.id)),
      context.queryClient.ensureQueryData(mySponsorQuery(context.user.id)),
    ]),
  component: WelcomePage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function WelcomePage() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(myProfileQuery(user.id));
  const { data: sponsor } = useSuspenseQuery(mySponsorQuery(user.id));
  if (!profile) return <MemberNotFound />;

  const details = [
    { label: "Member ID", value: profile.member_id },
    { label: "Sponsor ID", value: sponsor ? `${sponsor.member_id} (${sponsor.full_name})` : "—" },
    { label: "Email", value: user.email ?? "—" },
    { label: "Mobile", value: profile.mobile },
    { label: "Date of joining", value: format(new Date(profile.created_at), "d MMMM yyyy") },
  ];

  return (
    <div className="site-container max-w-3xl pt-6 pb-16 print:p-0">
      <article className="overflow-hidden rounded-[22px] bg-background shadow-soft print:rounded-none print:shadow-none">
        <div className="bg-brand-gradient h-2" />
        <div className="p-7 md:p-12">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
            <div className="flex items-center gap-3">
              <img src={emblem.url} alt="" width={448} height={240} className="h-12 w-auto" />
              <div>
                <p className="text-xl leading-none font-medium">{site.name}</p>
                <p className="mt-1.5 text-[11px] tracking-[0.12em] text-muted-foreground uppercase">{site.tagline}</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">{format(new Date(profile.created_at), "d MMMM yyyy")}</p>
          </div>

          <p className="mt-8 text-[11px] font-medium tracking-[0.12em] text-purple uppercase">Welcome letter</p>
          <h1 className="mt-3 text-[1.9rem] leading-tight font-medium md:text-[2.4rem]">Welcome to {site.name}, {profile.full_name}</h1>

          <div className="mt-6 grid gap-4 text-[15px] leading-relaxed text-foreground/85">
            <p>Dear {profile.full_name},</p>
            <p>
              Congratulations, and thank you for joining the {site.name} family. Your registration is complete and your member
              account is now open.
            </p>
            <p>Please keep the details below safe. You will need your Member ID whenever you contact us or introduce a new member.</p>
          </div>

          <dl className="mt-7 grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2">
            {details.map((d) => (
              <div key={d.label} className="bg-card p-4 last:sm:col-span-2">
                <dt className="text-[11px] tracking-[0.06em] text-muted-foreground uppercase">{d.label}</dt>
                <dd className="mt-1 text-base font-medium break-words">{d.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-7 grid gap-4 text-[15px] leading-relaxed text-foreground/85">
            <p>
              From your dashboard you can share your personal referral link and follow every member you introduce. We wish you
              steady growth and lasting success with us.
            </p>
            <p>
              Warm regards,
              <br />
              <span className="font-medium text-foreground">Team {site.name}</span>
            </p>
          </div>

          <div className="mt-9 flex flex-wrap gap-3 print:hidden">
            <Link
              to="/dashboard"
              className="inline-flex h-12 items-center rounded-full bg-accent px-7 text-sm font-medium text-accent-foreground transition-colors hover:bg-gold-deep"
            >
              Go to Dashboard
            </Link>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-12 items-center gap-2 rounded-full border border-foreground/15 px-6 text-sm font-medium transition-colors hover:bg-card"
            >
              <Printer className="size-4" /> Print letter
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}
