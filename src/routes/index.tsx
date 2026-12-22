import { createFileRoute, Link } from "@tanstack/react-router";
import { Quote, TrendingUp } from "lucide-react";

import { approachJpg as approachImg } from "@/assets/media";
import { insightPlanningJpg as planningImg } from "@/assets/media";
import { insightWorkshopJpg as workshopImg } from "@/assets/media";
import { partnershipJpg as partnershipImg } from "@/assets/media";
import { promiseJpg as promiseImg } from "@/assets/media";
import { whoWeAreJpg as whoImg } from "@/assets/media";
import { ContactSection } from "@/components/site/ContactSection";
import { Hero } from "@/components/site/Hero";
import { ArrowBadge, Eyebrow, PillLink } from "@/components/site/primitives";
import { RadarChart } from "@/components/site/RadarChart";
import { Philosophy, ScaleBanner, SectorCards, Stats } from "@/components/site/sections";
import { sectors } from "@/lib/sectors";
import { helpAreas } from "@/lib/site";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MW Grow — Your Trusted Growth & Consulting Partner" },
      {
        name: "description",
        content:
          "MW Grow helps education, finance, service, health product and retail businesses invest wisely, grow steadily and prosper. Book a free consultation.",
      },
      { property: "og:title", content: "MW Grow — Your Trusted Growth & Consulting Partner" },
      {
        property: "og:description",
        content: "Consulting across five sectors: education, finance, service, health products and retail.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function IntroCards() {
  return (
    <section className="site-container py-16 md:py-20">
      <div className="grid gap-4 md:grid-cols-3">
        <Link to="/about" className="group flex flex-col justify-between gap-10 rounded-[22px] bg-card p-6 md:p-7">
          <div>
            <div className="flex items-start justify-between">
              <Eyebrow>Who we are</Eyebrow>
              <ArrowBadge />
            </div>
            <h2 className="mt-4 max-w-[16ch] text-[1.4rem] leading-snug font-medium">
              A Growth Partner for Ambitious Businesse's
            </h2>
          </div>
          <img
            src={whoImg.url}
            alt="Three colleagues reviewing work together on a laptop"
            loading="lazy"
            width={1472}
            height={1104}
            className="aspect-[5/4] w-full rounded-2xl object-cover"
          />
        </Link>

        <Link to="/sectors" className="group flex flex-col justify-between gap-8 rounded-[22px] bg-accent p-6 text-accent-foreground md:p-7">
          <img
            src={partnershipImg.url}
            alt="Two business partners shaking hands"
            loading="lazy"
            width={1104}
            height={1472}
            className="aspect-[4/3.6] w-full rounded-[38%_62%_55%_45%/48%_42%_58%_52%] object-cover"
          />
          <div>
            <Eyebrow>Sectors</Eyebrow>
            <div className="mt-4 flex items-end justify-between gap-4">
              <h2 className="max-w-[15ch] text-[1.4rem] leading-snug font-medium">Five Sectors, One Trusted Partner</h2>
              <ArrowBadge className="size-12 group-hover:bg-primary group-hover:text-primary-foreground" />
            </div>
          </div>
        </Link>

        <Link to="/" hash="form" className="group flex flex-col justify-between gap-10 rounded-[22px] bg-card p-6 md:p-7">
          <div>
            <div className="flex items-start justify-between">
              <Eyebrow>Consultation</Eyebrow>
              <ArrowBadge />
            </div>
            <h2 className="mt-4 max-w-[16ch] text-[1.4rem] leading-snug font-medium">Book Your Free Growth Consultation</h2>
          </div>
          <img
            src={approachImg.url}
            alt="A consultant holding a tablet"
            loading="lazy"
            width={1472}
            height={1104}
            className="aspect-[5/4] w-full rounded-2xl object-cover"
          />
        </Link>
      </div>
    </section>
  );
}

function HelpAreas() {
  return (
    <section className="site-container pb-20 md:pb-28">
      <Eyebrow>How we help</Eyebrow>
      <h2 className="display-title mt-6 max-w-xl">Our Experience Spans Every Stage of Growth</h2>
      <div className="mt-12 grid items-center gap-12 lg:grid-cols-2">
        <RadarChart />
        <div>
          <ul>
            {helpAreas.map((h) => (
              <li key={h.title}>
                <Link to="/about" className="group flex items-center justify-between gap-4 py-3.5">
                  <span>
                    <span className="block text-lg font-medium transition-colors group-hover:text-purple">{h.title}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">{h.text}</span>
                  </span>
                  <ArrowBadge className="bg-cream" />
                </Link>
              </li>
            ))}
          </ul>
          <PillLink to="/about" className="mt-6">
            Discover More
          </PillLink>
        </div>
      </div>
    </section>
  );
}

function Promise() {
  return (
    <section className="site-container pb-20 md:pb-24">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="relative isolate flex min-h-[460px] items-end overflow-hidden rounded-[22px] p-5 md:min-h-[560px] md:p-7">
          <img
            src={promiseImg.url}
            alt="A business founder standing in an office corridor"
            loading="lazy"
            width={1024}
            height={1024}
            className="absolute inset-0 -z-10 size-full object-cover object-top"
          />
          <figure className="relative w-full rounded-[20px] bg-cream/80 p-7 backdrop-blur-md md:p-8">
            <Quote className="absolute -top-9 left-7 size-8 fill-accent text-accent" />
            <blockquote className="text-lg leading-relaxed">
              “Growth is not luck. It is the result of investing in the right things, at the right time, with the right
              partner beside you.”
            </blockquote>
            <figcaption className="mt-6 flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-full bg-background text-[11px] font-semibold">MW</span>
              <span>
                <span className="block text-sm font-medium">Our belief</span>
                <span className="block text-[11px] tracking-[0.04em] text-muted-foreground uppercase">The MW Grow team</span>
              </span>
            </figcaption>
          </figure>
        </div>

        <div className="relative isolate flex min-h-[460px] flex-col justify-between overflow-hidden rounded-[22px] bg-accent p-8 text-accent-foreground md:p-10">
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-cream/20 [clip-path:polygon(0_0,100%_0,84%_42%,0_60%)]"
          />
          <div>
            <div className="flex items-start justify-between">
              <Eyebrow>Our promise</Eyebrow>
              <span className="grid size-14 place-items-center rounded-full bg-primary text-primary-foreground">
                <TrendingUp className="size-6" strokeWidth={1.75} />
              </span>
            </div>
            <h2 className="mt-4 max-w-[18ch] text-[1.75rem] leading-snug font-medium">
              Invest with Clarity, Grow with Confidence, Prosper for the Long Run
            </h2>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-[1.75rem] leading-none font-medium">3 steps</p>
              <p className="mt-3 max-w-[26ch] text-sm">Invest, grow and prosper: one clear path for every business we guide.</p>
            </div>
            <PillLink to="/about" variant="navy">
              Read Our Approach
            </PillLink>
          </div>
        </div>
      </div>
    </section>
  );
}

function Spotlight() {
  const cards = [
    {
      tag: "Sectors",
      title: "Find the Guidance Built for Your Sector",
      image: planningImg.url,
      alt: "Two professionals planning at a table by a window",
      to: "/sectors" as const,
    },
    {
      tag: "Approach",
      title: "How We Work With You, From First Call to Lasting Growth",
      image: workshopImg.url,
      alt: "A small group workshop in a lounge",
      to: "/about" as const,
    },
  ];
  return (
    <section className="p-2.5">
      <div className="rounded-[22px] bg-linear-to-b from-cream to-background py-16 md:py-20">
        <div className="site-container">
          <div className="text-center">
            <Eyebrow>Explore</Eyebrow>
            <h2 className="display-title mt-6">Start Where You Are</h2>
            <p className="mx-auto mt-5 max-w-sm text-[15px] leading-relaxed text-foreground/80">
              Practical guidance and bold thinking for owners who want to achieve the extraordinary.
            </p>
          </div>
          <div className="mt-12 grid gap-4 lg:grid-cols-2">
            {cards.map((c) => (
              <Link key={c.title} to={c.to} className="group grid gap-6 rounded-[22px] bg-card p-4 sm:grid-cols-[1fr_1.1fr]">
                <img
                  src={c.image}
                  alt={c.alt}
                  loading="lazy"
                  width={1024}
                  height={1024}
                  className="aspect-square w-full rounded-2xl object-cover sm:aspect-[7/8]"
                />
                <div className="flex flex-col justify-between gap-6 p-2 sm:py-4">
                  <div>
                    <p className="text-[11px] font-medium tracking-[0.04em] uppercase">{c.tag}</p>
                    <h3 className="mt-10 max-w-[18ch] text-[1.4rem] leading-snug font-medium">{c.title}</h3>
                  </div>
                  <ArrowBadge className="self-end" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function SectorStrip() {
  const items = [...sectors, ...sectors];
  return (
    <section aria-label="Sectors we empower" className="site-container pt-10 pb-6">
      <div className="relative border-t border-border">
        <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-foreground/15 bg-background px-3.5 py-1.5 text-[11px] font-medium tracking-[0.04em] whitespace-nowrap uppercase">
          Sectors we empower
        </span>
      </div>
      <div className="overflow-hidden py-12 [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
        <ul className="animate-marquee flex w-max gap-16 hover:[animation-play-state:paused]">
          {items.map((s, i) => (
            <li key={`${s.slug}-${i}`} aria-hidden={i >= sectors.length} className="flex items-center gap-3 text-xl font-medium whitespace-nowrap">
              <s.icon className="size-6 text-purple" strokeWidth={1.5} />
              {s.name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Index() {
  return (
    <>
      <Hero />
      <IntroCards />
      <SectorCards />
      <Philosophy />
      <Stats />
      <ScaleBanner />
      <HelpAreas />
      <Promise />
      <Spotlight />
      <SectorStrip />
      <ContactSection />
    </>
  );
}
