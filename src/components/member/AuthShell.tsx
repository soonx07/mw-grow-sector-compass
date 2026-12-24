import { Check } from "lucide-react";
import type { ReactNode } from "react";

import { Eyebrow } from "@/components/site/primitives";

export const authField =
  "h-12 w-full rounded-lg border border-input bg-background px-4 text-sm text-foreground outline-hidden transition-shadow placeholder:text-muted-foreground/70 focus-visible:ring-3 focus-visible:ring-accent aria-invalid:border-destructive";
export const authLabel = "mb-2 block text-sm font-medium";
export const authSubmit =
  "inline-flex h-12 w-full items-center justify-center rounded-full bg-accent px-6 text-sm font-medium text-accent-foreground transition-colors hover:bg-gold-deep disabled:opacity-60";

/** Dark panel behind the site header with the form card on the right. */
export function AuthShell({
  eyebrow,
  title,
  text,
  points,
  children,
}: {
  eyebrow: string;
  title: string;
  text: string;
  points: string[];
  children: ReactNode;
}) {
  return (
    <section className="p-2.5">
      <div className="relative isolate overflow-hidden rounded-[22px] bg-primary text-primary-foreground">
        <span aria-hidden="true" className="bg-brand-gradient absolute -top-40 -right-40 -z-10 size-[520px] rounded-full opacity-30 blur-3xl" />
        <div className="site-container grid gap-6 pt-26 pb-8 md:pt-32 md:pb-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
          <div className="lg:pt-6">
            <Eyebrow tone="dark">{eyebrow}</Eyebrow>
            <h1 className="mt-4 max-w-[14ch] whitespace-pre-line text-[2.5rem] leading-[1.05] font-medium md:text-[3.25rem]">{title}</h1>
            {text && <p className="mt-6 max-w-md text-base leading-relaxed text-cream/85">{text}</p>}
            {points.length > 0 && <ul className="mt-8 grid gap-3">
              {points.map((p) => (
                <li key={p} className="flex items-start gap-3 text-[15px] text-cream/90">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
                    <Check className="size-3" strokeWidth={2.5} />
                  </span>
                  {p}
                </li>
              ))}
            </ul>}
          </div>
          <div className="rounded-[22px] bg-background p-6 text-foreground shadow-soft md:p-9">{children}</div>
        </div>
      </div>
    </section>
  );
}

export function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-[13px] text-destructive">
      {message}
    </p>
  );
}
