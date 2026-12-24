import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Eyebrow({ children, tone = "light" }: { children: ReactNode; tone?: "light" | "dark" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.04em]",
        tone === "light" ? "border-foreground/15 text-foreground" : "border-cream/25 text-cream",
      )}
    >
      {children}
    </span>
  );
}

export function ArrowBadge({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full bg-background text-foreground transition-all duration-300 group-hover:bg-accent group-hover:rotate-45",
        className,
      )}
    >
      <ArrowUpRight className="size-4" strokeWidth={1.75} />
    </span>
  );
}

type PillProps = {
  children: ReactNode;
  to: "/" | "/about" | "/contact" | "/sectors" | "/sectors/$slug" | "/auth" | "/register" | "/dashboard";
  /** Required when `to` is "/sectors/$slug". */
  slug?: string;
  hash?: string;
  withArrow?: boolean;
  variant?: "gold" | "navy";
  className?: string;
};

/** The reference site's signature button: a pill with a detached round arrow. */
export function PillLink({ children, to, slug, hash, withArrow = false, variant = "gold", className }: PillProps) {
  const tone =
    variant === "gold"
      ? "bg-accent text-accent-foreground group-hover:bg-gold-deep"
      : "bg-primary text-primary-foreground group-hover:bg-navy-soft";
  const cls = cn("group inline-flex items-center gap-0.5 text-sm font-medium", className);
  const body = (
    <>
      <span className={cn("inline-flex h-12 items-center rounded-full px-6 transition-colors", tone)}>{children}</span>
      {withArrow && (
        <span
          aria-hidden="true"
          className={cn("grid size-12 place-items-center rounded-full transition-all duration-300 group-hover:rotate-45", tone)}
        >
          <ArrowUpRight className="size-[18px]" strokeWidth={1.75} />
        </span>
      )}
    </>
  );
  const hashProp = hash ? { hash } : {};
  if (to === "/sectors/$slug") {
    return (
      <Link to="/sectors/$slug" params={{ slug: slug ?? "" }} {...hashProp} className={cls}>
        {body}
      </Link>
    );
  }
  return (
    <Link to={to} {...hashProp} className={cls}>
      {body}
    </Link>
  );
}

/** Dark rounded banner used at the top of inner pages so the header sits on a dark surface. */
export function PageHero({
  eyebrow,
  title,
  text,
  image,
  children,
}: {
  eyebrow: string;
  title: string;
  text?: string;
  image?: string;
  children?: ReactNode;
}) {
  return (
    <section className="p-2.5">
      <div className="relative isolate overflow-hidden rounded-[22px] bg-primary text-primary-foreground">
        {image && (
          <>
            <img
              src={image}
              alt=""
              fetchPriority="high"
              width={1792}
              height={1008}
              className="absolute inset-0 -z-20 size-full object-cover"
            />
            <div className="absolute inset-0 -z-10 bg-linear-to-r from-navy via-navy/85 to-navy/30" />
          </>
        )}
        <div className="site-container pt-40 pb-16 md:pt-48 md:pb-24">
          <Eyebrow tone="dark">{eyebrow}</Eyebrow>
          <h1 className="mt-6 max-w-3xl text-[2.5rem] leading-[1.05] font-medium md:text-[3.5rem]">{title}</h1>
          {text && <p className="mt-6 max-w-xl text-base leading-relaxed text-cream/85 md:text-lg">{text}</p>}
          {children && <div className="mt-8">{children}</div>}
        </div>
      </div>
    </section>
  );
}
