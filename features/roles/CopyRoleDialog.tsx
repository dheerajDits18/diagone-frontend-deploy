"use client";

import * as React from "react";
import type { RoleDefinition } from "@/types/rbac";
import { Field } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { adminApi } from "@/lib/admin-api";
import { roleErrors, slug } from "./role-form";

/** A copy of a role as the company's own, to change there: a built-in role itself is shared (SA10). */
export function CopyRoleDialog({
  role,
  takenKeys,
  onClose,
  onCopied,
}: {
  role: RoleDefinition;
  takenKeys: string[];
  onClose: () => void;
  onCopied: (role: RoleDefinition) => void;
}) {
  const [label, setLabel] = React.useState(`${role.label} (copy)`);
  const [tried, setTried] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const key = slug(label);
  const errors = roleErrors({ key, label }, takenKeys);
  const error = errors.label ?? errors.key;

  const copy = async () => {
    setTried(true);
    if (error || busy) return;
    setBusy(true);
    try {
      onCopied(
        await adminApi.cloneRole(role.key, { key, label: label.trim() }),
      );
    } catch {
      // The API client has already toasted why. The name stays for another try.
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent
        title={`Copy ${role.label}`}
        description="Makes a role of your own company with the same permissions. You can then change it."
        footer={
          <>
            <Button variant="outline" disabled={busy} onClick={onClose}>
              Cancel
            </Button>
            <Button disabled={busy} onClick={() => void copy()}>
              {busy ? "Copying…" : "Make a copy"}
            </Button>
          </>
        }
      >
        <Field
          label="Role name"
          htmlFor="copy-label"
          error={tried ? error : null}
        >
          <Input
            id="copy-label"
            value={label}
            maxLength={120}
            disabled={busy}
            onChange={(e) => setLabel(e.target.value)}
          />
        </Field>
      </DialogContent>
    </Dialog>
  );
}
