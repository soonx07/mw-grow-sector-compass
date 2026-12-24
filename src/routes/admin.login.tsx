import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { AuthShell, FieldError, authField, authLabel, authSubmit } from "@/components/member/AuthShell";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { loginSchema } from "@/lib/member.schema";

export const Route = createFileRoute("/admin/login")({
  head: () => ({ meta: [{ title: "Admin Login — MW Grow" }, { name: "robots", content: "noindex" }] }),
  component: AdminLoginPage,
});

const isAdmin = async (userId: string) => {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  return data === true;
};

function AdminLoginPage() {
  const navigate = useNavigate();
  const { user, ready } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();

  // An admin who is already signed in goes straight to the admin dashboard.
  useEffect(() => {
    if (!ready || !user) return;
    let active = true;
    void isAdmin(user.id).then((ok) => {
      if (ok && active) void navigate({ to: "/admin", replace: true });
    });
    return () => {
      active = false;
    };
  }, [ready, user, navigate]);

  const mutation = useMutation({
    mutationFn: async (input: { email: string; password: string }): Promise<string | null> => {
      const { data, error: failed } = await supabase.auth.signInWithPassword(input);
      if (failed || !data.user) return failed && /invalid login/i.test(failed.message) ? "Wrong email or password." : "We couldn't log you in. Please try again.";
      if (await isAdmin(data.user.id)) return null;
      await supabase.auth.signOut();
      return "This account is not an admin account.";
    },
    onSuccess: (problem) => {
      if (problem) setError(problem);
      else void navigate({ to: "/admin", replace: true });
    },
    onError: () => setError("We couldn't log you in. Please try again."),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError("Enter your admin email and password.");
      return;
    }
    setError(undefined);
    mutation.mutate(parsed.data);
  };

  return (
    <AuthShell
      eyebrow="Admin login"
      title="MW Grow Admin Panel"
      text="For company staff only. Members log in from the member login page."
      points={["Approve payments and withdrawals", "See every member and investment", "Change the plan, rates and payment details"]}
    >
      <h2 className="text-2xl font-medium">Admin log in</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Not an admin?{" "}
        <Link to="/auth" className="font-medium text-purple underline-offset-4 hover:underline">
          Member login
        </Link>
      </p>
      <form onSubmit={onSubmit} noValidate className="mt-7 grid gap-5">
        <div>
          <label htmlFor="admin-email" className={authLabel}>
            Email
          </label>
          <input id="admin-email" type="email" autoComplete="email" maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} className={authField} />
        </div>
        <div>
          <label htmlFor="admin-password" className={authLabel}>
            Password
          </label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={authField}
          />
        </div>
        <div>
          <FieldError id="admin-login-error" message={error} />
          <button type="submit" disabled={mutation.isPending} className={`${authSubmit} mt-1`}>
            {mutation.isPending ? "Logging in…" : "Log in to admin"}
          </button>
        </div>
      </form>
    </AuthShell>
  );
}
