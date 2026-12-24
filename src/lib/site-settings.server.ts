import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import type { SiteSettings } from "@/lib/site-settings";

const WEEK = 7 * 24 * 3600;

/** Reads the settings as a visitor would (publishable key), with week-long links to the pictures. */
export async function readSiteSettings(): Promise<SiteSettings | null> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return null;
  const supabase = createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    // Opaque sb_ keys aren't JWTs; send only apikey, not the default Authorization bearer.
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
  const { data: s, error } = await supabase.from("site_settings").select("*").maybeSingle();
  if (error || !s) return null;
  const publicUrl = (process.env["VITE_SUPABASE_URL"] || url).replace(/\/+$/, "");
  const sign = async (path: string | null) => {
    if (!path) return null;
    const { data } = await supabase.storage.from("site-assets").createSignedUrl(path, WEEK);
    // The link must be reachable from the browser, which may use another address than the server.
    return data?.signedUrl ? data.signedUrl.replace(url.replace(/\/+$/, ""), publicUrl) : null;
  };
  const [popupImageUrl, logoUrl] = await Promise.all([sign(s.popup_image_path), sign(s.logo_path)]);
  return {
    memberIdPrefix: s.member_id_prefix,
    registrationOpen: s.registration_open,
    siteBlocked: s.site_blocked,
    oneMobileOneId: s.one_mobile_one_id,
    popupEnabled: s.popup_enabled,
    popupOnHome: s.popup_on_home,
    popupOnDashboard: s.popup_on_dashboard,
    popupImageUrl,
    popupNote: s.popup_note,
    newsEnabled: s.news_enabled,
    newsText: s.news_text,
    colorMain: s.color_main,
    colorHighlight: s.color_highlight,
    colorAccent: s.color_accent,
    logoUrl,
    metaDescription: s.meta_description,
    updatedAt: s.updated_at,
  };
}
