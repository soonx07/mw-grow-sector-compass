import { Link } from "@tanstack/react-router";
import { BarChart3, Layers, Lightbulb, Pause, Play, Sparkles, Target } from "lucide-react";
import { useRef, useState } from "react";

import scaleVideo from "@/assets/scale-with-purpose.mp4.asset.json";
import scaleImg from "@/assets/scale-with-purpose.jpg.asset.json";
import { sectors } from "@/lib/sectors";

import { ArrowBadge, Eyebrow, PillLink } from "./primitives";

export function SectorCards() {
  return (
    <section className="bg-linear-to-b from-cream to-background py-20 md:py-24">
      <div className="site-container">
        <div className="text-center">
          <Eyebrow>Sectors</Eyebrow>
          <h2 className="display-title mx-auto mt-6 max-w-xl">We Champion Every Sector to Invest, Grow and Prosper</h2>
        </div>
        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {sectors.map((s) => (
            <li key={s.slug}>
              <Link
                to="/sectors/$slug"
                params={{ slug: s.slug }}
                className="group block overflow-hidden rounded-[22px] bg-card transition-shadow hover:shadow-soft"
              >
                <div className="relative aspect-[3/4] overflow-hidden rounded-[22px]">
                  <img
                    src={s.image}
                    alt={`${s.short} sector`}
                    loading="lazy"
                    width={1104}
                    height={1472}
                    className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <span className="absolute top-4 left-4 grid size-12 place-items-center rounded-full bg-accent text-accent-foreground">
                    <s.icon className="size-5" strokeWidth={1.75} />
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 p-4 pl-5">
                  <h3 className="text-lg font-medium">{s.short}</h3>
                  <ArrowBadge />
                </div>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-10 text-center">
          <PillLink to="/sectors">View All Sectors</PillLink>
        </div>
      </div>
    </section>
  );
}

const principles = [
  { icon: Lightbulb, title: "Deep expertise", text: "Grounded in the business models and customers of each sector we serve." },
  { icon: Layers, title: "Collaborative approach", text: "We work alongside you, hands-on, to build solutions that last." },
  { icon: Sparkles, title: "Evidence first", text: "Decisions led by data and research, not guesswork or trends." },
  { icon: Target, title: "The know-how", text: "Turning insight into action by clearing the barriers to growth." },
];

const stats = [
  { value: "5", mark: "", label: "Sectors we serve" },
  { value: "3", mark: "", label: "Pillars: invest, grow, prosper" },
  { value: "360", mark: "°", label: "Business support" },
  { value: "1:1", mark: "", label: "Dedicated guidance" },
];

export function Philosophy() {
  return (
    <section className="p-2.5">
      <div className="relative rounded-[22px] bg-primary text-primary-foreground">
        <div className="site-container py-16 md:py-24">
          <Eyebrow tone="dark">Our philosophy</Eyebrow>
          <h2 className="display-title title-rule mt-8 max-w-2xl">
            Strategic Guidance that Transforms Your Business Trajectory
          </h2>
          <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {principles.map((p) => (
              <li key={p.title} className="rounded-[18px] border border-cream/15 bg-cream/[0.03] p-7">
                <p.icon className="size-6 text-accent" strokeWidth={1.75} />
                <h3 className="mt-7 text-lg font-medium">{p.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-cream/80">{p.text}</p>
              </li>
            ))}
          </ul>
        </div>
        <span
          aria-hidden="true"
          className="absolute top-full left-[5%] h-5 w-20 bg-primary [clip-path:polygon(0_0,100%_0,0_100%)]"
        />
      </div>
    </section>
  );
}

export function Stats() {
  return (
    <section className="site-container py-14">
      <dl className="grid grid-cols-2 gap-y-8 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse border-l border-border pl-5">
            <dt className="mt-4 text-[11px] font-medium tracking-[0.04em] text-muted-foreground uppercase">{s.label}</dt>
            <dd className="w-fit rounded-lg bg-cream px-3 py-1.5 text-[1.75rem] leading-none font-medium">
              {s.value}
              <span className="text-gold-deep">{s.mark}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ScaleBanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
  };

  return (
    <section className="site-container pb-20 md:pb-24">
      <div className="relative isolate flex min-h-[420px] items-end overflow-hidden rounded-[22px] bg-primary text-cream md:min-h-[540px]">
        <video
          ref={videoRef}
          src={scaleVideo.url}
          poster={scaleImg.url}
          muted
          loop
          playsInline
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className="absolute inset-0 -z-20 size-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-navy/85 via-navy/10 to-transparent" />
        <span className="absolute top-8 left-8 grid size-14 place-items-center rounded-full bg-cream text-foreground md:top-12 md:left-12">
          <BarChart3 className="size-6" strokeWidth={1.75} />
        </span>
        <button
          type="button"
          onClick={toggle}
          className="absolute top-8 right-8 inline-flex h-14 items-center gap-2.5 rounded-full bg-cream/80 px-6 text-sm font-medium text-foreground backdrop-blur-md transition-colors hover:bg-cream md:top-12 md:right-12"
        >
          {playing ? <Pause className="size-4" /> : <Play className="size-4 fill-current" />}
          {playing ? "Pause video" : "Play video"}
        </button>
        <div className="flex w-full flex-wrap items-end justify-between gap-6 p-8 md:p-12">
          <h2 className="max-w-lg text-2xl leading-tight font-medium md:text-[1.75rem]">
            Helping Ambitious Businesses Scale With Purpose
          </h2>
          <PillLink to="/contact" withArrow>
            Set an Appointment
          </PillLink>
        </div>
      </div>
    </section>
  );
}
