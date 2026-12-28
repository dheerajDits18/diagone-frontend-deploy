"use client";

import * as React from "react";
import { toast } from "sonner";
import type { ApiOrder } from "@/lib/api-types";
import type { InsuranceResult } from "@/types/domain";
import { useCatalog } from "@/context/Catalog";
import { describeApiError } from "@/lib/api";
import { orderApi } from "@/lib/orders-api";
import { INSURANCE_META } from "@/lib/order-status";
import { Field } from "@/components/shared/Form";
import { Banner, Section } from "@/components/shared/Section";
import { Pill } from "@/components/shared/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PAYERS } from "../PatientForm";

type Choice = "checking" | "verified" | "denied";

const toChoice = (r: InsuranceResult): Choice =>
  r === "covered" || r === "self_pay"
    ? "verified"
    : r === "denied"
      ? "denied"
      : "checking";

/**
 * Operations records insurance per test: checking, verified or denied. The API decides the order's status,
 * so a denied or unchecked test leaves it at "new" and only a fully verified order moves on (F1).
 */
export function InsuranceEditor({
  order,
  onChanged,
}: {
  order: ApiOrder;
  onChanged: (o: ApiOrder) => void;
}) {
  const L = useCatalog();
  const patient = L.patientOf(order);
  const total = order.tests.reduce((s, t) => s + t.insurance.amountOwed, 0);
  const [payment, setPayment] = React.useState<"insurance" | "self_pay">(
    order.insurancePaymentType,
  );
  const [provider, setProvider] = React.useState(
    order.insuranceProvider ?? patient?.insurance?.payer ?? "",
  );
  const [testCode, setTestCode] = React.useState(
    order.testCode ?? L.test(order.tests[0]?.testId ?? "")?.cpt ?? "",
  );
  const [amount, setAmount] = React.useState((total / 100).toFixed(2));
  const [choices, setChoices] = React.useState<Record<string, Choice>>(() =>
    Object.fromEntries(
      order.tests.map((t) => [t.id, toChoice(t.insurance.result)]),
    ),
  );
  const [tried, setTried] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const errors = {
    provider:
      payment === "insurance" && !provider.trim() ? "Enter the insurer." : null,
    testCode: !testCode.trim() ? "Enter the test code." : null,
    amount: !/^\d+(\.\d{1,2})?$/.test(amount)
      ? "Enter an amount, e.g. 45.00"
      : null,
  };

  const save = async () => {
    setTried(true);
    if (busy || Object.values(errors).some(Boolean)) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await orderApi.setInsurance(order.id, {
        provider: payment === "self_pay" ? "Self-pay" : provider.trim(),
        paymentType: payment,
        testCode: testCode.trim(),
        amountOwed: Math.round(parseFloat(amount) * 100),
        verifiedTestIds: order.tests
          .filter((t) => choices[t.id] === "verified")
          .map((t) => t.id),
        deniedTestIds: order.tests
          .filter((t) => choices[t.id] === "denied")
          .map((t) => t.id),
      });
      onChanged(updated);
      if (updated.status === "insurance_verified")
        toast.success("Insurance verified", {
          description: "Next: call the patient to confirm.",
        });
      else
        toast.success("Insurance saved", {
          description: "The order stays at New until every test is verified.",
        });
    } catch (reason) {
      // What was typed stays on screen.
      setError(describeApiError(reason, "Insurance could not be saved."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Insurance verification">
      {error && (
        <div className="mb-3">
          <Banner tone="danger" title="Not saved">
            {error}
          </Banner>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <Field label="Payment">
            <Select
              value={payment}
              onValueChange={(v) => setPayment(v as "insurance" | "self_pay")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="insurance">Insurance</SelectItem>
                <SelectItem value="self_pay">Self-pay</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          {payment === "insurance" && (
            <Field label="Insurer" error={tried ? errors.provider : null}>
              <Input
                list="payers"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                invalid={tried && !!errors.provider}
              />
              <datalist id="payers">
                {PAYERS.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </Field>
          )}
          <Field label="Test code" error={tried ? errors.testCode : null}>
            <Input
              value={testCode}
              onChange={(e) => setTestCode(e.target.value)}
              className="num"
              invalid={tried && !!errors.testCode}
            />
          </Field>
          <Field label="Amount owed ($)" error={tried ? errors.amount : null}>
            <Input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              className="num"
              invalid={tried && !!errors.amount}
            />
          </Field>
        </div>
        <div>
          <p className="mb-2 text-[12.5px] font-medium">Result per test</p>
          <ul className="space-y-2">
            {order.tests.map((t) => {
              const tt = L.test(t.testId);
              return (
                <li
                  key={t.id}
                  className="rounded-md border border-hairline px-3 py-2.5"
                >
                  <div className="mb-1.5 flex items-center gap-2 text-[12.5px]">
                    <span className="num text-subtle">{tt?.cpt}</span>
                    <span className="flex-1">{tt?.name ?? t.testId}</span>
                    <Pill tone={INSURANCE_META[t.insurance.result].tone}>
                      {INSURANCE_META[t.insurance.result].label}
                    </Pill>
                  </div>
                  <Select
                    value={choices[t.id]}
                    onValueChange={(v) =>
                      setChoices({ ...choices, [t.id]: v as Choice })
                    }
                  >
                    <SelectTrigger
                      aria-label={`Result for ${tt?.name ?? t.testId}`}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="checking">Checking</SelectItem>
                      <SelectItem value="verified">
                        {payment === "self_pay" ? "Self-pay agreed" : "Covered"}
                      </SelectItem>
                      <SelectItem value="denied">Denied</SelectItem>
                    </SelectContent>
                  </Select>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <Button onClick={save} disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </Button>
      </div>
    </Section>
  );
}
