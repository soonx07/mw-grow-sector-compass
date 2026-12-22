import { createFileRoute } from "@tanstack/react-router";

import { ContactSection } from "@/components/site/ContactSection";
import { PageHero } from "@/components/site/primitives";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact MW Grow — Book a Free Consultation" },
      {
        name: "description",
        content: "Tell us about your business and sector. Request a free consultation with the MW Grow team.",
      },
      { property: "og:title", content: "Contact MW Grow — Book a Free Consultation" },
      { property: "og:description", content: "Request a free consultation with the MW Grow team." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Let’s Talk About Your Growth"
        text="Share a few details and our team will get in touch to arrange your free consultation."
      />
      <ContactSection />
    </>
  );
}
