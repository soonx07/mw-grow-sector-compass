import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { PayMethod } from "@/lib/plan";

// Browser reads for the signed-in member. Access rules in the database limit each to the caller
// (admins see everyone's payments).
const fail = (message: string): never => {
  throw new Error(message);
};

export const planSettingsQuery = () =>
  queryOptions({
    queryKey: ["plan", "settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("plan_settings").select("*").single();
      if (error) fail(error.message);
      return data!;
    },
  });

export const brokerageLevelsQuery = () =>
  queryOptions({
    queryKey: ["plan", "brokerage-levels"],
    queryFn: async () => {
      const { data, error } = await supabase.from("brokerage_levels").select("level, percent").order("level");
      if (error) fail(error.message);
      return data ?? [];
    },
  });

export const milestonesQuery = () =>
  queryOptions({
    queryKey: ["plan", "milestones"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reward_milestones")
        .select("id, kind, clients, volume_inr, title")
        .eq("active", true)
        .order("clients");
      if (error) fail(error.message);
      return data ?? [];
    },
  });

export const myStatusQuery = (userId: string) =>
  queryOptions({
    queryKey: ["member", userId, "status"],
    queryFn: async () => {
      const [profile, admin] = await Promise.all([
        supabase.from("profiles").select("activated_at, blocked_at, is_leader").eq("id", userId).maybeSingle(),
        supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
      ]);
      if (profile.error) fail(profile.error.message);
      if (admin.error) fail(admin.error.message);
      return {
        activatedAt: profile.data?.activated_at ?? null,
        blocked: (profile.data?.blocked_at ?? null) !== null,
        isLeader: profile.data?.is_leader === true,
        isAdmin: admin.data === true,
      };
    },
  });

export const myPaymentsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["member", userId, "payments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payment_requests")
        .select("id, txn_ref, kind, account, amount, payment_reference, method, paid_amount, paid_currency, usd_inr_rate, status, admin_note, created_at, decided_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(200);
      if (error) fail(error.message);
      return data ?? [];
    },
  });

export const myInvestmentsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["member", userId, "investments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("investments")
        .select("id, txn_ref, account, source, amount, accrual_start, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(500);
      if (error) fail(error.message);
      const rows = data ?? [];
      const sum = (pick: (r: (typeof rows)[number]) => boolean) =>
        Math.round(rows.filter(pick).reduce((s, r) => s + r.amount, 0) * 100) / 100;
      return {
        rows,
        short: sum((r) => r.account === "short"),
        long: sum((r) => r.account === "long"),
        topups: sum((r) => r.source === "topup"),
      };
    },
  });

export const myTeamLevelsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["member", userId, "team-levels"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_team_levels");
      if (error) fail(error.message);
      return data ?? [];
    },
  });

export const adminOverviewQuery = () =>
  queryOptions({
    queryKey: ["admin", "overview"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_overview");
      if (error) fail(error.message);
      return data?.[0] ?? null;
    },
  });

export const adminPaymentsQuery = (status: "pending" | "decided") =>
  queryOptions({
    queryKey: ["admin", "payments", status],
    queryFn: async () => {
      let q = supabase
        .from("payment_requests")
        .select("id, txn_ref, kind, account, amount, payment_reference, method, paid_amount, paid_currency, usd_inr_rate, status, admin_note, created_at, decided_at, profiles(member_id, full_name)");
      q = status === "pending" ? q.eq("status", "pending").order("created_at") : q.neq("status", "pending").order("decided_at", { ascending: false });
      const { data, error } = await q.order("id").limit(100);
      if (error) fail(error.message);
      return data ?? [];
    },
  });

/** Where members send money. Scanner photos are private, so each gets a short-lived link. */
export const paymentMethodsQuery = () =>
  queryOptions({
    queryKey: ["plan", "methods"],
    staleTime: 20 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from("payment_methods").select("method, enabled, pay_to, details, qr_path");
      if (error) fail(error.message);
      return Promise.all(
        (data ?? []).map(async (m) => {
          const signed = m.qr_path ? await supabase.storage.from("payment-qr").createSignedUrl(m.qr_path, 3600) : null;
          return { ...m, method: m.method as PayMethod, qrUrl: signed?.data?.signedUrl ?? null };
        }),
      );
    },
  });

export const myWalletQuery = (userId: string) =>
  queryOptions({
    queryKey: ["member", userId, "wallet"],
    queryFn: async () => {
      const [balance, entries] = await Promise.all([
        supabase.rpc("get_my_wallet_balance"),
        supabase
          .from("wallet_entries")
          .select("id, txn_ref, kind, amount, note, created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .order("id")
          .limit(100),
      ]);
      if (balance.error) fail(balance.error.message);
      if (entries.error) fail(entries.error.message);
      return { balance: balance.data ?? 0, entries: entries.data ?? [] };
    },
  });

const WITHDRAWAL_FIELDS =
  "id, txn_ref, amount, charge_pct, charge_amount, net_amount, method, usd_inr_rate, payout_amount, payout_currency, payout_details, status, admin_note, payout_reference, created_at, decided_at";

export const myWithdrawalsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["member", userId, "withdrawals"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("withdrawal_requests")
        .select(WITHDRAWAL_FIELDS)
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(200);
      if (error) fail(error.message);
      return data ?? [];
    },
  });

export const adminWithdrawalsQuery = (status: "pending" | "decided") =>
  queryOptions({
    queryKey: ["admin", "withdrawals", status],
    queryFn: async () => {
      let q = supabase.from("withdrawal_requests").select(`${WITHDRAWAL_FIELDS}, profiles(member_id, full_name)`);
      q = status === "pending" ? q.eq("status", "pending").order("created_at") : q.neq("status", "pending").order("decided_at", { ascending: false });
      const { data, error } = await q.order("id").limit(100);
      if (error) fail(error.message);
      return data ?? [];
    },
  });
