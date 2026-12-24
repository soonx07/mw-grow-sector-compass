import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { istDateTime } from "@/lib/income";
import { notificationsQuery } from "@/lib/income.queries";

const LINKS = ["/income", "/payout-ledger", "/admin/income-closing", "/admin/payout-ledger"] as const;
type NoticeLink = (typeof LINKS)[number];
const asLink = (link: string | null): NoticeLink | null => LINKS.find((l) => l === link) ?? null;

/** Notices for the signed-in person; admins also get the admin notices. Opening the list marks them read. */
export function NotificationBell({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const { data } = useQuery(notificationsQuery(userId));
  const markRead = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("mark_notifications_read");
      if (error) throw new Error(error.message);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications", userId] }),
  });
  const unread = data?.unread ?? 0;
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next && unread > 0) markRead.mutate();
      }}
    >
      <PopoverTrigger asChild>
        <button type="button" aria-label={`Notifications, ${unread} unread`} className="relative grid size-9 shrink-0 place-items-center rounded-full border border-border bg-background">
          <Bell className="size-4" strokeWidth={1.75} />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-medium text-white">{unread > 9 ? "9+" : unread}</span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <p className="border-b border-border px-4 py-3 text-sm font-medium">Notifications</p>
        {!data || data.rows.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">Nothing yet.</p>
        ) : (
          <ul className="max-h-[60vh] divide-y divide-border overflow-y-auto">
            {data.rows.map((n) => {
              const to = asLink(n.link);
              const body = (
                <>
                  <span className="flex items-center gap-2 text-sm font-medium">
                    {n.read_at === null && <span aria-label="Unread" className="size-1.5 shrink-0 rounded-full bg-destructive" />}
                    {n.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-foreground/75">{n.body}</span>
                  <span className="mt-1 block text-[11px] text-muted-foreground">{istDateTime(n.created_at)}</span>
                </>
              );
              return (
                <li key={n.id}>
                  {to ? (
                    <Link to={to} onClick={() => setOpen(false)} className="block px-4 py-3 hover:bg-card">
                      {body}
                    </Link>
                  ) : (
                    <div className="px-4 py-3">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
