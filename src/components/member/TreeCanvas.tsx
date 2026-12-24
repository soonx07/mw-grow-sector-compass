import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import { GitBranch, Minus, Plus, RotateCcw, UserRound } from "lucide-react";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { StatusBadge, navyButton } from "@/components/member/ui";
import { money } from "@/lib/plan";
import { treeListQuery, type TreeMember } from "@/lib/tree.queries";

export function MemberDetails({ member }: { member: TreeMember }) {
  return <div>
    <h3 className="text-lg font-medium break-words">{member.full_name}</h3>
    <p className="mt-1 text-sm text-purple">{member.member_id}</p>
    <div className="mt-3"><StatusBadge status={member.activated_at ? "active" : "inactive"} /></div>
    <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 text-xs">
      {[
        ["Joined", new Date(member.created_at).toLocaleDateString("en-GB")],
        ["Activated", member.activated_at ? new Date(member.activated_at).toLocaleDateString("en-GB") : "Not yet"],
        ["Short-Term", money(member.short_amount)], ["Long-Term", money(member.long_amount)],
        ["Total investment", money(member.short_amount + member.long_amount)], ["Approved top-ups", money(member.topup_amount)],
        ["Direct members", String(member.direct_members)], ["Downline members", String(member.team_members)],
        ["Downline business", money(member.team_volume)],
      ].map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="mt-1 font-medium">{value}</dd></div>)}
    </dl>
    <p className="mt-4 text-xs text-muted-foreground">Business amounts include approved investments only. Downline business excludes this member’s own investment.</p>
  </div>;
}

function Branch({ member, userId, initialOpen = false, onSelect }: { member: TreeMember; userId: string; initialOpen?: boolean; onSelect: (m: TreeMember) => void }) {
  const [open, setOpen] = useState(initialOpen);
  const children = useInfiniteQuery({ ...treeListQuery(userId, member.member_id), enabled: open && member.direct_members > 0 });
  return <div className="flex flex-col items-center px-3">
    <HoverCard openDelay={150}>
      <HoverCardTrigger asChild>
        <button type="button" aria-label={`${open ? "Collapse" : "Expand"} ${member.full_name} ${member.member_id}`} aria-expanded={open}
          onClick={() => { setOpen(!open); onSelect(member); }}
          className="w-56 rounded-2xl border border-border bg-background p-4 text-left shadow-soft outline-hidden focus-visible:ring-3 focus-visible:ring-purple hover:border-purple">
          <span className="flex items-center justify-between"><span className="grid size-9 place-items-center rounded-full bg-card text-purple"><UserRound className="size-4" /></span><StatusBadge status={member.activated_at ? "active" : "inactive"} /></span>
          <span className="mt-3 block truncate font-medium">{member.full_name}</span>
          <span className="mt-1 block text-xs text-purple">{member.member_id}</span>
          <span className="mt-3 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground"><span>{member.direct_members} direct members</span>{member.direct_members > 0 ? (open ? <Minus className="size-4" /> : <Plus className="size-4" />) : <span>No downline</span>}</span>
        </button>
      </HoverCardTrigger>
      <HoverCardContent className="w-80 rounded-2xl" side="right"><MemberDetails member={member} /></HoverCardContent>
    </HoverCard>
    {open && member.direct_members > 0 && <>
      <div className="h-8 w-px bg-purple/40" />
      {children.isPending ? <p role="status" className="text-sm">Loading direct members…</p> : children.isError ? <div className="text-center"><p className="text-sm text-destructive">Couldn’t load this branch.</p><button type="button" className={navyButton} onClick={() => void children.refetch()}>Retry branch</button></div> :
        <><div className="flex items-start border-t border-purple/40 pt-8">
          {children.data?.pages.flatMap(p => p.nodes).map(child => <Branch key={child.member_id} member={child} userId={userId} onSelect={onSelect} />)}
        </div>{children.hasNextPage && <button type="button" disabled={children.isFetchingNextPage} onClick={() => void children.fetchNextPage()} className={`${navyButton} mt-5`}>{children.isFetchingNextPage ? "Loading…" : "Load more direct members"}</button>}</>}
    </>}
  </div>;
}

export function TreeCanvas({ root, userId }: { root: TreeMember; userId: string }) {
  const [selected, setSelected] = useState(root);
  return <div className="mt-5">
    <TransformWrapper initialScale={0.85} minScale={0.15} maxScale={2} centerOnInit wheel={{ step: 0.06 }} panning={{ excluded: ["button"] }} doubleClick={{ disabled: true }}>
      {({ zoomIn, zoomOut, resetTransform }) => <>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><p className="flex items-center gap-2 text-xs text-muted-foreground"><GitBranch className="size-4" />Drag to move · Scroll or pinch to zoom · Click a member to expand</p>
          <div className="flex gap-2">{[{ label: "Zoom in", icon: Plus, action: () => zoomIn() }, { label: "Zoom out", icon: Minus, action: () => zoomOut() }, { label: "Reset view", icon: RotateCcw, action: () => resetTransform() }].map(c => <button key={c.label} type="button" aria-label={c.label} onClick={c.action} className="grid size-10 place-items-center rounded-full border border-border bg-background text-primary"><c.icon className="size-4" /></button>)}</div></div>
        <div role="region" aria-label="Genealogy canvas" className="h-[560px] overflow-hidden rounded-2xl border border-border bg-card">
          <TransformComponent wrapperStyle={{ width: "100%", height: "100%", touchAction: "none" }} contentStyle={{ padding: "48px" }}>
            <Branch member={root} userId={userId} initialOpen onSelect={setSelected} />
          </TransformComponent>
        </div>
      </>}
    </TransformWrapper>
    <section aria-label="Selected member details" className="mt-4 rounded-2xl border border-border bg-background p-5"><MemberDetails member={selected} /></section>
  </div>;
}