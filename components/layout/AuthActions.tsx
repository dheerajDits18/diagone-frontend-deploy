"use client";

import * as React from "react";
import { KeyRound, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { PasswordField } from "@/components/auth/PasswordField";
import { PasswordRules } from "@/components/auth/PasswordRules";
import { FieldError } from "@/components/shared/Form";
import { changePasswordSchema, validate, type FieldErrors } from "@/lib/validation";

export function AuthActions({ part = "all", buttonClassName }: { part?: "all" | "header" | "password"; buttonClassName?: string }) {
  // "Act as a user" is hidden for the demo (Fix 3): it asked for an internal user ID no screen shows.
  // "Stop impersonating" stays, so a session that is already acting as someone can still end.
  const { apiAuthenticated, isImpersonating, changePassword, stopImpersonating } = useAuth();
  const [passwordOpen, setPasswordOpen] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [fields, setFields] = React.useState<FieldErrors>({});
  const clear = (key: string) => setFields((f) => (f[key] ? { ...f, [key]: undefined } : f));

  if (!apiAuthenticated) return null;

  const submitPasswordChange = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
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
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setBusy(false);
    }
  };

  const endImpersonation = async () => {
    setBusy(true);
    try {
      await stopImpersonating();
      toast.success("Returned to your administrator session");
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {part !== "header" && (
        <Button
          variant="ghost"
          size="icon-sm"
          className={buttonClassName}
          onClick={() => { setFields({}); setPasswordOpen(true); }}
          aria-label="Change password"
          title="Change password"
        >
          <KeyRound />
        </Button>
      )}
      {part === "password" ? null : isImpersonating ? (
        <Button variant="ghost" size="icon-sm" onClick={endImpersonation} disabled={busy} aria-label="Stop impersonating" title="Stop impersonating">
          <Undo2 />
        </Button>
      ) : null}

      {part !== "header" && <Dialog open={passwordOpen} onOpenChange={setPasswordOpen}>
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
          </form>
        </DialogContent>
      </Dialog>}

    </>
  );
}