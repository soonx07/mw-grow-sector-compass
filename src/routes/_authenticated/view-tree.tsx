import { useInfiniteQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { Search } from "lucide-react";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { PageHeader, panel, navyButton, StatusBadge } from "@/components/member/ui";
import { TreeCanvas } from "@/components/member/TreeCanvas";
import { treeRootQuery, treeListQuery, type TreeMember } from "@/lib/tree.queries";

export const Route = createFileRoute("/_authenticated/view-tree")({
  validateSearch: z.object({ q: z.string().optional() }),
  head: () => ({ meta: [{ title: "View Tree — MW Grow" }, { name: "description", content: "Explore your MW Grow genealogy and downline business." }, { property: "og:title", content: "View Tree — MW Grow" }, { property: "og:description", content: "Explore your own team genealogy." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context: { queryClient, user } }) => queryClient.ensureQueryData(treeRootQuery(user.id)),
  component: TreePage, errorComponent: MemberError, notFoundComponent: MemberNotFound,
});

function TreePage() {
  const { user } = Route.useRouteContext();
  const { data } = useSuspenseQuery(treeRootQuery(user.id));
  const { q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const query = (q ?? "").trim().slice(0, 100);
  const [focused, setFocused] = useState<TreeMember | null>(null);
  const results = useInfiniteQuery({ ...treeListQuery(user.id, null, query), enabled: !!query });
  const root = data.nodes[0];
  if (!root) return <MemberNotFound />;
  return <>
    <PageHeader eyebrow="My team" title="View Tree" text="Your genealogy starts with you. Expand members to explore your downline and hover over a card for business details." />
    <section className={`${panel} mt-6`}>
      <form className="flex flex-wrap gap-3" onSubmit={e => { e.preventDefault(); const value = String(new FormData(e.currentTarget).get("search") ?? "").trim(); setFocused(null); void navigate({ search: value ? { q: value } : {} }); }}>
        <label className="flex min-w-0 flex-1 items-center gap-3 rounded-full border border-border px-4"><Search className="size-4 shrink-0 text-purple" /><input key={q} name="search" aria-label="Search your team by name or Member ID" maxLength={100} defaultValue={q ?? ""} placeholder="Search name or Member ID" className="h-11 w-full min-w-0 bg-transparent text-sm outline-hidden" /></label>
        <button type="submit" className={navyButton}>Search team</button>
        {(query || focused) && <button type="button" className={navyButton} onClick={() => { setFocused(null); void navigate({ search: {} }); }}>Back to my tree</button>}
      </form>
      <p className="mt-3 text-xs text-muted-foreground">Only you and your downline are searchable. Uplines and other teams are not available. Private contact and payment details are not shared.</p>
      {query && <section aria-label="Team search results" className="mt-5">
        {results.isPending ? <p role="status">Searching your team…</p> : results.isError ? <div><p className="text-destructive">Couldn’t search your team.</p><button type="button" onClick={() => void results.refetch()} className={navyButton}>Retry search</button></div> : <>
          <p className="text-sm text-muted-foreground">{results.data?.pages[0]?.total ?? 0} matching members in your team</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">{results.data?.pages.flatMap(p => p.nodes).map(m => <button type="button" key={m.member_id} onClick={() => setFocused(m)} aria-label={`View subtree ${m.full_name} ${m.member_id}`} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border p-4 text-left hover:border-purple"><span className="min-w-0"><span className="block truncate text-sm font-medium">{m.full_name}</span><span className="text-xs text-purple">{m.member_id}</span></span><StatusBadge status={m.activated_at ? "active" : "inactive"} /></button>)}</div>
          {results.hasNextPage && <button type="button" disabled={results.isFetchingNextPage} onClick={() => void results.fetchNextPage()} className={`${navyButton} mt-3`}>More search results</button>}
        </>}
      </section>}
      {focused && <p className="mt-5 text-sm font-medium">Viewing {focused.full_name}’s subtree</p>}
      <TreeCanvas key={(focused ?? root).member_id} root={focused ?? root} userId={user.id} />
    </section>
  </>;
}