import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { useState, type FormEvent } from "react";

import { authField } from "@/components/member/AuthShell";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { Pager } from "@/components/member/Pager";
import { navyButton, PageHeader, panel, StatusBadge, td, th, theadRow } from "@/components/member/ui";
import { adminMembersQuery, ensureAdmin } from "@/lib/admin.queries";
import { money } from "@/lib/plan";

export const Route = createFileRoute("/_authenticated/admin_/members")({
  validateSearch: (s: Record<string, unknown>): { q?: string; page?: number } => {
    const page = Number(s["page"]);
    const q = typeof s["q"] === "string" ? s["q"].trim().slice(0, 100) : "";
    return { ...(q ? { q } : {}), ...(Number.isInteger(page) && page > 1 ? { page } : {}) };
  },
  head: () => ({ meta: [{ title: "Members — MW Grow Admin" }, { name: "robots", content: "noindex" }] }),
  loaderDeps: ({ search }) => ({ q: search.q ?? "", page: search.page ?? 1 }),
  beforeLoad: ({ context: { queryClient, user } }) => ensureAdmin(queryClient, user.id),
  loader: ({ context: { queryClient }, deps }) => queryClient.ensureQueryData(adminMembersQuery(deps.q, deps.page)),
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
  const [text, setText] = useState(q);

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
            <table className="w-full min-w-[1080px] text-left text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Member</th>
                  <th className={th}>Email</th>
                  <th className={th}>Mobile</th>
                  <th className={th}>Sponsor</th>
                  <th className={th}>Joined</th>
                  <th className={th}>Status</th>
                  <th className={th}>Short-Term</th>
                  <th className={th}>Long-Term</th>
                  <th className={th}>Wallet</th>
                  <th className={th}>Directs</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((m) => (
                  <tr key={m.member_id} className="border-b border-border align-top last:border-0">
                    <td className={`${td} font-medium`}>
                      {m.member_id}
                      <span className="block text-xs font-normal text-muted-foreground">{m.full_name}</span>
                    </td>
                    <td className="max-w-[14rem] py-3.5 pr-4 break-all">{m.email ?? "—"}</td>
                    <td className={td}>{m.mobile}</td>
                    <td className={td}>{m.sponsor_id}</td>
                    <td className={`${td} text-muted-foreground`}>{format(new Date(m.created_at), "d MMM yyyy")}</td>
                    <td className={td}>
                      <StatusBadge status={m.activated_at ? "active" : "inactive"} label={m.activated_at ? "Active" : "Not active"} />
                    </td>
                    <td className={td}>{money(m.short_amount)}</td>
                    <td className={td}>{money(m.long_amount)}</td>
                    <td className={td}>{money(m.wallet_balance)}</td>
                    <td className={td}>{m.direct_members}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} total={data.total} onPage={(p) => void navigate({ to: ".", search: { ...(q ? { q } : {}), ...(p > 1 ? { page: p } : {}) } })} />
      </section>
    </>
  );
}
