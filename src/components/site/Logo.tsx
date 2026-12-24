import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { mwGrowMarkPng as emblem } from "@/assets/media";
import { siteSettingsQuery } from "@/lib/site-settings";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  const { data: site } = useQuery(siteSettingsQuery());
  return (
    <Link to="/" aria-label="MW Grow home" className={cn("inline-flex items-center gap-3", className)}>
      <span className="grid h-12 shrink-0 place-items-center rounded-full bg-background px-3.5 shadow-soft">
        {site?.logoUrl ? <img src={site.logoUrl} alt="" className="h-8 w-auto max-w-28 object-contain" /> : <img src={emblem.url} alt="" width={448} height={240} className="h-8 w-auto" />}
      </span>
      <span className="text-[1.6rem] leading-none font-medium tracking-tight">MW Grow</span>
    </Link>
  );
}
