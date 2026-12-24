import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import { myStatusQuery } from "@/lib/plan.queries";

// Admin reads. The database refuses each of these for anyone who is not an admin;
// the redirect below only keeps non-admins off screens that would show nothing.
export const ADMIN_PAGE_SIZE = 50;

export async function ensureAdmin(queryClient: QueryClient, userId: string) {
  const status = await queryClient.ensureQueryData(myStatusQuery(userId));
  if (!status.isAdmin) throw redirect({ to: "/dashboard" });
}

const memberSchema = z.object({
  member_id: z.string(),
  full_name: z.string(),
  email: z.string().nullable(),
  mobile: z.string(),
  sponsor_id: z.string(),
  created_at: z.string(),
  activated_at: z.string().nullable(),
  blocked: z.boolean(),
  is_leader: z.boolean(),
  is_admin: z.boolean(),
  direct_members: z.number(),
  short_amount: z.number(),
  long_amount: z.number(),
  wallet_balance: z.number(),
});
export type AdminMember = z.infer<typeof memberSchema>;
const membersSchema = z.object({ total: z.number(), rows: z.array(memberSchema) });

export const adminMembersQuery = (search: string, page: number) =>
  queryOptions({
    queryKey: ["admin", "members", search, page],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_members", { p_search: search.slice(0, 100), p_offset: (page - 1) * ADMIN_PAGE_SIZE });
      if (error) throw new Error(error.message);
      return membersSchema.parse(data);
    },
  });

const reportSchema = z.object({
  members: z.number(),
  active_members: z.number(),
  deposits_approved: z.number(),
  deposits_pending: z.number(),
  deposits_pending_count: z.number(),
  activation_total: z.number(),
  topup_total: z.number(),
  short_principal: z.number(),
  long_principal: z.number(),
  monthly_roi_estimate: z.number(),
  wallet_credited: z.number(),
  wallet_outstanding: z.number(),
  withdrawals_paid: z.number(),
  withdrawals_net: z.number(),
  charges_collected: z.number(),
  withdrawals_pending: z.number(),
  withdrawals_pending_count: z.number(),
  by_method: z.array(z.object({ method: z.string(), count: z.number(), usd: z.number(), paid: z.number(), currency: z.string() })),
  months: z.array(z.object({ month: z.string(), new_members: z.number(), deposits: z.number(), withdrawals: z.number() })),
});

export const adminReportQuery = () =>
  queryOptions({
    queryKey: ["admin", "report"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_report");
      if (error) throw new Error(error.message);
      return reportSchema.parse(data);
    },
  });

export const adminInvestmentsQuery = (page: number) =>
  queryOptions({
    queryKey: ["admin", "investments", page],
    queryFn: async () => {
      const from = (page - 1) * ADMIN_PAGE_SIZE;
      const { data, error, count } = await supabase
        .from("investments")
        .select("id, txn_ref, account, source, amount, accrual_start, created_at, profiles(member_id, full_name)", { count: "exact" })
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, from + ADMIN_PAGE_SIZE - 1);
      if (error) throw new Error(error.message);
      return { rows: data ?? [], total: count ?? 0 };
    },
  });

/** Every reward milestone, switched-off ones included. */
export const adminMilestonesQuery = () =>
  queryOptions({
    queryKey: ["admin", "milestones"],
    queryFn: async () => {
      const { data, error } = await supabase.from("reward_milestones").select("id, kind, clients, volume_inr, title, active").order("kind").order("clients");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

export const pageSearch = (s: Record<string, unknown>): { page?: number } => {
  const page = Number(s["page"]);
  return Number.isInteger(page) && page > 1 ? { page } : {};
};
