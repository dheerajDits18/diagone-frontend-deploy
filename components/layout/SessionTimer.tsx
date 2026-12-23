"use client";

import * as React from "react";
import { ArrowLeft, Clock, Loader2 } from "lucide-react";
import { useAuth, SESSION_WARNING_MS } from "@/context/AuthContext";
import { useRouter } from "@/context/Router";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip } from "@/components/ui/tooltip";
import { AUTH_INPUT_CLASS, PasswordField } from "@/components/auth/PasswordField";
import { PasswordRules } from "@/components/auth/PasswordRules";
import { cn } from "@/lib/utils";
import { AuthApiError, describeAuthError } from "@/lib/auth-api";
import { FieldError } from "@/components/shared/Form";
import { forgotPasswordSchema, resetPasswordSchema, signInSchema, validate, type FieldErrors } from "@/lib/validation";
import { LogoMark } from "./Logo";

/** Final stretch of the warning when screen readers hear the countdown once more. */
const FINAL_NOTICE_MS = 30_000;

function fmt(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function SessionTimer() {
  const { expiresAt, locked, extendSession } = useAuth();
  const [now, setNow] = React.useState(() => Date.now());
  const stayRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const remaining = expiresAt - now;
  const warning = !locked && remaining <= SESSION_WARNING_MS;
  // The visible countdown changes every second, so it is not a live region. This text changes
  // only twice (warning opens, 30 seconds left), and only those changes are announced.
  const announcement = !warning
    ? ""
    : remaining <= FINAL_NOTICE_MS
      ? "Your session ends in 30 seconds."
      : "Your session ends in 2 minutes without activity. Choose Stay signed in to continue.";

  return (
    <>
      <Tooltip content="Automatic sign-out after 15 minutes without activity in any tab. Any activity resets the timer.">
        <span
          className={cn(
            "num inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[12px] font-medium",
            warning ? "border-rose-200 bg-rose-50 text-rose-700" : remaining < 5 * 60_000 ? "border-amber-200 bg-amber-50 text-amber-800" : "border-hairline bg-surface text-muted",
          )}
        >
          <Clock className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">Session</span> {fmt(remaining)}
        </span>
      </Tooltip>
      <span className="sr-only" role="status" aria-live="polite">{announcement}</span>
      <Dialog open={warning} onOpenChange={() => extendSession()}>
        <DialogContent
          title="Your session is about to end"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            stayRef.current?.focus();
          }}
          footer={<Button ref={stayRef} onClick={extendSession}>Stay signed in</Button>}
        >
          <p className="text-[13px] text-muted">
            For patient privacy you will be signed out in <span className="num font-semibold text-ink">{fmt(remaining)}</span>. Unsaved changes stay in your draft.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Text links on the auth screens: 14 px, at least 44 px tall to tap, with a visible focus ring. */
const AUTH_LINK_CLASS =
  "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";
const AUTH_BUTTON_CLASS = "mt-6 h-11 w-full text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";

export function SignInScreen() {
  const { locked, signIn, forgotPassword, resetPassword, lockReason, pendingLink, clearPendingLink } = useAuth();
  const { navigate } = useRouter();
  // A reset or invitation link's one-time token, read on load by AuthProvider and kept in memory only.
  const [link] = React.useState(() => pendingLink ?? { token: "", invite: false });
  const [resetToken, setResetToken] = React.useState(link.token);
  const [step, setStep] = React.useState<"password" | "forgot" | "reset">(() => link.token ? "reset" : "password");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [linkInvalid, setLinkInvalid] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [fields, setFields] = React.useState<FieldErrors>({});
  const [notice, setNotice] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  if (!locked) return null;

  const backToSignIn = () => {
    setStep("password");
    setLinkInvalid(false);
    setError(null);
    setFields({});
    setNotice(null);
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const checked =
      step === "password" ? validate(signInSchema, { email, password })
      : step === "forgot" ? validate(forgotPasswordSchema, { email })
      : validate(resetPasswordSchema, { newPassword, confirmPassword });
    setFields(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    setSubmitting(true);

    void (async () => {
      try {
        if (step === "password") {
          const home = await signIn(email.trim(), password);
          setPassword("");
          navigate(home);
        } else if (step === "forgot") {
          const message = await forgotPassword(email.trim());
          // The API's message says whether reset emails are set up. Never claim one was sent on our own.
          setNotice(message ?? "Request received. If no email arrives, ask your administrator for a new sign-in link.");
        } else {
          await resetPassword(resetToken, newPassword);
          setNewPassword("");
          setConfirmPassword("");
          setResetToken("");
          clearPendingLink();
          setStep("password");
          setNotice(link.invite ? "Password set. Sign in with your new password." : "Password updated. Sign in with your new password.");
        }
      } catch (reason) {
        if (step === "reset" && reason instanceof AuthApiError && reason.code === "LINK_INVALID") {
          setLinkInvalid(true);
          setResetToken("");
          clearPendingLink();
        } else {
          setError(describeAuthError(reason));
        }
      } finally {
        setSubmitting(false);
      }
    })();
  };

  const heading = linkInvalid
    ? "This link has expired or was already used"
    : step === "password" ? "Sign in to Diagone" : step === "forgot" ? "Reset your password" : link.invite ? "Set your password" : "Choose a new password";
  const subtitle = linkInvalid
    // An invitation is renewed by an administrator, not from here (W7).
    ? link.invite ? "Ask your administrator for a new invitation." : "Request a new link, or ask your administrator for one."
    : step === "password"
      ? lockReason === "timeout"
        ? "You were signed out after 15 minutes without activity."
        : lockReason === "unavailable"
          ? "Diagone can't be reached right now. Try again in a minute."
          : lockReason === "norole"
            ? "Your account has no role set up yet. Ask your administrator."
            : "Sign in to your Diagone account."
      : step === "forgot" ? "Enter your account email to request a reset link." : link.invite ? "You have been invited to Diagone. Choose a password to finish setting up your account." : "Choose a new password for your account.";
  const busyLabel = step === "password" ? "Signing in…" : step === "forgot" ? "Requesting…" : "Saving…";

  return (
    <div className="fixed inset-0 z-[70] grid overflow-y-auto bg-surface md:grid-cols-2">
      <div className="flex flex-col px-6 py-8 md:px-16">
        <div className="flex flex-col items-center">
          <LogoMark tone="brand" className="size-12" />
          <span className="mt-1 text-lg font-bold tracking-[0.2em] text-accent">DIAGONE</span>
        </div>
        <form className="mx-auto mt-12 w-full max-w-sm" onSubmit={submit} noValidate>
          {(step === "forgot" || step === "reset") && (
            <button type="button" onClick={backToSignIn} className={cn(AUTH_LINK_CLASS, "mb-4")}>
              <ArrowLeft className="size-4" aria-hidden />
              Back to sign in
            </button>
          )}
          <h1 className="text-center text-xl font-semibold text-ink">{heading}</h1>
          <p className="mt-1 text-center text-sm text-muted">{subtitle}</p>

          {(step === "password" || step === "forgot") && (
            <div className="mt-8 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="si-email">Email</Label>
                <Input
                  id="si-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  className={AUTH_INPUT_CLASS}
                  value={email}
                  onChange={(event) => { setEmail(event.target.value); if (fields.email) setFields((f) => ({ ...f, email: undefined })); }}
                  invalid={!!fields.email}
                  aria-describedby={fields.email ? "si-email-error" : undefined}
                />
                <FieldError id="si-email-error">{fields.email}</FieldError>
              </div>
              {step === "password" && (
                <div className="space-y-1.5">
                  <Label htmlFor="si-pass">Password</Label>
                  <PasswordField
                    id="si-pass"
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => { setPassword(event.target.value); if (fields.password) setFields((f) => ({ ...f, password: undefined })); }}
                    invalid={!!error || !!fields.password}
                    aria-describedby={fields.password ? "si-pass-error" : error ? "si-error" : undefined}
                  />
                  <FieldError id="si-pass-error">{fields.password}</FieldError>
                </div>
              )}
            </div>
          )}

          {step === "reset" && !linkInvalid && (
            <div className="mt-8 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="si-new-password">New password</Label>
                <PasswordField
                  id="si-new-password"
                  name="new-password"
                  autoComplete="new-password"
                  autoFocus
                  value={newPassword}
                  onChange={(event) => { setNewPassword(event.target.value); if (fields.newPassword) setFields((f) => ({ ...f, newPassword: undefined })); }}
                  invalid={!!error || !!fields.newPassword}
                  aria-describedby={fields.newPassword ? "si-new-password-error si-password-rules" : "si-password-rules"}
                />
                <FieldError id="si-new-password-error">{fields.newPassword}</FieldError>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="si-confirm-password">Confirm new password</Label>
                <PasswordField
                  id="si-confirm-password"
                  name="confirm-password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => { setConfirmPassword(event.target.value); if (fields.confirmPassword) setFields((f) => ({ ...f, confirmPassword: undefined })); }}
                  invalid={!!error || !!fields.confirmPassword}
                  aria-describedby={fields.confirmPassword ? "si-confirm-error" : undefined}
                />
                <FieldError id="si-confirm-error">{fields.confirmPassword}</FieldError>
              </div>
              <PasswordRules id="si-password-rules" password={newPassword} />
            </div>
          )}

          {error && <p id="si-error" className="mt-3 text-sm text-rose-700" role="alert">{error}</p>}
          {notice && <p className="mt-3 text-sm text-emerald-700" role="status">{notice}</p>}
          {linkInvalid ? (
            link.invite ? (
              <Button type="button" className={AUTH_BUTTON_CLASS} onClick={backToSignIn}>Back to sign in</Button>
            ) : (
              <Button type="button" className={AUTH_BUTTON_CLASS} onClick={() => { setLinkInvalid(false); setStep("forgot"); setError(null); }}>
                Request a new link
              </Button>
            )
          ) : (
            <Button type="submit" className={AUTH_BUTTON_CLASS} disabled={submitting} aria-busy={submitting || undefined}>
              {submitting && <Loader2 className="motion-safe:animate-spin" aria-hidden />}
              {submitting ? busyLabel : step === "password" ? "Sign in" : step === "forgot" ? "Request reset link" : link.invite ? "Set password" : "Update password"}
            </Button>
          )}
          {step === "password" && (
            <div className="mt-2 text-center">
              <button type="button" onClick={() => { setStep("forgot"); setError(null); setFields({}); setNotice(null); }} className={AUTH_LINK_CLASS}>
                Forgot password?
              </button>
            </div>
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
