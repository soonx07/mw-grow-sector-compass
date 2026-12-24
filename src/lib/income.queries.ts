import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import { ADMIN_PAGE_SIZE } from "@/lib/admin.queries";
import type { LedgerFilters } from "@/lib/income";

// Income closing reads. The database limits each to what the caller may see.
const rowSchema = z.object({
  id: z.string(),
  claim_ref: z.string(),
  created_at: z.string(),
  income_type: z.string(),
  type_name: z.string(),
  frequency: z.string(),
  period_label: z.string(),
  closing_ref: z.string(),
  member_id: z.string(),
  full_name: z.string(),
  description: z.string(),
  lines_count: z.number(),
  total_amount: z.number(),
  default_deduction_pct: z.number(),
  deduction_pct: z.number().nullable(),
  deduction_amount: z.number().nullable(),
  net_amount: z.number().nullable(),
  wallet_txn_ref: z.string().nullable(),
  status: z.enum(["available", "submitted", "paid", "rejected"]),
  claimed_at: z.string().nullable(),
  decided_at: z.string().nullable(),
  admin_note: z.string().nullable(),
});
export type LedgerRow = z.infer<typeof rowSchema>;

const summarySchema = z.object({
  income_generated: z.number(),
  claims: z.number(),
  pending_claims: z.number(),
  unclaimed: z.number(),
  paid_total: z.number(),
  deductions: z.number(),
  credited: z.number(),
});
export type LedgerSummary = z.infer<typeof summarySchema>;
const ledgerSchema = z.object({ total: z.number(), summary: summarySchema, rows: z.array(rowSchema) });

export async function fetchLedger(filters: LedgerFilters, offset: number, limit: number) {
  const { data, error } = await supabase.rpc("income_ledger", { p_filters: filters, p_offset: offset, p_limit: limit });
  if (error) throw new Error(error.message);
  return ledgerSchema.parse(data);
}

/** One page of the payout ledger. Filters with scope "all" are the admin's view of every member. */
export const ledgerQuery = (userId: string, filters: LedgerFilters, page: number) =>
  queryOptions({
    queryKey: [...(filters["scope"] === "all" ? ["admin"] : ["member", userId]), "income", "ledger", filters, page],
    queryFn: () => fetchLedger(filters, (page - 1) * ADMIN_PAGE_SIZE, ADMIN_PAGE_SIZE),
  });

export const claimLinesQuery = (claimId: string) =>
  queryOptions({
    queryKey: ["income-lines", claimId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("income_lines")
        .select("id, amount, description")
        .eq("claim_id", claimId)
        .order("amount", { ascending: false })
        .order("id")
        .limit(500);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

export const incomeTypesQuery = () =>
  queryOptions({
    queryKey: ["admin", "income", "types"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("income_types")
        .select("code, name, frequency, closing_day, closing_time, one_time_at, auto_run, deduction_pct")
        .order("sort_order");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
export type IncomeType = Awaited<ReturnType<NonNullable<ReturnType<typeof incomeTypesQuery>["queryFn"]>>>[number];

const closingSchema = z.object({
  closing_ref: z.string(),
  income_type: z.string(),
  type_name: z.string(),
  frequency: z.string(),
  period_label: z.string(),
  run_at: z.string(),
  automatic: z.boolean(),
  total_users: z.number(),
  total_income: z.number(),
  pending_claims: z.number(),
  unclaimed: z.number(),
});

export const adminClosingsQuery = () =>
  queryOptions({
    queryKey: ["admin", "income", "closings"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_income_closings");
      if (error) throw new Error(error.message);
      return z.array(closingSchema).parse(data);
    },
  });

export const adminActionLogQuery = () =>
  queryOptions({
    queryKey: ["admin", "income", "log"],
    queryFn: async () => {
      const { data, error } = await supabase.from("admin_action_log").select("id, action, details, created_at").order("created_at", { ascending: false }).order("id").limit(30);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

export const notificationsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["notifications", userId],
    queryFn: async () => {
      const [list, unread] = await Promise.all([
        supabase.from("notifications").select("id, title, body, link, read_at, created_at").order("created_at", { ascending: false }).order("id").limit(20),
        supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
      ]);
      if (list.error) throw new Error(list.error.message);
      if (unread.error) throw new Error(unread.error.message);
      return { rows: list.data ?? [], unread: unread.count ?? 0 };
    },
  });
