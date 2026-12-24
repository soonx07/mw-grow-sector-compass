import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { MailCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import { AuthShell, FieldError, authField, authLabel, authSubmit } from "@/components/member/AuthShell";
import { supabase } from "@/integrations/supabase/client";
import { checkRegistration } from "@/lib/member.functions";
import { siteSettingsQuery } from "@/lib/site-settings";
import { registerSchema, type RegisterFields } from "@/lib/member.schema";

export const Route = createFileRoute("/register")({
  validateSearch: (s: Record<string, unknown>): { ref?: string } => {
    const r = s["ref"];
    return typeof r === "string" && /^[A-Z]{2,5}[0-9]{6,10}$/i.test(r) ? { ref: r.toUpperCase() } : {};
  },
  head: () => ({
    meta: [
      { title: "Register — Become an MW Grow Member" },
      { name: "description", content: "Create your MW Grow member account with your Sponsor ID and get your Member ID straight away." },
      { property: "og:title", content: "Register — Become an MW Grow Member" },
      { property: "og:description", content: "Create your MW Grow member account with your Sponsor ID." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RegisterPage,
});

type Errors = Partial<Record<keyof RegisterFields | "form", string>>;
type Outcome = { status: "signed-in" } | { status: "confirm-email"; email: string } | { status: "error"; errors: Errors };

function RegisterPage() {
  const { ref } = Route.useSearch();
  const navigate = useNavigate();
  const check = useServerFn(checkRegistration);
  const { data: site } = useQuery(siteSettingsQuery());
  const [values, setValues] = useState<RegisterFields>({
    fullName: "",
    email: "",
    mobile: "",
    password: "",
    confirmPassword: "",
    sponsorId: ref ?? "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async (input: RegisterFields): Promise<Outcome> => {
      const parsed = registerSchema.parse(input);
      const checked = await check({ data: { mobile: parsed.mobile, sponsorId: parsed.sponsorId } });
      if (!checked.ok) return { status: "error", errors: { [checked.field]: checked.message } };

      const { data, error } = await supabase.auth.signUp({
        email: parsed.email,
        password: parsed.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth?new=1`,
          data: { full_name: parsed.fullName, mobile: parsed.mobile, sponsor_code: parsed.sponsorId },
        },
      });
      if (error) {
        if (/already registered/i.test(error.message)) {
          return { status: "error", errors: { email: "This email is already registered. Please log in." } };
        }
        if (/password/i.test(error.message)) return { status: "error", errors: { password: error.message } };
        return { status: "error", errors: { form: "We couldn't create your account. Please check your details and try again." } };
      }
      if (data.user && data.user.identities?.length === 0) {
        return { status: "error", errors: { email: "This email is already registered. Please log in." } };
      }
      return data.session ? { status: "signed-in" } : { status: "confirm-email", email: parsed.email };
    },
    onSuccess: async (res) => {
      if (res.status === "error") setErrors(res.errors);
      else if (res.status === "signed-in") await navigate({ to: "/welcome", replace: true });
      else setConfirmEmail(res.email);
    },
    onError: () => setErrors({ form: "We couldn't create your account. Please try again." }),
  });

  const set = (key: keyof RegisterFields, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => {
      const next = { ...e };
      delete next[key];
      delete next.form;
      return next;
    });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof RegisterFields | undefined;
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    mutation.mutate(values);
  };

  const aria = (key: keyof RegisterFields) =>
    errors[key] ? { "aria-invalid": true, "aria-describedby": `${key}-error` } : {};

  return (
    <AuthShell
      eyebrow="Membership"
      title="Join MW Grow Today"
      text="Register with the Sponsor ID of the member who invited you. Your own Member ID is created the moment you join."
      points={["Your personal Member ID and referral link", "A welcome letter confirming your membership", "A dashboard to follow your team as it grows"]}
    >
      {site && !site.registrationOpen ? (
        <div className="py-10 text-center">
          <h2 className="text-2xl font-medium">Registration is closed</h2>
          <p className="mt-3 text-sm text-muted-foreground">New memberships are not being accepted right now. Please check back later.</p>
        </div>
      ) : confirmEmail ? (
        <div className="py-6 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-accent text-accent-foreground">
            <MailCheck className="size-6" strokeWidth={1.75} />
          </span>
          <h2 className="mt-5 text-2xl font-medium">Confirm your email</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            We sent a link to <span className="font-medium text-foreground">{confirmEmail}</span>. Open it to see your welcome
            letter and dashboard.
          </p>
        </div>
      ) : (
        <>
          <h2 className="text-2xl font-medium">Create your account</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Already a member?{" "}
            <Link to="/auth" className="font-medium text-purple underline-offset-4 hover:underline">
              Log in
            </Link>
          </p>
          <form onSubmit={onSubmit} noValidate className="mt-7 grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="fullName" className={authLabel}>
                Full name
              </label>
              <input id="fullName" autoComplete="name" maxLength={100} value={values.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="e.g. Rahul Sharma" className={authField} {...aria("fullName")} />
              <FieldError id="fullName-error" message={errors.fullName} />
            </div>
            <div>
              <label htmlFor="email" className={authLabel}>
                Email
              </label>
              <input id="email" type="email" autoComplete="email" maxLength={255} value={values.email} onChange={(e) => set("email", e.target.value)} placeholder="e.g. rahul@email.com" className={authField} {...aria("email")} />
              <FieldError id="email-error" message={errors.email} />
            </div>
            <div>
              <label htmlFor="mobile" className={authLabel}>
                Mobile number
              </label>
              <input id="mobile" type="tel" autoComplete="tel" maxLength={20} value={values.mobile} onChange={(e) => set("mobile", e.target.value)} placeholder="e.g. +91 98765 43210" className={authField} {...aria("mobile")} />
              <FieldError id="mobile-error" message={errors.mobile} />
            </div>
            <div>
              <label htmlFor="password" className={authLabel}>
                Password
              </label>
              <input id="password" type="password" autoComplete="new-password" maxLength={72} value={values.password} onChange={(e) => set("password", e.target.value)} placeholder="At least 8 characters" className={authField} {...aria("password")} />
              <FieldError id="password-error" message={errors.password} />
            </div>
            <div>
              <label htmlFor="confirmPassword" className={authLabel}>
                Confirm password
              </label>
              <input id="confirmPassword" type="password" autoComplete="new-password" maxLength={72} value={values.confirmPassword} onChange={(e) => set("confirmPassword", e.target.value)} placeholder="Repeat your password" className={authField} {...aria("confirmPassword")} />
              <FieldError id="confirmPassword-error" message={errors.confirmPassword} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sponsorId" className={authLabel}>
                Sponsor ID
              </label>
              <input id="sponsorId" autoComplete="off" maxLength={12} value={values.sponsorId} onChange={(e) => set("sponsorId", e.target.value.toUpperCase())} placeholder="e.g. MW100001" className={authField} {...aria("sponsorId")} />
              <FieldError id="sponsorId-error" message={errors.sponsorId} />
            </div>
            <div className="sm:col-span-2">
              <FieldError id="form-error" message={errors.form} />
              <button type="submit" disabled={mutation.isPending} className={`${authSubmit} mt-1`}>
                {mutation.isPending ? "Creating your account…" : "Register"}
              </button>
            </div>
          </form>
        </>
      )}
    </AuthShell>
  );
}
