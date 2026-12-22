import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { heroConsultingMp4 as heroVideo } from "@/assets/media";
import { heroConsultingJpg as heroConsulting } from "@/assets/media";
import { heroFinanceJpg as heroFinance } from "@/assets/media";
import { heroGrowthJpg as heroGrowth } from "@/assets/media";
import { cn } from "@/lib/utils";

import { PillLink } from "./primitives";

const slides = [
  { tab: "Trusted partner", line1: "Your Trusted", line2: "Growth Partner", image: heroConsulting.url, video: heroVideo.url },
  { tab: "Financial guidance", line1: "Powering Your", line2: "Business Finances", image: heroFinance.url, video: null },
  { tab: "Investing", line1: "Invest Today,", line2: "Prosper Tomorrow", image: heroGrowth.url, video: null },
] as const;

const SLIDE_MS = 7000;

export function Hero() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Decided after mount: the server cannot read the visitor's motion setting.
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % slides.length), SLIDE_MS);
    return () => clearInterval(id);
  }, [playing, index]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (playing && index === 0) void video.play().catch(() => undefined);
    else video.pause();
  }, [playing, index]);

  return (
    <section aria-label="Introduction" className="p-2.5">
      <div className="relative isolate flex min-h-[640px] flex-col overflow-hidden rounded-[22px] bg-primary text-cream md:h-[calc(100svh-20px)] md:min-h-[720px]">
        {slides.map((s, i) => (
          <div
            key={s.tab}
            aria-hidden={i !== index}
            className={cn("absolute inset-0 -z-20 transition-opacity duration-1000", i === index ? "opacity-100" : "opacity-0")}
          >
            <img
              src={s.image}
              alt=""
              width={1792}
              height={1008}
              fetchPriority={i === 0 ? "high" : "low"}
              className="absolute inset-0 size-full object-cover object-[70%_center]"
            />
            {s.video && (
              <video
                ref={videoRef}
                src={s.video}
                poster={s.image}
                muted
                loop
                playsInline
                preload="metadata"
                tabIndex={-1}
                className="absolute inset-0 size-full object-cover object-[70%_center]"
              />
            )}
          </div>
        ))}
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-navy/75 via-navy/20 to-transparent" />
        <div className="absolute inset-x-0 top-0 -z-10 h-44 bg-linear-to-b from-navy/55 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-56 bg-linear-to-t from-navy/45 to-transparent" />

        <div className="site-container flex flex-1 flex-col justify-center pt-32 pb-10">
          <div className="grid">
            {slides.map((s, i) => {
              const Title = i === 0 ? "h1" : "p";
              return (
                <div
                  key={s.tab}
                  aria-hidden={i !== index}
                  className={cn(
                    "col-start-1 row-start-1 transition-all duration-700",
                    i === index ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
                  )}
                >
                  <Title className="text-[2.6rem] leading-[1.08] font-medium sm:text-[3.4rem] lg:text-[4rem]">
                    <span className="title-rule block">{s.line1}</span>
                    <span className="block">{s.line2}</span>
                  </Title>
                </div>
              );
            })}
          </div>
          <PillLink to="/" hash="form" withArrow className="mt-9 self-start">
            Free Consultation
          </PillLink>
        </div>

        <div className="site-container pb-8 md:pb-10">
          <div className="flex items-stretch gap-3">
            <div className="grid flex-1 gap-3 sm:grid-cols-3">
              {slides.map((s, i) => (
                <button
                  key={s.tab}
                  type="button"
                  aria-current={i === index}
                  onClick={() => {
                    setIndex(i);
                    setPlaying(false);
                  }}
                  className={cn(
                    "relative h-12 overflow-hidden rounded-2xl px-6 text-left text-[11px] font-medium tracking-[0.04em] uppercase backdrop-blur-md transition-colors sm:h-[60px]",
                    i === index ? "bg-cream text-foreground" : "bg-cream/55 text-foreground hover:bg-cream/75",
                  )}
                >
                  {s.tab}
                  {i === index && playing && (
                    <span
                      key={index}
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 h-0.5 w-full origin-left animate-[hero-progress_7s_linear] bg-gold-deep"
                    />
                  )}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? "Pause slideshow" : "Play slideshow"}
              className="grid w-12 shrink-0 place-items-center rounded-2xl bg-cream/55 text-foreground backdrop-blur-md transition-colors hover:bg-cream sm:w-[60px]"
            >
              {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
