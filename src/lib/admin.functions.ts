import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

// Account actions that need the service key (sign-in, password, ban, email). Each one first asks the
// database, as the caller, to confirm the caller is an admin and the action password is right;
// only then is the admin client loaded.
const target = { memberId: z.string().trim().toUpperCase().regex(/^[A-Z]{2,5}[0-9]{6,10}$/), pin: z.string().min(1).max(12) };

type Failed = { ok: false; message: string };
const failed = (message: string): Failed => ({ ok: false, message });

async function memberForAction(supabase: SupabaseClient<Database>, memberId: string, pin: string) {
  const { data, error } = await supabase.rpc("admin_member_for_action", { p_member_id: memberId, p_pin: pin });
  const row = data?.[0];
  if (error || !row) return failed(error?.message ?? "No member has this Member ID");
  return { ok: true as const, userId: row.user_id, isAdmin: row.is_admin };
}

/** One-time sign-in token for a member's account, used by the /direct-login tab. */
export const adminDirectLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object(target).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true; token: string } | Failed> => {
    const member = await memberForAction(context.supabase, data.memberId, data.pin);
    if (!member.ok) return member;
    if (member.isAdmin) return failed("Direct login is not available for admin accounts");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const user = await supabaseAdmin.auth.admin.getUserById(member.userId);
    const email = user.data.user?.email;
    if (user.error || !email) return failed("This member's account could not be opened");
    const link = await supabaseAdmin.auth.admin.generateLink({ type: "magiclink", email });
    const token = link.data.properties?.hashed_token;
    if (link.error || !token) {
      console.error("direct login failed", link.error?.message);
      return failed("This member's account could not be opened. A blocked member must be unblocked first.");
    }
    return { ok: true, token };
  });

export const adminResetPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ ...target, password: z.string().min(8).max(72) }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true } | Failed> => {
    const member = await memberForAction(context.supabase, data.memberId, data.pin);
    if (!member.ok) return member;
    if (member.isAdmin && member.userId !== context.userId) return failed("Another admin's password cannot be reset here");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(member.userId, { password: data.password });
    if (error) {
      console.error("password reset failed", error.message);
      return failed("This password was refused. Choose a longer, less common one.");
    }
    return { ok: true };
  });

export const adminSetBlocked = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ ...target, blocked: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true } | Failed> => {
    const { data: userId, error } = await context.supabase.rpc("admin_set_member_blocked", {
      p_member_id: data.memberId,
      p_blocked: data.blocked,
      p_pin: data.pin,
    });
    if (error || !userId) return failed(error?.message ?? "No member has this Member ID");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Also stops the member signing in or renewing a session.
    const ban = await supabaseAdmin.auth.admin.updateUserById(userId, { ban_duration: data.blocked ? "876000h" : "none" });
    if (ban.error) {
      console.error("ban change failed", ban.error.message);
      return failed("The member was marked, but their sign-in could not be changed. Please try again.");
    }
    return { ok: true };
  });

export const adminUpdateMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        ...target,
        fullName: z.string().trim().min(1).max(100),
        mobile: z.string().trim().min(7).max(20),
        email: z.string().trim().toLowerCase().email().max(255),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<{ ok: true } | Failed> => {
    const { data: userId, error } = await context.supabase.rpc("admin_update_member", {
      p_member_id: data.memberId,
      p_full_name: data.fullName,
      p_mobile: data.mobile,
      p_pin: data.pin,
    });
    if (error || !userId) return failed(error?.message ?? "No member has this Member ID");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const user = await supabaseAdmin.auth.admin.getUserById(userId);
    if (user.data.user?.email?.toLowerCase() !== data.email) {
      const changed = await supabaseAdmin.auth.admin.updateUserById(userId, { email: data.email, email_confirm: true });
      if (changed.error) {
        console.error("email change failed", changed.error.message);
        return failed("Name and mobile were saved, but this email could not be used. It may belong to another member.");
      }
    }
    return { ok: true };
  });
