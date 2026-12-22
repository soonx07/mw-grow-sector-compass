import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Check } from "lucide-react";

import { ContactSection } from "@/components/site/ContactSection";
import { Eyebrow, PageHero, PillLink } from "@/components/site/primitives";
import { findSector, sectors } from "@/lib/sectors";

export const Route = createFileRoute("/sectors/$slug")({
  loader: ({ params }) => {
    const sector = findSector(params.slug);
    if (!sector) throw notFound();
    return { slug: sector.slug, name: sector.name, headline: sector.headline };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Sector not found — MW Grow" }, { name: "robots", content: "noindex" }] };
    const title = `${loaderData.name} Consulting — MW Grow`;
    return {
      meta: [
        { title },
        { name: "description", content: `${loaderData.headline}. Consulting for the ${loaderData.name.toLowerCase()} from MW Grow.` },
        { property: "og:title", content: title },
        { property: "og:description", content: loaderData.headline },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  notFoundComponent: SectorNotFound,
  errorComponent: SectorNotFound,
  component: SectorPage,
});

function SectorNotFound() {
  return (
    <PageHero eyebrow="Sectors" title="We couldn’t find that sector" text="Choose one of the sectors we serve instead.">
      <PillLink to="/sectors" withArrow>
        View All Sectors
      </PillLink>
    </PageHero>
  );
}

function SectorPage() {
  const { slug } = Route.useParams();
  const sector = findSector(slug);
  if (!sector) return <SectorNotFound />;
  const others = sectors.filter((s) => s.slug !== sector.slug);

  return (
    <>
      <PageHero eyebrow={sector.name} title={sector.headline}>
        <PillLink to="/sectors/$slug" slug={sector.slug} hash="form" withArrow>
          Free Consultation
        </PillLink>
      </PageHero>

      <section className="site-container grid gap-10 py-16 md:py-24 lg:grid-cols-2 lg:gap-16">
        <img
          src={sector.image}
          alt={`${sector.short} sector at work`}
          fetchPriority="high"
          width={1104}
          height={1472}
          className="aspect-[4/5] w-full rounded-[22px] object-cover lg:sticky lg:top-28"
        />
        <div>
          <Eyebrow>Overview</Eyebrow>
          <p className="mt-6 text-xl leading-relaxed md:text-2xl md:leading-relaxed">{sector.intro}</p>

          <h2 className="display-title mt-14">Where We Focus</h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {sector.focus.map((f) => (
              <li key={f.title} className="rounded-[18px] bg-card p-6">
                <sector.icon className="size-6 text-purple" strokeWidth={1.75} />
                <h3 className="mt-5 text-lg font-medium">{f.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-foreground/80">{f.text}</p>
              </li>
            ))}
          </ul>

          <div className="mt-10 rounded-[22px] bg-accent p-8 text-accent-foreground">
            <h2 className="text-xl font-medium">What you can expect</h2>
            <ul className="mt-5 space-y-3">
              {sector.outcomes.map((o) => (
                <li key={o} className="flex items-center gap-3 text-[15px] font-medium">
                  <span className="grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-3.5" />
                  </span>
                  {o}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="site-container pb-16">
        <h2 className="text-[11px] font-medium tracking-[0.04em] uppercase">Other sectors</h2>
        <ul className="mt-5 flex flex-wrap gap-3">
          {others.map((s) => (
            <li key={s.slug}>
              <Link
                to="/sectors/$slug"
                params={{ slug: s.slug }}
                className="inline-flex h-12 items-center gap-2.5 rounded-full border border-foreground/15 px-5 text-sm font-medium transition-colors hover:border-transparent hover:bg-accent"
              >
                <s.icon className="size-4" strokeWidth={1.75} />
                {s.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ContactSection defaultSector={sector.name} />
    </>
  );
}
