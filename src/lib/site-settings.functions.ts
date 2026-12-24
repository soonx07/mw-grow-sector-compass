import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SiteSettings } from "@/lib/site-settings";

const DEFAULTS: SiteSettings = {
  memberIdPrefix: "MW",
  registrationOpen: true,
  siteBlocked: false,
  oneMobileOneId: true,
  popupEnabled: false,
  popupOnHome: true,
  popupOnDashboard: true,
  popupImageUrl: null,
  popupNote: "",
  newsEnabled: false,
  newsText: "",
  colorMain: null,
  colorHighlight: null,
  colorAccent: null,
  logoUrl: null,
  metaDescription: "",
  updatedAt: "",
};

// Public by design: every page needs these to draw itself, and the table holds nothing private.
// Falls back to the defaults when the database cannot be read, so the site never goes down with it.
export const getSiteSettings = createServerFn({ method: "GET" }).handler(async (): Promise<SiteSettings> => {
  try {
    const { readSiteSettings } = await import("./site-settings.server");
    return (await readSiteSettings()) ?? DEFAULTS;
  } catch (e) {
    console.error("site settings failed", e instanceof Error ? e.message : e);
    return DEFAULTS;
  }
});

/** The admin changes their own login email and/or password; the action password stands in for the current one. */
export const adminUpdateOwnLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        pin: z.string().min(1).max(12),
        email: z.string().trim().toLowerCase().email().max(255).optional(),
        password: z.string().min(8).max(72).optional(),
      })
      .refine((v) => v.email !== undefined || v.password !== undefined)
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; message: string }> => {
    const { error } = await context.supabase.rpc("admin_check_pin", { p_pin: data.pin });
    if (error) return { ok: false, message: error.message };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const changed = await supabaseAdmin.auth.admin.updateUserById(context.userId, {
      ...(data.email ? { email: data.email, email_confirm: true } : {}),
      ...(data.password ? { password: data.password } : {}),
    });
    if (changed.error) {
      console.error("admin login change failed", changed.error.message);
      return { ok: false, message: "This could not be saved. The email may be in use, or the password too common." };
    }
    return { ok: true };
  });
