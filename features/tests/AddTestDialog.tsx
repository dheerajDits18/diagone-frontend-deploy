"use client";

import * as React from "react";
import { navigateTo } from "@/context/Router";
import { Field, FieldError } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ApiError, describeApiError } from "@/lib/api";
import { testBuilderApi } from "@/lib/test-builder-api";

/** The same rule as the API's. */
const CODE_RULE = /^[\w-]+( [\w-]+)*$/;

/** Adds the company's own test as a draft and opens it. */
export function AddTestDialog({ onClose }: { onClose: () => void }) {
  const [name, setName] = React.useState("");
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<{
    name?: string;
    code?: string;
    form?: string;
  }>({});

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = {
      name: name.trim() ? undefined : "Enter the name of the test.",
      code: !code.trim()
        ? "Enter a short code."
        : CODE_RULE.test(code.trim())
          ? undefined
          : 'Use letters, digits, spaces, "-" and "_".',
    };
    setErrors(found);
    if (found.name || found.code || busy) return;
    setBusy(true);
    try {
      const test = await testBuilderApi.addTest({
        name: name.trim(),
        code: code.trim(),
      });
      navigateTo(`tests-${test.id}`);
    } catch (reason) {
      setErrors(
        reason instanceof ApiError && reason.code === "CONFLICT_UNIQUE"
          ? { code: reason.message }
          : { form: describeApiError(reason) },
      );
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent
        title="Add a test"
        description="It starts as a draft. Nobody can order it until you publish it and choose its clinics."
        footer={
          <>
            <Button variant="outline" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" form="add-test" disabled={busy}>
              {busy ? "Adding…" : "Add test"}
            </Button>
          </>
        }
      >
        <form id="add-test" onSubmit={submit} className="space-y-3" noValidate>
          <Field label="Name" htmlFor="new-test-name" error={errors.name}>
            <Input
              id="new-test-name"
              autoFocus
              maxLength={160}
              value={name}
              invalid={!!errors.name}
              placeholder="Video Head Impulse Test"
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field
            label="Code"
            htmlFor="new-test-code"
            error={errors.code}
            hint="A short name for lists. It can't be changed later."
          >
            <Input
              id="new-test-code"
              maxLength={20}
              value={code}
              invalid={!!errors.code}
              placeholder="VHIT"
              onChange={(e) => setCode(e.target.value)}
            />
          </Field>
          <FieldError>{errors.form}</FieldError>
        </form>
      </DialogContent>
    </Dialog>
  );
}
