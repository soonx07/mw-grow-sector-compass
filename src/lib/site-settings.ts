import { queryOptions } from "@tanstack/react-query";

import { getSiteSettings } from "@/lib/site-settings.functions";

/** Website-wide settings the admin controls. Read by every page, signed in or not. */
export type SiteSettings = {
  memberIdPrefix: string;
  registrationOpen: boolean;
  siteBlocked: boolean;
  oneMobileOneId: boolean;
  popupEnabled: boolean;
  popupOnHome: boolean;
  popupOnDashboard: boolean;
  popupImageUrl: string | null;
  popupNote: string;
  newsEnabled: boolean;
  newsText: string;
  colorMain: string | null;
  colorHighlight: string | null;
  colorAccent: string | null;
  logoUrl: string | null;
  metaDescription: string;
  updatedAt: string;
};

export const DEFAULT_COLORS = { main: "#151f4a", highlight: "#f5b83d", accent: "#6a1b8a" };
export const DEFAULT_DESCRIPTION = "MW Grow is a business consulting partner for the education, finance, service, health product and retail sectors.";
export const POPUP_MAX_WORDS = 100;
export const wordCount = (text: string) => (text.trim() === "" ? 0 : text.trim().split(/\s+/).length);

const HEX = /^#[0-9a-fA-F]{6}$/;
export const isHexColor = (value: string) => HEX.test(value);

/** CSS that repaints the site in the admin's colours; empty when the defaults are in use. */
export function themeCss(s: Pick<SiteSettings, "colorMain" | "colorHighlight" | "colorAccent">) {
  const rules: string[] = [];
  if (s.colorMain && isHexColor(s.colorMain)) rules.push(`--navy:${s.colorMain};--navy-soft:color-mix(in oklch,${s.colorMain},white 10%)`);
  if (s.colorHighlight && isHexColor(s.colorHighlight)) rules.push(`--gold:${s.colorHighlight};--gold-deep:color-mix(in oklch,${s.colorHighlight},black 12%)`);
  if (s.colorAccent && isHexColor(s.colorAccent)) rules.push(`--purple:${s.colorAccent}`);
  return rules.length ? `:root{${rules.join(";")}}` : "";
}

export const siteSettingsQuery = () =>
  queryOptions({
    queryKey: ["site", "settings"],
    queryFn: () => getSiteSettings(),
    staleTime: 60_000,
  });
