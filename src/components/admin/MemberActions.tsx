import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Ban, CircleMinus, CirclePlus, KeyRound, LogIn, Pencil, ShieldCheck, Zap, type LucideIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { authField, authLabel } from "@/components/member/AuthShell";
import { goldButton } from "@/components/member/ui";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { adminDirectLogin, adminResetPassword, adminSetBlocked, adminUpdateMember } from "@/lib/admin.functions";
import type { AdminMember } from "@/lib/admin.queries";
import { money } from "@/lib/plan";

export type MemberActionType = "edit" | "block" | "add" | "remove" | "activate" | "leader" | "login" | "reset";
export type MemberAction = { type: MemberActionType; member: AdminMember };
type Activation = { total: number; short: number; long: number };

export const LEADER_MODULES = ["60-Month Cashback Module", "Leadership Achievement System", "Tour & Travel Reward System", "Awards & Rewards System"];

const iconButton =
  "inline-grid size-8 shrink-0 place-items-center rounded-full border border-border bg-background text-foreground/75 transition-colors hover:bg-card hover:text-foreground disabled:pointer-events-none disabled:opacity-35";

/** The row of member controls, kept on one line. */
export function MemberActionButtons({ member: m, onAction }: { member: AdminMember; onAction: (type: MemberActionType) => void }) {
  const buttons: { type: MemberActionType; label: string; icon: LucideIcon; tone?: string; disabled?: boolean }[] = [
    { type: "edit", label: "Edit", icon: Pencil },
    { type: "block", label: m.blocked ? "Unblock" : "Block", icon: m.blocked ? ShieldCheck : Ban, tone: m.blocked ? "text-blue" : "text-destructive", disabled: m.is_admin },
    { type: "add", label: "Add funds", icon: CirclePlus, tone: "text-blue" },
    { type: "remove", label: "Remove funds", icon: CircleMinus, tone: "text-destructive" },
    { type: "activate", label: "Activate", icon: Zap, tone: "text-gold-deep", disabled: m.activated_at !== null },
    { type: "login", label: "Login", icon: LogIn, tone: "text-purple", disabled: m.is_admin || m.blocked },
    { type: "reset", label: "Reset password", icon: KeyRound },
  ];
  return (
    <div className="flex flex-nowrap items-center gap-1.5">
      {buttons.map((b) => (
        <button key={b.type} type="button" title={b.label} aria-label={b.label} disabled={b.disabled} onClick={() => onAction(b.type)} className={`${iconButton} ${b.tone ?? ""}`}>
          <b.icon className="size-4" strokeWidth={1.75} />
        </button>
      ))}
    </div>
  );
}

export function MemberActionDialog({ action, activation, onClose }: { action: MemberAction | null; activation: Activation; onClose: () => void }) {
  return (
    <Dialog open={action !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        {action && <ActionForm key={`${action.type}-${action.member.member_id}`} action={action} activation={activation} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function ActionForm({ action: { type, member: m }, activation, onClose }: { action: MemberAction; activation: Activation; onClose: () => void }) {
  const queryClient = useQueryClient();
  const updateMember = useServerFn(adminUpdateMember);
  const setBlocked = useServerFn(adminSetBlocked);
  const resetPassword = useServerFn(adminResetPassword);
  const directLogin = useServerFn(adminDirectLogin);

  const [fullName, setFullName] = useState(m.full_name);
  const [mobile, setMobile] = useState(m.mobile);
  const [email, setEmail] = useState(m.email ?? "");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string>();
  const [loginUrl, setLoginUrl] = useState<string>();

  const who = `${m.full_name} (${m.member_id})`;
  const copy: Record<MemberActionType, { title: string; text: string; submit: string }> = {
    edit: { title: "Edit member", text: `Change the details of ${who}.`, submit: "Save changes" },
    block: m.blocked
      ? { title: "Unblock member", text: `${who} will be able to log in and use their account again.`, submit: "Unblock" }
      : { title: "Block member", text: `${who} will not be able to log in, deposit or withdraw until you unblock them.`, submit: "Block member" },
    add: { title: "Add funds", text: `Add money to the wallet of ${who}. Wallet now: ${money(m.wallet_balance)}.`, submit: "Add funds" },
    remove: { title: "Remove funds", text: `Take money out of the wallet of ${who}. Wallet now: ${money(m.wallet_balance)}.`, submit: "Remove funds" },
    activate: {
      title: `Activate with ${money(activation.total)}`,
      text: `${who} becomes active without sending a payment: ${money(activation.short)} goes to Short-Term and ${money(activation.long)} to Long-Term.`,
      submit: "Activate member",
    },
    leader: m.is_leader
      ? { title: "Switch Leader off", text: `${who} will no longer see these on their dashboard:`, submit: "Switch off" }
      : { title: "Switch Leader on", text: `${who} will see these on their dashboard:`, submit: "Switch on" },
    login: { title: "Direct login", text: `Opens the dashboard of ${who} in a new tab. You stay logged in as admin in this tab.`, submit: "Open dashboard" },
    reset: { title: "Reset password", text: `Set a new password for ${who}. Their old password stops working at once.`, submit: "Set new password" },
  };
  const c = copy[type];

  const run = useMutation({
    mutationFn: async (): Promise<string | null> => {
      const base = { memberId: m.member_id, pin };
      const done = (r: { ok: true } | { ok: false; message: string }) => {
        if (!r.ok) throw new Error(r.message);
        return null;
      };
      const rpcDone = (failed: { message: string } | null) => {
        if (failed) throw new Error(failed.message);
        return null;
      };
      switch (type) {
        case "edit":
          return done(await updateMember({ data: { ...base, fullName, mobile, email } }));
        case "block":
          return done(await setBlocked({ data: { ...base, blocked: !m.blocked } }));
        case "reset":
          return done(await resetPassword({ data: { ...base, password } }));
        case "login": {
          const r = await directLogin({ data: base });
          if (!r.ok) throw new Error(r.message);
          return r.token;
        }
        case "add":
        case "remove": {
          const value = Number(amount);
          const { error: failed } = await supabase.rpc("admin_adjust_wallet", { p_member_id: m.member_id, p_amount: type === "add" ? value : -value, p_note: note, p_pin: pin });
          return rpcDone(failed);
        }
        case "leader": {
          const { error: failed } = await supabase.rpc("admin_set_member_leader", { p_member_id: m.member_id, p_leader: !m.is_leader, p_pin: pin });
          return rpcDone(failed);
        }
        case "activate": {
          const { error: failed } = await supabase.rpc("admin_activate_member", { p_member_id: m.member_id, p_pin: pin });
          return rpcDone(failed);
        }
      }
    },
    onSuccess: async (token) => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      if (token) {
        const url = `/direct-login#t=${encodeURIComponent(token)}`;
        if (!window.open(url, "_blank")) {
          setLoginUrl(url);
          return;
        }
      }
      toast.success(`${c.title}: done for ${m.member_id}`);
      onClose();
    },
    onError: (e) => setError(e.message),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    const problem =
      type === "edit" && fullName.trim() === ""
        ? "Enter the member's name"
        : type === "edit" && !/^\+?[0-9]{7,15}$/.test(mobile.replace(/[\s()-]/g, ""))
          ? "Enter a valid mobile number"
          : type === "edit" && !/^\S+@\S+\.\S+$/.test(email.trim())
            ? "Enter a valid email address"
            : (type === "add" || type === "remove") && !(value > 0 && Math.round(value * 100) === value * 100)
              ? "Enter the amount in dollars"
              : (type === "add" || type === "remove") && note.trim().length < 3
                ? "Write what this amount is for"
                : type === "reset" && password.length < 8
                  ? "The new password needs at least 8 characters"
                  : pin === ""
                    ? "Enter the action password"
                    : null;
    if (problem) {
      setError(problem);
      return;
    }
    setError(undefined);
    run.mutate();
  };

  const field = (id: string, label: string, value: string, set: (v: string) => void, extra: { type?: string; inputMode?: "decimal" | "numeric" | "tel" | "email"; auto?: string } = {}) => (
    <div>
      <label htmlFor={id} className={authLabel}>
        {label}
      </label>
      <input id={id} type={extra.type ?? "text"} inputMode={extra.inputMode} autoComplete={extra.auto ?? "off"} value={value} onChange={(e) => set(e.target.value)} className={authField} />
    </div>
  );

  return (
    <form onSubmit={onSubmit} noValidate>
      <DialogHeader>
        <DialogTitle className="text-xl font-medium">{c.title}</DialogTitle>
        <DialogDescription>{c.text}</DialogDescription>
      </DialogHeader>
      {type === "leader" && (
        <ul className="mt-3 grid gap-1.5 rounded-2xl bg-card p-4 text-sm">
          {LEADER_MODULES.map((name) => (
            <li key={name} className="flex items-center gap-2">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
              {name}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 grid gap-4">
        {type === "edit" && (
          <>
            {field("act-name", "Full name", fullName, setFullName)}
            {field("act-mobile", "Mobile", mobile, setMobile, { inputMode: "tel" })}
            {field("act-email", "Email", email, setEmail, { type: "email", inputMode: "email" })}
          </>
        )}
        {(type === "add" || type === "remove") && (
          <>
            {field("act-amount", "Amount ($)", amount, setAmount, { inputMode: "decimal" })}
            {field("act-note", "What is this for?", note, setNote)}
          </>
        )}
        {type === "reset" && field("act-password", "New password", password, setPassword, { auto: "new-password" })}
        {field("act-pin", "Action password", pin, setPin, { type: "password", inputMode: "numeric", auto: "one-time-code" })}
      </div>
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {loginUrl && (
        <p className="mt-4 text-sm">
          Your browser stopped the new tab.{" "}
          <a href={loginUrl} target="_blank" rel="noreferrer" onClick={onClose} className="font-medium text-purple underline">
            Open the member's dashboard
          </a>
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onClose} className="inline-flex h-11 items-center rounded-full border border-border px-6 text-sm font-medium">
          Cancel
        </button>
        <button type="submit" disabled={run.isPending} className={goldButton}>
          {run.isPending ? "Working…" : c.submit}
        </button>
      </div>
    </form>
  );
}
