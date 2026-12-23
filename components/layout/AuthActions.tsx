"use client";

import * as React from "react";
import { Eye, KeyRound, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { describeAuthError } from "@/lib/auth-api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordField } from "@/components/auth/PasswordField";
import { PasswordRules } from "@/components/auth/PasswordRules";
import { FieldError } from "@/components/shared/Form";
import { changePasswordSchema, impersonateSchema, validate, type FieldErrors } from "@/lib/validation";

export function AuthActions() {
  const { apiAuthenticated, isSuperAdmin, isImpersonating, changePassword, impersonate, stopImpersonating } = useAuth();
  const [passwordOpen, setPasswordOpen] = React.useState(false);
  const [impersonateOpen, setImpersonateOpen] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [userId, setUserId] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fields, setFields] = React.useState<FieldErrors>({});
  const clear = (key: string) => setFields((f) => (f[key] ? { ...f, [key]: undefined } : f));

  if (!apiAuthenticated) return null;

  const submitPasswordChange = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const checked = validate(changePasswordSchema, { currentPassword, newPassword, confirmPassword });
    setFields(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    setBusy(true);
    try {
      await changePassword(currentPassword, newPassword);
      setPasswordOpen(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password changed", { description: "You stay signed in on this device; other devices were signed out." });
    } catch (reason) {
      setError(describeAuthError(reason, "Unable to update password."));
    } finally {
      setBusy(false);
    }
  };

  const beginImpersonation = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const checked = validate(impersonateSchema, { userId });
    setFields(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    setBusy(true);
    try {
      await impersonate(userId.trim());
      setImpersonateOpen(false);
      setUserId("");
      toast.success("Impersonation started");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to impersonate user.");
    } finally {
      setBusy(false);
    }
  };

  const endImpersonation = async () => {
    setBusy(true);
    try {
      await stopImpersonating();
      toast.success("Returned to your administrator session");
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Unable to restore the administrator session.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => { setError(null); setFields({}); setPasswordOpen(true); }}
        aria-label="Change password"
        title="Change password"
      >
        <KeyRound />
      </Button>
      {isImpersonating ? (
        <Button variant="ghost" size="icon-sm" onClick={endImpersonation} disabled={busy} aria-label="Stop impersonating" title="Stop impersonating">
          <Undo2 />
        </Button>
      ) : isSuperAdmin ? (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => { setError(null); setFields({}); setImpersonateOpen(true); }}
          aria-label="Impersonate user"
          title="Impersonate user"
        >
          <Eye />
        </Button>
      ) : null}

      <Dialog open={passwordOpen} onOpenChange={setPasswordOpen}>
        <DialogContent
          title="Change password"
          description="Enter your current password and choose a new one."
          footer={
            <>
              <Button variant="outline" type="button" onClick={() => setPasswordOpen(false)}>Cancel</Button>
              <Button type="submit" form="change-password-form" disabled={busy}>{busy ? "Updating…" : "Update password"}</Button>
            </>
          }
        >
          <form id="change-password-form" onSubmit={submitPasswordChange} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="current-password">Current password</Label>
              <PasswordField id="current-password" name="current-password" autoComplete="current-password" value={currentPassword} onChange={(event) => { setCurrentPassword(event.target.value); clear("currentPassword"); }} invalid={!!fields.currentPassword} aria-describedby={fields.currentPassword ? "current-password-error" : undefined} />
              <FieldError id="current-password-error">{fields.currentPassword}</FieldError>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-password">New password</Label>
              <PasswordField id="new-password" name="new-password" autoComplete="new-password" aria-describedby={fields.newPassword ? "new-password-error change-password-rules" : "change-password-rules"} value={newPassword} onChange={(event) => { setNewPassword(event.target.value); clear("newPassword"); }} invalid={!!fields.newPassword} />
              <FieldError id="new-password-error">{fields.newPassword}</FieldError>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <PasswordField id="confirm-password" name="confirm-password" autoComplete="new-password" value={confirmPassword} onChange={(event) => { setConfirmPassword(event.target.value); clear("confirmPassword"); }} invalid={!!fields.confirmPassword} aria-describedby={fields.confirmPassword ? "confirm-password-error" : undefined} />
              <FieldError id="confirm-password-error">{fields.confirmPassword}</FieldError>
            </div>
            <PasswordRules id="change-password-rules" password={newPassword} />
            {error && <p className="text-sm text-rose-700" role="alert">{error}</p>}
          </form>
        </DialogContent>
      </Dialog>

      {isSuperAdmin && !isImpersonating && (
        <Dialog open={impersonateOpen} onOpenChange={setImpersonateOpen}>
          <DialogContent
            title="Impersonate user"
            description="Your actions will be audited and the session is limited by the API to 30 minutes."
            footer={
              <>
                <Button variant="outline" type="button" onClick={() => setImpersonateOpen(false)}>Cancel</Button>
                <Button type="submit" form="impersonate-form" disabled={busy}>{busy ? "Starting…" : "Start impersonation"}</Button>
              </>
            }
          >
            <form id="impersonate-form" onSubmit={beginImpersonation} className="space-y-3" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="impersonate-user-id">User ID</Label>
                <Input id="impersonate-user-id" value={userId} onChange={(event) => { setUserId(event.target.value); clear("userId"); }} invalid={!!fields.userId} aria-describedby={fields.userId ? "impersonate-user-id-error" : undefined} />
                <FieldError id="impersonate-user-id-error">{fields.userId}</FieldError>
              </div>
              {error && <p className="text-xs text-rose-600" role="alert">{error}</p>}
            </form>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}