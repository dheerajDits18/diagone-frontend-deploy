"use client";

import * as React from "react";
import { ArrowLeft, Clock, ShieldCheck } from "lucide-react";
import { useAuth, SESSION_WARNING_MS } from "@/context/AuthContext";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { isAuthApiConfigured } from "@/lib/auth-api";
import { useRouter } from "@/context/Router";
import { LogoMark } from "./Logo";

function fmt(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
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

/** Sign-in screen shown after sign-out or an idle timeout. Password, then a two-factor code. */
export function SignInScreen() {
  const { locked, unlock, signIn, forgotPassword, resetPassword, def, lockReason } = useAuth();
  const { navigate } = useRouter();
  const [resetToken, setResetToken] = React.useState(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    return params.get("token") ?? params.get("resetToken") ?? "";
  });
  const [step, setStep] = React.useState<"password" | "code" | "forgot" | "reset">(() => resetToken ? "reset" : "password");
  const [emailInput, setEmailInput] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [code, setCode] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [err, setErr] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  if (!locked) return null;
  const email = `${def.persona.name.replace("Dr. ", "").toLowerCase().replace(/[^a-z]+/g, ".")}@${def.key === "clinic" || def.key === "doctor" ? "lakeside-ent.example" : "diagone.example"}`;

  return (
    <div className="fixed inset-0 z-[70] grid bg-surface md:grid-cols-2">
      <div className="flex flex-col px-6 py-8 md:px-16">
        <div className="flex flex-col items-center">
          <LogoMark tone="brand" className="size-12" />
          <span className="mt-1 text-lg font-bold tracking-[0.2em] text-accent">DIAGONE</span>
        </div>
        <form
          className="mx-auto mt-16 w-full max-w-sm"
          onSubmit={(e) => {
            e.preventDefault();
            if (isAuthApiConfigured) {
              setErr(null);
              setNotice(null);
              setSubmitting(true);
              void (async () => {
                try {
                  if (step === "password") {
                    if (!emailInput.trim() || !password) throw new Error("Enter your email and password.");
                    const home = await signIn(emailInput.trim(), password);
                    setPassword("");
                    navigate(home);
                  } else if (step === "forgot") {
                    if (!emailInput.trim()) throw new Error("Enter your account email.");
                    await forgotPassword(emailInput.trim());
                    setNotice("If an account exists for that email, password reset instructions have been sent.");
                  } else if (step === "reset") {
                    if (!resetToken.trim() || !newPassword) throw new Error("Enter the reset token and a new password.");
                    await resetPassword(resetToken.trim(), newPassword);
                    setNewPassword("");
                    setResetToken("");
                    setStep("password");
                    setNotice("Password updated. Sign in with your new password.");
                  }
                } catch (error) {
                  setErr(error instanceof Error ? error.message : "Unable to complete the request.");
                } finally {
                  setSubmitting(false);
                }
              })()
              return;
            }
            if (step === "password") {
              if (password.length < 4) return setErr("Enter your password.");
              setErr(null);
              setStep("code");
              return;
            }
            if (!/^\d{6}$/.test(code)) return setErr("Enter the 6-digit code sent to your phone.");
            setErr(null);
            setCode("");
            setPassword("");
            setStep("password");
            unlock();
          }}
        >
          {(step === "code" || step === "forgot" || step === "reset") && (
            <button type="button" onClick={() => { setStep("password"); setErr(null); setNotice(null); }} className="mb-6 grid size-7 place-items-center rounded border border-hairline text-subtle hover:bg-slate-50" aria-label="Back">
              <ArrowLeft className="size-4" />
            </button>
          )}
          <h1 className="text-center text-xl font-semibold text-ink">
            {step === "password" ? `Welcome back, ${def.persona.name.split(" ").slice(-2, -1)[0] ?? def.persona.name}` : step === "code" ? "Enter your verification code" : step === "forgot" ? "Reset your password" : "Choose a new password"}
          </h1>
          <p className="mt-1 text-center text-[13px] text-muted">
            {step === "password"
              ? lockReason === "timeout"
                ? "You were signed out after 15 minutes without activity."
                : "Sign in to your Diagone account."
              : step === "code"
                ? "We sent a 6-digit code to the phone number on your account. Any 6 digits work in the demo."
                : step === "forgot"
                  ? "Enter your account email and we’ll send password reset instructions."
                  : "Enter the reset token from your email and choose a new password."}
          </p>
          {step === "password" || step === "forgot" ? (
            <div className="mt-8 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="si-email">Email</Label>
                <Input
                  id="si-email"
                  type="email"
                  autoComplete="username"
                  value={isAuthApiConfigured ? emailInput : email}
                  onChange={(e) => setEmailInput(e.target.value)}
                  readOnly={!isAuthApiConfigured}
                  required
                  className={!isAuthApiConfigured ? "bg-slate-50" : undefined}
                />
              </div>
              {step === "password" && <div className="space-y-1.5">
                <Label htmlFor="si-pass">Your password</Label>
                <Input id="si-pass" type="password" autoComplete="current-password" autoFocus placeholder="Enter password" value={password} onChange={(e) => setPassword(e.target.value)} invalid={!!err} required />
              </div>}
            </div>
          ) : step === "code" ? (
            <div className="mt-8 space-y-1.5">
              <Label htmlFor="si-code">Verification code</Label>
              <Input id="si-code" inputMode="numeric" autoFocus maxLength={6} placeholder="000000" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} invalid={!!err} className="num text-center text-lg tracking-[0.5em]" />
            </div>
          ) : (
            <div className="mt-8 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="si-reset-token">Reset token</Label>
                <Input id="si-reset-token" autoFocus value={resetToken} onChange={(e) => setResetToken(e.target.value)} invalid={!!err} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="si-new-password">New password</Label>
                <Input id="si-new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} invalid={!!err} required />
              </div>
            </div>
          )}
          {err && <p className="mt-2 text-xs text-rose-600">{err}</p>}
          {notice && <p className="mt-2 text-xs text-emerald-700" role="status">{notice}</p>}
          <Button type="submit" className="mt-6 h-9 w-full" disabled={submitting}>
            {isAuthApiConfigured
              ? submitting ? "Submitting…" : step === "password" ? "Sign in" : step === "forgot" ? "Send reset instructions" : "Update password"
              : step === "password" ? "Submit" : (
              <>
                <ShieldCheck /> Verify and sign in
              </>
            )}
          </Button>
          {isAuthApiConfigured && step === "password" && (
            <button type="button" onClick={() => { setStep("forgot"); setErr(null); setNotice(null); }} className="mt-4 w-full text-center text-[12px] font-medium text-primary hover:underline">
              Forgot password?
            </button>
          )}
          {!isAuthApiConfigured && <p className="mt-4 text-center text-[12px] text-subtle">Demo: type any password, then any 6 digits.</p>}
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
