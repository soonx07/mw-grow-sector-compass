import { createFileRoute, Link } from "@tanstack/react-router";

import heroImg from "@/assets/hero-growth.jpg.asset.json";
import { ContactSection } from "@/components/site/ContactSection";
import { ArrowBadge, PageHero } from "@/components/site/primitives";
import { sectors } from "@/lib/sectors";

export const Route = createFileRoute("/sectors/")({
  head: () => ({
    meta: [
      { title: "Sectors We Serve — MW Grow" },
      {
        name: "description",
        content:
          "Consulting for five sectors: education, finance, service, health products and retail. See how MW Grow helps each one invest, grow and prosper.",
      },
      { property: "og:title", content: "Sectors We Serve — MW Grow" },
      { property: "og:description", content: "Education, finance, service, health products and retail consulting from MW Grow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SectorsPage,
});

function SectorsPage() {
  return (
    <>
      <PageHero
        eyebrow="Sectors"
        title="Five Sectors, One Growth Partner"
        text="Every sector has its own customers, cycles and risks. We shape our guidance around yours."
        image={heroImg.url}
      />
      <section className="site-container py-16 md:py-24">
        <ul className="space-y-5">
          {sectors.map((s, i) => (
            <li key={s.slug}>
              <Link
                to="/sectors/$slug"
                params={{ slug: s.slug }}
                className="group grid items-center gap-6 rounded-[22px] bg-card p-4 md:grid-cols-[320px_1fr_auto] md:gap-10 md:pr-10"
              >
                <img
                  src={s.image}
                  alt={`${s.short} sector`}
                  loading={i < 2 ? "eager" : "lazy"}
                  width={1104}
                  height={1472}
                  className="aspect-[4/3] w-full rounded-2xl object-cover object-top"
                />
                <div className="px-2 md:px-0">
                  <p className="flex items-center gap-3 text-[11px] font-medium tracking-[0.04em] uppercase">
                    <span className="grid size-10 place-items-center rounded-full bg-accent text-accent-foreground">
                      <s.icon className="size-[18px]" strokeWidth={1.75} />
                    </span>
                    {String(i + 1).padStart(2, "0")}
                  </p>
                  <h2 className="mt-4 text-2xl font-medium md:text-[1.75rem]">{s.name}</h2>
                  <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-foreground/80">{s.headline}.</p>
                </div>
                <ArrowBadge className="mb-2 ml-2 size-12 md:m-0" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <ContactSection />
    </>
  );
}
