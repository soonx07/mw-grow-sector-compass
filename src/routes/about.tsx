import { createFileRoute } from "@tanstack/react-router";

import heroImg from "@/assets/hero-finance.jpg.asset.json";
import whoImg from "@/assets/who-we-are.jpg.asset.json";
import { ContactSection } from "@/components/site/ContactSection";
import { Eyebrow, PageHero } from "@/components/site/primitives";
import { Philosophy, ScaleBanner, Stats } from "@/components/site/sections";
import { helpAreas } from "@/lib/site";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About MW Grow — Invest, Grow, Prosper" },
      {
        name: "description",
        content:
          "Meet MW Grow: a consulting partner built on three ideas, invest, grow and prosper. Learn how we work with business owners.",
      },
      { property: "og:title", content: "About MW Grow — Invest, Grow, Prosper" },
      { property: "og:description", content: "How MW Grow works with business owners to invest wisely, grow steadily and prosper." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AboutPage,
});

const pillars = [
  { step: "01", title: "Invest", text: "We help you decide where money, time and people will make the biggest difference." },
  { step: "02", title: "Grow", text: "We turn that decision into a plan you can run: customers, operations and numbers." },
  { step: "03", title: "Prosper", text: "We stay close as results arrive, so growth becomes something you can sustain." },
];

function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About us"
        title="A Partner Invested in Your Growth"
        text="MW Grow exists for business owners who want clear advice, honest numbers and a steady hand."
        image={heroImg.url}
      />

      <section className="site-container grid items-center gap-12 py-16 md:py-24 lg:grid-cols-2">
        <div>
          <Eyebrow>Who we are</Eyebrow>
          <h2 className="display-title mt-6">Invest · Grow · Prosper</h2>
          <p className="mt-6 text-[17px] leading-relaxed text-foreground/80">
            Our name carries our method. We work with businesses across the education, finance, service, health product
            and retail sectors, combining sector understanding with practical financial and growth planning.
          </p>
          <ol className="mt-10 space-y-6">
            {pillars.map((p) => (
              <li key={p.step} className="flex gap-5">
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-sm font-medium text-accent-foreground">
                  {p.step}
                </span>
                <div>
                  <h3 className="text-xl font-medium">{p.title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-foreground/80">{p.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <img
          src={whoImg.url}
          alt="The team reviewing work together"
          loading="lazy"
          width={1472}
          height={1104}
          className="aspect-[4/3] w-full rounded-[22px] object-cover"
        />
      </section>

      <Philosophy />
      <Stats />

      <section className="site-container pb-20">
        <Eyebrow>How we help</Eyebrow>
        <h2 className="display-title mt-6 max-w-xl">Support for Every Stage of Your Business</h2>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {helpAreas.map((h, i) => (
            <li key={h.title} className="rounded-[18px] bg-card p-7">
              <p className="text-[11px] font-medium tracking-[0.04em] text-purple uppercase">{String(i + 1).padStart(2, "0")}</p>
              <h3 className="mt-5 text-xl font-medium">{h.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-foreground/80">{h.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <ScaleBanner />
      <ContactSection />
    </>
  );
}
