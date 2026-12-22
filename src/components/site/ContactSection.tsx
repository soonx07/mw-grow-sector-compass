import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, MessageSquareText, Phone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import connectImg from "@/assets/lets-connect.jpg.asset.json";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { submitContact } from "@/lib/contact.functions";
import { contactSchema, type ContactInput } from "@/lib/contact.schema";
import { sectors } from "@/lib/sectors";
import { site } from "@/lib/site";

import { Eyebrow } from "./primitives";

const empty: ContactInput = { name: "", email: "", phone: "", company: "", sector: "", message: "" };
type Errors = Partial<Record<keyof ContactInput, string>>;

const field =
  "h-12 w-full rounded-lg border border-input bg-background px-4 text-sm text-foreground outline-hidden transition-shadow placeholder:text-muted-foreground/70 focus-visible:ring-3 focus-visible:ring-accent aria-invalid:border-destructive";
const label = "mb-2 block text-sm font-medium";

export function ContactSection({ defaultSector = "" }: { defaultSector?: string }) {
  const [values, setValues] = useState<ContactInput>({ ...empty, sector: defaultSector });
  const [errors, setErrors] = useState<Errors>({});
  const [sent, setSent] = useState(false);
  const submit = useServerFn(submitContact);

  const mutation = useMutation({
    mutationFn: submit,
    onSuccess: (res) => {
      if (res.ok) {
        setSent(true);
        setValues({ ...empty, sector: defaultSector });
      } else {
        toast.error("We couldn't send your request. Please try again.");
      }
    },
    onError: () => toast.error("We couldn't send your request. Please try again."),
  });

  const set = (key: keyof ContactInput, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => {
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = contactSchema.safeParse(values);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof ContactInput | undefined;
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    mutation.mutate({ data: parsed.data });
  };

  const err = (key: keyof ContactInput) =>
    errors[key] ? (
      <p id={`${key}-error`} className="mt-1.5 text-xs text-destructive">
        {errors[key]}
      </p>
    ) : null;
  const aria = (key: keyof ContactInput) =>
    errors[key] ? { "aria-invalid": true, "aria-describedby": `${key}-error` } : {};

  const phone = site.contact.phone;

  return (
    <section id="form" className="relative scroll-mt-28 pt-10">
      {/* The dark footer band starts behind the lower part of the card, as in the reference. */}
      <div aria-hidden="true" className="absolute inset-x-2.5 bottom-0 h-28 rounded-t-[22px] bg-primary" />
      <div className="site-container relative">
        <div className="grid overflow-hidden rounded-[22px] lg:grid-cols-2">
          <div className="bg-card p-7 sm:p-12">
            <Eyebrow>Schedule consultation</Eyebrow>
            <h2 className="display-title mt-6">Let’s Connect</h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-foreground/80">
              Connect with our experts for a free consultation and solutions tailored to your sector.
            </p>

            {sent ? (
              <div role="status" className="mt-10 rounded-2xl bg-background p-8">
                <CheckCircle2 className="size-10 text-gold-deep" strokeWidth={1.5} />
                <h3 className="mt-4 text-2xl font-medium">Thank you, we’ve received your request.</h3>
                <p className="mt-2 text-[15px] text-foreground/80">Our team will get in touch with you.</p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="mt-6 inline-flex h-12 items-center rounded-full bg-accent px-6 text-sm font-medium text-accent-foreground transition-colors hover:bg-gold-deep"
                >
                  Send another request
                </button>
              </div>
            ) : (
              <form onSubmit={onSubmit} noValidate className="mt-8 grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className={label}>
                    Your name
                  </label>
                  <input
                    id="name"
                    autoComplete="name"
                    maxLength={100}
                    value={values.name}
                    onChange={(e) => set("name", e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    className={field}
                    {...aria("name")}
                  />
                  {err("name")}
                </div>
                <div>
                  <label htmlFor="email" className={label}>
                    Email address
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    maxLength={255}
                    value={values.email}
                    onChange={(e) => set("email", e.target.value)}
                    placeholder="e.g. rahul@email.com"
                    className={field}
                    {...aria("email")}
                  />
                  {err("email")}
                </div>
                <div>
                  <label htmlFor="phone" className={label}>
                    Phone number
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={30}
                    value={values.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    placeholder="e.g. +91 98765 43210"
                    className={field}
                    {...aria("phone")}
                  />
                  {err("phone")}
                </div>
                <div>
                  <label htmlFor="company" className={label}>
                    Company name
                  </label>
                  <input
                    id="company"
                    autoComplete="organization"
                    maxLength={120}
                    value={values.company}
                    onChange={(e) => set("company", e.target.value)}
                    placeholder="e.g. Sharma Traders"
                    className={field}
                    {...aria("company")}
                  />
                  {err("company")}
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="sector" className={label}>
                    Your sector
                  </label>
                  <Select value={values.sector} onValueChange={(v) => set("sector", v)}>
                    <SelectTrigger id="sector" className="h-12 w-full rounded-lg bg-background px-4 text-sm data-[size=default]:h-12">
                      <SelectValue placeholder="Choose a sector" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      {sectors.map((s) => (
                        <SelectItem key={s.slug} value={s.name}>
                          {s.name}
                        </SelectItem>
                      ))}
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="message" className={label}>
                    Your message
                  </label>
                  <textarea
                    id="message"
                    rows={4}
                    maxLength={2000}
                    value={values.message}
                    onChange={(e) => set("message", e.target.value)}
                    placeholder="Type here ..."
                    className={`${field} h-auto py-3`}
                    {...aria("message")}
                  />
                  {err("message")}
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={mutation.isPending}
                    className="inline-flex h-12 items-center rounded-full bg-accent px-6 text-sm font-medium text-accent-foreground transition-colors hover:bg-gold-deep disabled:opacity-60"
                  >
                    {mutation.isPending ? "Sending…" : "Schedule a Free Consultation"}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="relative min-h-[420px]">
            <img
              src={connectImg.url}
              alt="Two consultants in conversation at a meeting table"
              loading="lazy"
              width={1104}
              height={1472}
              className="absolute inset-0 size-full object-cover"
            />
            <div className="absolute inset-x-5 bottom-5 flex items-center gap-4 rounded-full bg-background/80 p-3.5 pr-7 backdrop-blur-md">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
                {phone ? <Phone className="size-[18px]" /> : <MessageSquareText className="size-[18px]" />}
              </span>
              <p className="text-[15px] leading-snug">
                {phone ? (
                  <>
                    Call us at{" "}
                    <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} className="underline underline-offset-2">
                      {phone}
                    </a>{" "}
                    or fill out our form and our team will get in touch.
                  </>
                ) : (
                  <>Fill out our form and our team will get in touch with you.</>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
