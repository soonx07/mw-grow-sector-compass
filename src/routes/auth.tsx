import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { AuthShell, FieldError, authField, authLabel, authSubmit } from "@/components/member/AuthShell";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { loginSchema } from "@/lib/member.schema";

export const Route = createFileRoute("/auth")({
  // `new=1` marks the return from an email confirmation link: show the welcome letter first.
  validateSearch: (s: Record<string, unknown>): { new?: "1" } => (s["new"] === "1" || s["new"] === 1 ? { new: "1" } : {}),
  head: () => ({
    meta: [
      { title: "Member Login — MW Grow" },
      { name: "description", content: "Log in to your MW Grow member dashboard." },
      { property: "og:title", content: "Member Login — MW Grow" },
      { property: "og:description", content: "Log in to your MW Grow member dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

type Errors = { email?: string; password?: string; form?: string };

function LoginPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { user, ready } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  // Already signed in (or just signed in): leave the login page.
  useEffect(() => {
    if (ready && user) void navigate({ to: search.new ? "/welcome" : "/dashboard", replace: true });
  }, [ready, user, search.new, navigate]);

  const mutation = useMutation({
    mutationFn: async (input: { email: string; password: string }): Promise<Errors | null> => {
      const { error } = await supabase.auth.signInWithPassword(input);
      if (!error) return null;
      if (/not confirmed/i.test(error.message)) return { form: "Please confirm your email first — open the link we sent you." };
      if (/invalid login/i.test(error.message)) return { form: "Wrong email or password." };
      return { form: "We couldn't log you in. Please try again." };
    },
    onSuccess: (res) => {
      if (res) setErrors(res);
    },
    onError: () => setErrors({ form: "We couldn't log you in. Please try again." }),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if ((key === "email" || key === "password") && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    mutation.mutate(parsed.data);
  };

  return (
    <AuthShell
      eyebrow="Member login"
      title="Welcome Back to MW Grow"
      text="Log in to open your dashboard, share your referral link and follow your team."
      points={["Your Member ID and sponsor details", "Your referral link, ready to share", "Everyone you have introduced, in one list"]}
    >
      <h2 className="text-2xl font-medium">Log in</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        New here?{" "}
        <Link to="/register" className="font-medium text-purple underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
      <form onSubmit={onSubmit} noValidate className="mt-7 grid gap-5">
        <div>
          <label htmlFor="login-email" className={authLabel}>
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            maxLength={255}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="e.g. rahul@email.com"
            className={authField}
            {...(errors.email ? { "aria-invalid": true, "aria-describedby": "login-email-error" } : {})}
          />
          <FieldError id="login-email-error" message={errors.email} />
        </div>
        <div>
          <label htmlFor="login-password" className={authLabel}>
            Password
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
            className={authField}
            {...(errors.password ? { "aria-invalid": true, "aria-describedby": "login-password-error" } : {})}
          />
          <FieldError id="login-password-error" message={errors.password} />
        </div>
        <div>
          <FieldError id="login-form-error" message={errors.form} />
          <button type="submit" disabled={mutation.isPending} className={`${authSubmit} mt-1`}>
            {mutation.isPending ? "Logging in…" : "Log in"}
          </button>
        </div>
      </form>
    </AuthShell>
  );
}
