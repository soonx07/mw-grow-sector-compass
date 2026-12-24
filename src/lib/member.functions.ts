import { createServerFn } from "@tanstack/react-start";

import { COMPANY_SPONSOR_ID, registrationCheckSchema } from "./member.schema";

type CheckResult =
  | { ok: true }
  | { ok: false; field: "sponsorId" | "mobile" | "form"; message: string };

// Public by design: runs before sign-up so the form can explain a wrong Sponsor ID or a used
// mobile number. Visitors have no access to profiles, so it reads with the admin client and
// returns only whether the Sponsor ID exists and whether the mobile number is used. The sign-up trigger enforces the same rules again.
export const checkRegistration = createServerFn({ method: "POST" })
  .inputValidator((d) => registrationCheckSchema.parse(d))
  .handler(async ({ data }): Promise<CheckResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const failed: CheckResult = { ok: false, field: "form", message: "We couldn't check your details. Please try again." };

    // A missing settings row or table means the defaults: open, one mobile per ID.
    const { data: site } = await supabaseAdmin.from("site_settings").select("registration_open, one_mobile_one_id").maybeSingle();
    if (site && !site.registration_open) return { ok: false, field: "form", message: "Registration is closed right now." };

    if (data.sponsorId !== COMPANY_SPONSOR_ID) {
      const { data: sponsor, error } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("member_id", data.sponsorId)
        .maybeSingle();
      if (error) {
        console.error("sponsor lookup failed", error.message);
        return failed;
      }
      if (!sponsor) return { ok: false, field: "sponsorId", message: "This Sponsor ID does not exist" };
    }

    if (site && !site.one_mobile_one_id) return { ok: true };
    const { data: taken, error } = await supabaseAdmin.from("profiles").select("id").eq("mobile", data.mobile).limit(1).maybeSingle();
    if (error) {
      console.error("mobile lookup failed", error.message);
      return failed;
    }
    if (taken) return { ok: false, field: "mobile", message: "This mobile number is already registered" };

    return { ok: true };
  });
