import { useQuery } from "@tanstack/react-query";
import { Megaphone, Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { siteSettingsQuery } from "@/lib/site-settings";

/** The admin's popup, shown once per browser session on the homepage and/or the member dashboard. */
export function SitePopup({ path }: { path: string }) {
  const { data: site } = useQuery(siteSettingsQuery());
  const [open, setOpen] = useState(false);
  const wanted =
    !!site && site.popupEnabled && (site.popupImageUrl !== null || site.popupNote.trim() !== "") && ((path === "/" && site.popupOnHome) || (path === "/dashboard" && site.popupOnDashboard));
  const seenKey = `mw-popup-${site?.updatedAt ?? ""}-${path}`;

  useEffect(() => {
    if (!wanted) {
      setOpen(false);
      return;
    }
    try {
      if (sessionStorage.getItem(seenKey)) return;
      sessionStorage.setItem(seenKey, "1");
    } catch {
      // Storage blocked: the popup simply shows on each visit.
    }
    setOpen(true);
  }, [wanted, seenKey]);

  if (!site || !wanted) return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90vh] overflow-y-auto p-0 sm:max-w-lg [&>button]:rounded-full [&>button]:bg-background [&>button]:p-1.5 [&>button]:opacity-100">
        <DialogTitle className="sr-only">Announcement</DialogTitle>
        {site.popupImageUrl && <img src={site.popupImageUrl} alt="" className="max-h-[60vh] w-full rounded-t-lg object-contain" />}
        {site.popupNote.trim() !== "" ? (
          <DialogDescription className="px-6 pt-2 pb-6 text-sm leading-relaxed whitespace-pre-line text-foreground">{site.popupNote}</DialogDescription>
        ) : (
          <DialogDescription className="sr-only">Announcement picture</DialogDescription>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** The admin's news line, scrolling across the top of the member dashboard. */
export function NewsTicker() {
  const { data: site } = useQuery(siteSettingsQuery());
  const [playing, setPlaying] = useState(false);
  // Decided after mount: the server cannot read the visitor's motion setting.
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  if (!site?.newsEnabled || site.newsText.trim() === "") return null;
  const text = site.newsText.trim();
  return (
    <section aria-label="News" className="mt-5 flex items-center gap-3 rounded-2xl bg-primary py-2.5 pr-2.5 pl-4 text-primary-foreground">
      <span className="inline-flex shrink-0 items-center gap-2 text-[11px] font-medium tracking-[0.1em] text-accent uppercase">
        <Megaphone className="size-4" strokeWidth={1.75} /> News
      </span>
      <div className="min-w-0 flex-1 overflow-hidden text-sm">
        {playing ? (
          <div className="animate-marquee flex w-max gap-16 whitespace-nowrap">
            <span>{text}</span>
            <span aria-hidden="true">{text}</span>
          </div>
        ) : (
          <p className="break-words">{text}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? "Pause news" : "Play news"}
        className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar-accent text-primary-foreground"
      >
        {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      </button>
    </section>
  );
}
