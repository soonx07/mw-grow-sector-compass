import { createServerFn } from "@tanstack/react-start";

import { contactSchema, newsletterSchema } from "./contact.schema";

// Public by design: anyone may send an enquiry. Visitors can never read the tables.
export const submitContact = createServerFn({ method: "POST" })
  .inputValidator((d) => contactSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("contact_submissions")
      .insert({
        name: data.name,
        email: data.email,
        phone: data.phone || null,
        company: data.company || null,
        sector: data.sector || null,
        message: data.message,
      })
      .select("id")
      .single();
    if (error) {
      console.error("contact_submissions insert failed", error.message);
      return { ok: false as const };
    }
    return { ok: true as const, id: row.id };
  });

export const subscribeNewsletter = createServerFn({ method: "POST" })
  .inputValidator((d) => newsletterSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("newsletter_subscribers")
      .upsert({ email: data.email }, { onConflict: "email", ignoreDuplicates: true });
    if (error) {
      console.error("newsletter_subscribers insert failed", error.message);
      return { ok: false as const };
    }
    return { ok: true as const };
  });
