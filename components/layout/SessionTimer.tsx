"use client";

import * as React from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  LogIn,
  Mail,
} from "lucide-react";
import { useAuth, SESSION_WARNING_MS } from "@/context/AuthContext";
import { useRouter } from "@/context/Router";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tooltip } from "@/components/ui/tooltip";
import { PasswordField } from "@/components/auth/PasswordField";
import { PasswordRules } from "@/components/auth/PasswordRules";
import { cn } from "@/lib/utils";
import { AuthApiError } from "@/lib/auth-api";
import { FieldError } from "@/components/shared/Form";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  validate,
  type FieldErrors,
} from "@/lib/validation";
import { AuthHeading, AuthShell } from "@/components/auth/AuthShell";
import { AuthInput } from "@/components/auth/AuthInput";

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
            "num inline-flex h-10 items-center gap-1.5 rounded-ctl border px-3 text-[13px] font-semibold",
            warning
              ? "border-transparent bg-danger text-white"
              : remaining < 5 * 60_000
                ? "border-transparent bg-warn text-deep"
                : "border-topbar-line bg-topbar-ctl text-white",
          )}
        >
          <Clock className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">Session</span> {fmt(remaining)}
        </span>
      </Tooltip>
      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
      <Dialog open={warning} onOpenChange={() => extendSession()}>
        <DialogContent
          title="Your session is about to end"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            stayRef.current?.focus();
          }}
          footer={
            <Button ref={stayRef} onClick={extendSession}>
              Stay signed in
            </Button>
          }
        >
          <p className="text-[13px] text-muted">
            For patient privacy you will be signed out in{" "}
            <span className="num font-semibold text-ink">{fmt(remaining)}</span>
            . Unsaved changes stay in your draft.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Text links on the auth screens: 14 px, at least 44 px tall to tap, with a visible focus ring. */
const AUTH_LINK_CLASS =
  "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md text-sm font-semibold text-primary-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";
const AUTH_BUTTON_CLASS =
  "mt-6 h-[46px] w-full rounded-[13px] text-sm focus-visible:outline-none focus-visible:ring-[0.2rem] focus-visible:ring-primary/30";

export function SignInScreen() {
  const {
    locked,
    signIn,
    forgotPassword,
    resetPassword,
    lockReason,
    pendingLink,
    clearPendingLink,
  } = useAuth();
  const { navigate } = useRouter();
  // A reset or invitation link's one-time token, read on load by AuthProvider and kept in memory only.
  const [link] = React.useState(
    () => pendingLink ?? { token: "", invite: false },
  );
  const [resetToken, setResetToken] = React.useState(link.token);
  const [step, setStep] = React.useState<"password" | "forgot" | "reset">(() =>
    link.token ? "reset" : "password",
  );
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [linkInvalid, setLinkInvalid] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [fields, setFields] = React.useState<FieldErrors>({});
  const [notice, setNotice] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  if (!locked) return null;

  const backToSignIn = () => {
    setStep("password");
    setLinkInvalid(false);
    setFields({});
    setNotice(null);
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);
    const checked =
      step === "password"
        ? validate(signInSchema, { email, password })
        : step === "forgot"
          ? validate(forgotPasswordSchema, { email })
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
          setNotice(
            message ??
              "Request received. If no email arrives, ask your administrator for a new sign-in link.",
          );
        } else {
          await resetPassword(resetToken, newPassword);
          setNewPassword("");
          setConfirmPassword("");
          setResetToken("");
          clearPendingLink();
          setStep("password");
          setNotice(
            link.invite
              ? "Password set. Sign in with your new password."
              : "Password updated. Sign in with your new password.",
          );
        }
      } catch (reason) {
        if (
          step === "reset" &&
          reason instanceof AuthApiError &&
          reason.code === "LINK_INVALID"
        ) {
          setLinkInvalid(true);
          setResetToken("");
          clearPendingLink();
        }
        // Any other failure was already toasted by the API client.
      } finally {
        setSubmitting(false);
      }
    })();
  };

  const heading = linkInvalid
    ? "This link has expired or was already used"
    : step === "password"
      ? "Sign in to Diagone"
      : step === "forgot"
        ? "Reset your password"
        : link.invite
          ? "Set your password"
          : "Choose a new password";
  const subtitle = linkInvalid
    ? // An invitation is renewed by an administrator, not from here (W7).
      link.invite
      ? "Ask your administrator for a new invitation."
      : "Request a new link, or ask your administrator for one."
    : step === "password"
      ? lockReason === "timeout"
        ? "You were signed out after 15 minutes without activity."
        : lockReason === "unavailable"
          ? "Diagone can't be reached right now. Try again in a minute."
          : lockReason === "norole"
            ? "Your account has no role set up yet. Ask your administrator."
            : "Sign in to your Diagone account."
      : step === "forgot"
        ? "Enter your account email to request a reset link."
        : link.invite
          ? "You have been invited to Diagone. Choose a password to finish setting up your account."
          : "Choose a new password for your account.";
  const busyLabel =
    step === "password"
      ? "Signing in…"
      : step === "forgot"
        ? "Requesting…"
        : "Saving…";

  return (
    <AuthShell>
      <form onSubmit={submit} noValidate>
        {(step === "forgot" || step === "reset") && (
          <button
            type="button"
            onClick={backToSignIn}
            className={cn(AUTH_LINK_CLASS, "-mt-2 mb-3")}
          >
            <ArrowLeft className="size-4" aria-hidden />
            Back to sign in
          </button>
        )}
        <AuthHeading title={heading} subtitle={subtitle} />

        {(step === "password" || step === "forgot") && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="si-email">Email</Label>
              <AuthInput
                id="si-email"
                name="email"
                type="email"
                icon={Mail}
                placeholder="name@company.com"
                autoComplete="username"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (fields.email)
                    setFields((f) => ({ ...f, email: undefined }));
                }}
                invalid={!!fields.email}
                aria-describedby={fields.email ? "si-email-error" : undefined}
              />
              <FieldError id="si-email-error">{fields.email}</FieldError>
            </div>
            {step === "password" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="si-pass">Password</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setStep("forgot");
                      setFields({});
                      setNotice(null);
                    }}
                    className="cursor-pointer rounded text-[13px] font-semibold text-primary-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    Forgot password?
                  </button>
                </div>
                <PasswordField
                  id="si-pass"
                  name="password"
                  leadingIcon
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (fields.password)
                      setFields((f) => ({ ...f, password: undefined }));
                  }}
                  invalid={!!fields.password}
                  aria-describedby={
                    fields.password ? "si-pass-error" : undefined
                  }
                />
                <FieldError id="si-pass-error">{fields.password}</FieldError>
              </div>
            )}
          </div>
        )}

        {step === "reset" && !linkInvalid && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="si-new-password">New password</Label>
              <PasswordField
                id="si-new-password"
                name="new-password"
                leadingIcon
                autoComplete="new-password"
                autoFocus
                value={newPassword}
                onChange={(event) => {
                  setNewPassword(event.target.value);
                  if (fields.newPassword)
                    setFields((f) => ({ ...f, newPassword: undefined }));
                }}
                invalid={!!fields.newPassword}
                aria-describedby={
                  fields.newPassword
                    ? "si-new-password-error si-password-rules"
                    : "si-password-rules"
                }
              />
              <FieldError id="si-new-password-error">
                {fields.newPassword}
              </FieldError>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="si-confirm-password">Confirm new password</Label>
              <PasswordField
                id="si-confirm-password"
                name="confirm-password"
                leadingIcon
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  if (fields.confirmPassword)
                    setFields((f) => ({ ...f, confirmPassword: undefined }));
                }}
                invalid={!!fields.confirmPassword}
                aria-describedby={
                  fields.confirmPassword ? "si-confirm-error" : undefined
                }
              />
              <FieldError id="si-confirm-error">
                {fields.confirmPassword}
              </FieldError>
            </div>
            <div className="rounded-2xl border border-dashed border-hairline bg-surface-2 px-3.5 py-3">
              <PasswordRules id="si-password-rules" password={newPassword} />
            </div>
          </div>
        )}

        {notice && (
          <p
            className="animate-fade-in mt-5 flex items-start gap-2 rounded-[14px] border border-ok/20 bg-ok-soft px-3.5 py-3 text-sm text-ok-text"
            role="status"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
            {notice}
          </p>
        )}
        {linkInvalid ? (
          link.invite ? (
            <Button
              type="button"
              className={AUTH_BUTTON_CLASS}
              onClick={backToSignIn}
            >
              Back to sign in
            </Button>
          ) : (
            <Button
              type="button"
              className={AUTH_BUTTON_CLASS}
              onClick={() => {
                setLinkInvalid(false);
                setStep("forgot");
              }}
            >
              Request a new link
            </Button>
          )
        ) : (
          <Button
            type="submit"
            className={AUTH_BUTTON_CLASS}
            disabled={submitting}
            aria-busy={submitting || undefined}
          >
            {submitting ? (
              <Loader2 className="motion-safe:animate-spin" aria-hidden />
            ) : step === "password" ? (
              <LogIn aria-hidden />
            ) : null}
            {submitting
              ? busyLabel
              : step === "password"
                ? "Sign in"
                : step === "forgot"
                  ? "Request reset link"
                  : link.invite
                    ? "Set password"
                    : "Update password"}
          </Button>
        )}
      </form>
    </AuthShell>
  );
}
