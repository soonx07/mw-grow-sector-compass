import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { authField, authLabel, FieldError } from "@/components/member/AuthShell";
import { MemberError, MemberNotFound } from "@/components/member/MemberError";
import { goldButton, navyButton, PageHeader, panel } from "@/components/member/ui";
import { supabase } from "@/integrations/supabase/client";
import { myProfileQuery, mySponsorQuery } from "@/lib/member.queries";
import { myStatusQuery } from "@/lib/plan.queries";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile — MW Grow" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context: { queryClient, user } }) =>
    Promise.all([
      queryClient.ensureQueryData(myProfileQuery(user.id)),
      queryClient.ensureQueryData(mySponsorQuery(user.id)),
      queryClient.ensureQueryData(myStatusQuery(user.id)),
    ]),
  component: ProfilePage,
  errorComponent: MemberError,
  notFoundComponent: MemberNotFound,
});

function ProfilePage() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(myProfileQuery(user.id));
  const { data: sponsor } = useSuspenseQuery(mySponsorQuery(user.id));
  const { data: status } = useSuspenseQuery(myStatusQuery(user.id));
  if (!profile) return <MemberNotFound />;

  const rows = [
    { label: "Name", value: profile.full_name },
    { label: "Member ID", value: profile.member_id },
    { label: "Email", value: user.email ?? "—" },
    { label: "Mobile", value: profile.mobile },
    { label: "Sponsor", value: sponsor ? `${sponsor.member_id} (${sponsor.full_name})` : "—" },
    { label: "Joined", value: format(new Date(profile.created_at), "d MMM yyyy") },
    { label: "Membership", value: status.activatedAt ? `Active since ${format(new Date(status.activatedAt), "d MMM yyyy")}` : "Not active" },
  ];

  return (
    <>
      <PageHeader eyebrow="Profile" title="Your details" />
      <section className={`${panel} mt-6 max-w-2xl`}>
        <dl className="grid gap-4 text-sm">
          {rows.map((d) => (
            <div key={d.label} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
              <dt className="text-muted-foreground">{d.label}</dt>
              <dd className="font-medium break-words">{d.value}</dd>
            </div>
          ))}
        </dl>
        <Link to="/welcome" className={`${navyButton} mt-8`}>
          View welcome letter
        </Link>
      </section>
      <PasswordForm email={user.email ?? ""} />
    </>
  );
}

function PasswordForm({ email }: { email: string }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string>();

  const change = useMutation({
    mutationFn: async () => {
      // The current password is checked here by signing in with it; the account server may not check it itself.
      const check = await supabase.auth.signInWithPassword({ email, password: current });
      if (check.error) throw new Error("Your current password is wrong");
      const { error: failed } = await supabase.auth.updateUser({ password: next, current_password: current });
      if (failed) throw new Error(failed.message || "We couldn't change your password. Please try again.");
    },
    onSuccess: () => {
      setCurrent("");
      setNext("");
      setConfirm("");
      toast.success("Password changed");
    },
    onError: (e) => setError(e.message),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const problem =
      current === ""
        ? "Enter your current password"
        : next.length < 8
          ? "The new password needs at least 8 characters"
          : next !== confirm
            ? "The two new passwords do not match"
            : null;
    if (problem) {
      setError(problem);
      return;
    }
    setError(undefined);
    change.mutate();
  };

  const fields = [
    { id: "pw-current", label: "Current password", value: current, set: setCurrent, auto: "current-password" },
    { id: "pw-new", label: "New password", value: next, set: setNext, auto: "new-password" },
    { id: "pw-confirm", label: "Confirm new password", value: confirm, set: setConfirm, auto: "new-password" },
  ];

  return (
    <form onSubmit={onSubmit} noValidate className={`${panel} mt-4 max-w-2xl`}>
      <h2 className="text-xl font-medium">Change password</h2>
      <div className="mt-5 grid gap-4">
        {fields.map((f) => (
          <div key={f.id}>
            <label htmlFor={f.id} className={authLabel}>
              {f.label}
            </label>
            <input id={f.id} type="password" autoComplete={f.auto} maxLength={72} value={f.value} onChange={(e) => f.set(e.target.value)} className={authField} />
          </div>
        ))}
      </div>
      <FieldError id="pw-error" message={error} />
      <button type="submit" disabled={change.isPending} className={`${goldButton} mt-5`}>
        {change.isPending ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}
