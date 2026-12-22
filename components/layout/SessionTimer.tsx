"use client";

import * as React from "react";
import { ArrowLeft, Clock } from "lucide-react";
import { useAuth, SESSION_WARNING_MS } from "@/context/AuthContext";
import { useRouter } from "@/context/Router";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { AuthApiError } from "@/lib/auth-api";
import { PASSWORD_MESSAGE, PASSWORD_PARTS, PASSWORD_RULE } from "@/types/auth";
import { LogoMark } from "./Logo";

function fmt(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function SessionTimer() {
  const { expiresAt, locked, extendSession } = useAuth();
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const remaining = expiresAt - now;
  const warning = !locked && remaining <= SESSION_WARNING_MS;

  return (
    <>
      <Tooltip content="Automatic sign-out after 15 minutes without activity. Any activity resets the timer.">
        <span
          className={cn(
            "num inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[12px] font-medium",
            warning ? "border-rose-200 bg-rose-50 text-rose-700" : remaining < 5 * 60_000 ? "border-amber-200 bg-amber-50 text-amber-800" : "border-hairline bg-surface text-muted",
          )}
          aria-live="polite"
        >
          <Clock className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">Session</span> {fmt(remaining)}
        </span>
      </Tooltip>
      <Dialog open={warning} onOpenChange={() => extendSession()}>
        <DialogContent title="Your session is about to end" footer={<Button onClick={extendSession}>Stay signed in</Button>}>
          <p className="text-[13px] text-muted">
            For patient privacy you will be signed out in <span className="num font-semibold text-ink">{fmt(remaining)}</span>. Unsaved changes stay in your draft.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function SignInScreen() {
  const { locked, signIn, forgotPassword, resetPassword, lockReason } = useAuth();
  const { navigate } = useRouter();
  // A reset or invitation link carries a one-time token. Keep it in memory and take it out of the address bar.
  const [link] = React.useState(() => {
    if (typeof window === "undefined") return { token: "", invite: false };
    const params = new URLSearchParams(window.location.search);
    return { token: params.get("token") ?? "", invite: params.get("invite") === "1" };
  });
  const [resetToken, setResetToken] = React.useState(link.token);
  const [step, setStep] = React.useState<"password" | "forgot" | "reset">(() => link.token ? "reset" : "password");
  React.useEffect(() => {
    if (link.token) window.history.replaceState(null, "", "/login");
  }, [link.token]);
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [linkInvalid, setLinkInvalid] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  if (!locked) return null;

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);

    void (async () => {
      try {
        if (step === "password") {
          if (!email.trim() || !password) throw new Error("Enter your email and password.");
          const home = await signIn(email.trim(), password);
          setPassword("");
          navigate(home);
        } else if (step === "forgot") {
          if (!email.trim()) throw new Error("Enter your account email.");
          await forgotPassword(email.trim());
          setNotice("If an account exists for that email, password reset instructions have been sent.");
        } else {
          if (!PASSWORD_RULE.test(newPassword)) throw new Error(PASSWORD_MESSAGE);
          if (newPassword !== confirmPassword) throw new Error("The passwords do not match.");
          await resetPassword(resetToken, newPassword);
          setNewPassword("");
          setConfirmPassword("");
          setResetToken("");
          setStep("password");
          setNotice(link.invite ? "Password set. Sign in with your new password." : "Password updated. Sign in with your new password.");
        }
      } catch (reason) {
        if (step === "reset" && reason instanceof AuthApiError && (reason.code === "LINK_INVALID" || reason.status === 400 && reason.code !== "VALIDATION_FAILED")) {
          setLinkInvalid(true);
          setError("This link is invalid, expired or already used.");
        } else {
          setError(reason instanceof Error ? reason.message : "Unable to complete the request.");
        }
      } finally {
        setSubmitting(false);
      }
    })();
  };

  return (
    <div className="fixed inset-0 z-[70] grid bg-surface md:grid-cols-2">
      <div className="flex flex-col px-6 py-8 md:px-16">
        <div className="flex flex-col items-center">
          <LogoMark tone="brand" className="size-12" />
          <span className="mt-1 text-lg font-bold tracking-[0.2em] text-accent">DIAGONE</span>
        </div>
        <form className="mx-auto mt-16 w-full max-w-sm" onSubmit={submit}>
          {(step === "forgot" || step === "reset") && (
            <button
              type="button"
              onClick={() => { setStep("password"); setError(null); setNotice(null); }}
              className="mb-6 grid size-7 place-items-center rounded border border-hairline text-subtle hover:bg-slate-50"
              aria-label="Back"
            >
              <ArrowLeft className="size-4" />
            </button>
          )}
          <h1 className="text-center text-xl font-semibold text-ink">
            {step === "password" ? "Sign in to Diagone" : step === "forgot" ? "Reset your password" : link.invite ? "Set your password" : "Choose a new password"}
          </h1>
          <p className="mt-1 text-center text-[13px] text-muted">
            {step === "password"
              ? lockReason === "timeout" ? "You were signed out after 15 minutes without activity." : "Sign in to your Diagone account."
              : step === "forgot" ? "Enter your account email. If it has an account, a reset link will be issued." : link.invite ? "You have been invited to Diagone. Choose a password to finish setting up your account." : "Choose a new password for your account."}
          </p>

          {(step === "password" || step === "forgot") && (
            <div className="mt-8 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="si-email">Email</Label>
                <Input id="si-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
              </div>
              {step === "password" && (
                <div className="space-y-1.5">
                  <Label htmlFor="si-pass">Your password</Label>
                  <Input id="si-pass" type="password" autoComplete="current-password" autoFocus placeholder="Enter password" value={password} onChange={(event) => setPassword(event.target.value)} invalid={!!error} required />
                </div>
              )}
            </div>
          )}

          {step === "reset" && !linkInvalid && (
            <div className="mt-8 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="si-new-password">New password</Label>
                <Input id="si-new-password" type="password" autoComplete="new-password" autoFocus value={newPassword} onChange={(event) => setNewPassword(event.target.value)} invalid={!!error} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="si-confirm-password">Confirm new password</Label>
                <Input id="si-confirm-password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} invalid={!!error} required />
              </div>
              <ul className="space-y-1 text-[12px]" aria-label="Password requirements">
                {PASSWORD_PARTS.map((part) => {
                  const met = part.test(newPassword);
                  return (
                    <li key={part.id} className={met ? "text-emerald-700" : "text-muted"}>
                      <span aria-hidden>{met ? "✓" : "•"}</span> {part.label}
                      <span className="sr-only">{met ? " (met)" : " (not met)"}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {error && <p className="mt-2 text-xs text-rose-600" role="alert">{error}</p>}
          {notice && <p className="mt-2 text-xs text-emerald-700" role="status">{notice}</p>}
          {step === "reset" && linkInvalid ? (
            <Button type="button" className="mt-6 h-9 w-full" onClick={() => { setLinkInvalid(false); setResetToken(""); setStep("forgot"); setError(null); }}>
              Request a new link
            </Button>
          ) : (
          <Button type="submit" className="mt-6 h-9 w-full" disabled={submitting}>
            {submitting ? "Submitting…" : step === "password" ? "Sign in" : step === "forgot" ? "Send reset instructions" : link.invite ? "Set password" : "Update password"}
          </Button>
          )}
          {step === "password" && (
            <button type="button" onClick={() => { setStep("forgot"); setError(null); setNotice(null); }} className="mt-4 w-full text-center text-[12px] font-medium text-primary hover:underline">
              Forgot password?
            </button>
          )}
        </form>
      </div>
      <div className="relative hidden overflow-hidden bg-navy md:block" aria-hidden>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,#0f5d86_0,transparent_45%),radial-gradient(circle_at_80%_70%,#0b6a9a_0,transparent_40%)]" />
        <svg viewBox="0 0 400 400" className="absolute inset-0 m-auto w-[80%] opacity-90">
          <circle cx="200" cy="200" r="150" fill="none" stroke="#ffffff22" strokeWidth="2" />
          <circle cx="200" cy="200" r="110" fill="none" stroke="#ffffff33" strokeWidth="2" />
          <circle cx="200" cy="200" r="70" fill="none" stroke="#ffffff44" strokeWidth="2" />
          <path d="M40 210h70l25-60 40 120 25-60h160" fill="none" stroke="#7dd3fc" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <p className="text-2xl font-semibold">Balance and hearing diagnostics, from referral to report.</p>
          <p className="mt-2 text-sm text-white/70">Orders, scheduling, testing and diagnosis in one secure workspace.</p>
        </div>
      </div>
    </div>
  );
}