import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";

import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { navyButton, PageHeader, panel } from "@/components/member/ui";
import { myProfileQuery, mySponsorQuery } from "@/lib/member.queries";
import { myStatusQuery } from "@/lib/plan.queries";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context: { queryClient, user } }) =>
    Promise.all([
      queryClient.ensureQueryData(myProfileQuery(user.id)),
      queryClient.ensureQueryData(mySponsorQuery(user.id)),
      queryClient.ensureQueryData(myStatusQuery(user.id)),
    ]),
  component: ProfilePage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function ProfilePage() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(myProfileQuery(user.id));
  const { data: sponsor } = useSuspenseQuery(mySponsorQuery(user.id));
  const { data: status } = useSuspenseQuery(myStatusQuery(user.id));
  if (!profile) return <MemberNotFound />;

  const rows = [
    { label: "Name", value: profile.full_name },
    { label: "Member ID", value: profile.member_id },
    { label: "Email", value: user.email ?? "—" },
    { label: "Mobile", value: profile.mobile },
    { label: "Sponsor", value: sponsor ? `${sponsor.member_id} (${sponsor.full_name})` : "—" },
    { label: "Joined", value: format(new Date(profile.created_at), "d MMM yyyy") },
    { label: "Membership", value: status.activatedAt ? `Active since ${format(new Date(status.activatedAt), "d MMM yyyy")}` : "Not active" },
  ];

  return (
    <>
      <PageHeader eyebrow="Profile" title="Your details" />
      <section className={`${panel} mt-6 max-w-2xl`}>
        <dl className="grid gap-4 text-sm">
          {rows.map((d) => (
            <div key={d.label} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
              <dt className="text-muted-foreground">{d.label}</dt>
              <dd className="font-medium break-words">{d.value}</dd>
            </div>
          ))}
        </dl>
        <Link to="/welcome" className={`${navyButton} mt-8`}>
          View welcome letter
        </Link>
      </section>
    </>
  );
}
