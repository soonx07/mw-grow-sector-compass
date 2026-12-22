import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { subscribeNewsletter } from "@/lib/contact.functions";
import { newsletterSchema } from "@/lib/contact.schema";
import { sectors } from "@/lib/sectors";
import { helpAreas, site } from "@/lib/site";

import { Logo } from "./Logo";
import { PillLink } from "./primitives";

function Newsletter() {
  const [email, setEmail] = useState("");
  const subscribe = useServerFn(subscribeNewsletter);
  const mutation = useMutation({
    mutationFn: subscribe,
    onSuccess: (res) => {
      if (res.ok) {
        toast.success("You're subscribed. Thank you!");
        setEmail("");
      } else {
        toast.error("We couldn't save your email. Please try again.");
      }
    },
    onError: () => toast.error("We couldn't save your email. Please try again."),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = newsletterSchema.safeParse({ email });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please enter a valid email address");
      return;
    }
    mutation.mutate({ data: parsed.data });
  };

  return (
    <div className="bg-navy-soft/70">
      <div className="site-container grid items-center gap-6 py-14 md:grid-cols-2 md:px-28">
        <p className="text-lg leading-snug text-cream md:text-xl">
          Subscribe to MW Grow updates for ideas on investing, growing and prospering in your sector.
        </p>
        <form onSubmit={onSubmit} className="flex items-center gap-2" noValidate>
          <label htmlFor="newsletter-email" className="sr-only">
            Your email address
          </label>
          <input
            id="newsletter-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Your email address"
            maxLength={255}
            className="h-12 min-w-0 flex-1 rounded-full bg-background px-6 text-sm text-foreground outline-hidden placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-accent"
          />
          <button
            type="submit"
            disabled={mutation.isPending}
            aria-label="Subscribe"
            className="grid h-12 w-16 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground transition-colors hover:bg-gold-deep disabled:opacity-60"
          >
            <ArrowUpRight className="size-[18px]" strokeWidth={1.75} />
          </button>
        </form>
      </div>
    </div>
  );
}

const colTitle = "text-xs font-medium tracking-[0.04em] text-cream/45 uppercase";
const colLink = "text-[15px] text-cream/90 transition-colors hover:text-accent";

export function Footer() {
  const { phone, email, address } = site.contact;
  return (
    <footer className="p-2.5 pt-0">
      <div className="overflow-hidden rounded-[22px] bg-primary text-primary-foreground">
        <Newsletter />
        <div className="site-container grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_0.8fr]">
          <div>
            <Logo />
            <p className="mt-6 max-w-xs text-[15px] leading-relaxed text-cream/75">
              {site.tagline}. A consulting partner for businesses ready for their next stage of growth.
            </p>
            {(address || email || phone) && (
              <address className="mt-6 space-y-1.5 text-[15px] text-cream/90 not-italic">
                {address && <p className="max-w-xs whitespace-pre-line">{address}</p>}
                {email && (
                  <p>
                    <a href={`mailto:${email}`} className="hover:text-accent">
                      {email}
                    </a>
                  </p>
                )}
                {phone && (
                  <p>
                    <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} className="hover:text-accent">
                      {phone}
                    </a>
                  </p>
                )}
              </address>
            )}
            <PillLink to="/contact" withArrow className="mt-7">
              Contact Us
            </PillLink>
          </div>

          <div>
            <h2 className={colTitle}>Sectors</h2>
            <ul className="mt-5 space-y-3.5">
              {sectors.map((s) => (
                <li key={s.slug}>
                  <Link to="/sectors/$slug" params={{ slug: s.slug }} className={colLink}>
                    {s.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className={colTitle}>How we help</h2>
            <ul className="mt-5 space-y-3.5">
              {helpAreas.map((h) => (
                <li key={h.title} className="text-[15px] text-cream/90">
                  {h.title}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className={colTitle}>Quick links</h2>
            <ul className="mt-5 space-y-3.5">
              <li>
                <Link to="/" className={colLink}>
                  Home
                </Link>
              </li>
              <li>
                <Link to="/sectors" className={colLink}>
                  All sectors
                </Link>
              </li>
              <li>
                <Link to="/about" className={colLink}>
                  About us
                </Link>
              </li>
              <li>
                <Link to="/contact" className={colLink}>
                  Free consultation
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="site-container">
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cream/15 py-7 text-xs tracking-[0.04em] text-cream/80 uppercase">
            <p>© {new Date().getFullYear()} MW Grow. All rights reserved</p>
            <p>{site.tagline}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
