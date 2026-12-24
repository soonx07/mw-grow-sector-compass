import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { useState, type FormEvent } from "react";

import { MemberActionButtons, MemberActionDialog, type MemberAction } from "@/components/admin/MemberActions";
import { authField } from "@/components/member/AuthShell";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { Pager } from "@/components/member/Pager";
import { navyButton, PageHeader, panel, StatusBadge, td, th, theadRow } from "@/components/member/ui";
import { adminMembersQuery, ensureAdmin } from "@/lib/admin.queries";
import { Switch } from "@/components/ui/switch";
import { money } from "@/lib/plan";
import { planSettingsQuery } from "@/lib/plan.queries";

export const Route = createFileRoute("/_authenticated/admin_/members")({
  validateSearch: (s: Record<string, unknown>): { q?: string; page?: number } => {
    const page = Number(s["page"]);
    const q = typeof s["q"] === "string" ? s["q"].trim().slice(0, 100) : "";
    return { ...(q ? { q } : {}), ...(Number.isInteger(page) && page > 1 ? { page } : {}) };
  },
  head: () => ({ meta: [{ title: "Members — MW Grow Admin" }, { name: "robots", content: "noindex" }] }),
  loaderDeps: ({ search }) => ({ q: search.q ?? "", page: search.page ?? 1 }),
  beforeLoad: ({ context: { queryClient, user } }) => ensureAdmin(queryClient, user.id),
  loader: ({ context: { queryClient }, deps }) =>
    Promise.all([queryClient.ensureQueryData(adminMembersQuery(deps.q, deps.page)), queryClient.ensureQueryData(planSettingsQuery())]),
  component: MembersPage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function MembersPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const q = search.q ?? "";
  const page = search.page ?? 1;
  const { data } = useSuspenseQuery(adminMembersQuery(q, page));
  const { data: settings } = useSuspenseQuery(planSettingsQuery());
  const [text, setText] = useState(q);
  const [action, setAction] = useState<MemberAction | null>(null);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    const next = text.trim();
    void navigate({ to: ".", search: next ? { q: next } : {} });
  };

  return (
    <>
      <PageHeader eyebrow="Admin" title="Members" text={`${data.total} ${data.total === 1 ? "member" : "members"}${q ? ` matching “${q}”` : " registered"}.`} />
      <section className={`${panel} mt-6`}>
        <form onSubmit={onSearch} role="search" className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label htmlFor="member-search" className="sr-only">
            Search members
          </label>
          <input
            id="member-search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={100}
            placeholder="Search by name, Member ID, email or mobile"
            className={authField}
          />
          <button type="submit" className={`${navyButton} h-12`}>
            Search
          </button>
        </form>

        {data.rows.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">No members found.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[1180px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Member</th>
                  <th className={th}>Contact</th>
                  <th className={th}>Sponsor</th>
                  <th className={th}>Joined</th>
                  <th className={th}>Status</th>
                  <th className={th}>Short / Long</th>
                  <th className={th}>Wallet</th>
                  <th className={th}>Directs</th>
                  <th className={th}>Leader</th>
                  <th className={th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((m) => (
                  <tr key={m.member_id} className="border-b border-border align-middle last:border-0">
                    <td className={`${td} font-medium`}>
                      {m.member_id}
                      <span className="block max-w-[11rem] truncate text-xs font-normal text-muted-foreground">
                        {m.full_name}
                        {m.is_admin ? " · Admin" : ""}
                      </span>
                    </td>
                    <td className={td}>
                      <span className="block max-w-[13rem] truncate">{m.email ?? "—"}</span>
                      <span className="block text-xs text-muted-foreground">{m.mobile}</span>
                    </td>
                    <td className={td}>{m.sponsor_id}</td>
                    <td className={`${td} text-muted-foreground`}>{format(new Date(m.created_at), "d MMM yyyy")}</td>
                    <td className={td}>
                      {m.blocked ? (
                        <StatusBadge status="rejected" label="Blocked" />
                      ) : (
                        <StatusBadge status={m.activated_at ? "active" : "inactive"} label={m.activated_at ? "Active" : "Not active"} />
                      )}
                    </td>
                    <td className={td}>
                      {money(m.short_amount)}
                      <span className="block text-xs text-muted-foreground">{money(m.long_amount)}</span>
                    </td>
                    <td className={td}>{money(m.wallet_balance)}</td>
                    <td className={td}>{m.direct_members}</td>
                    <td className={td}>
                      <Switch checked={m.is_leader} onCheckedChange={() => setAction({ type: "leader", member: m })} aria-label="Leader" />
                    </td>
                    <td className="py-2.5">
                      <MemberActionButtons member={m} onAction={(type) => setAction({ type, member: m })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} total={data.total} onPage={(p) => void navigate({ to: ".", search: { ...(q ? { q } : {}), ...(p > 1 ? { page: p } : {}) } })} />
      </section>
      <MemberActionDialog
        action={action}
        activation={{ total: settings.activation_short + settings.activation_long, short: settings.activation_short, long: settings.activation_long }}
        onClose={() => setAction(null)}
      />
    </>
  );
}
