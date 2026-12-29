"use client";

import * as React from "react";
import { toast } from "sonner";
import type { ApiOrder } from "@/lib/api-types";
import type { ClinicianDiagnosis, SignerCheck } from "@/types/domain";
import { useAuth } from "@/context/AuthContext";
import { Banner, Section } from "@/components/shared/Section";
import { Field } from "@/components/shared/Form";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { fmtStamp } from "@/lib/dates";
import { orderApi } from "@/lib/orders-api";
import { licenceLine } from "@/lib/report";
import { currentCheck, licenceStopsSubmit } from "@/lib/signer";

/**
 * L1 to L6: who writes this order's report. The location decides: the referring doctor (as before) or
 * the lab's own specialist, who signs with their licence. The referring doctor then reads the signed
 * report and adds their own diagnosis beside it. The API decides; these flags only shape the screen.
 * `refused` is a refusal the API gave while the page was open.
 */
export function useLabSigner(order: ApiOrder, refused: SignerCheck | null) {
  const { can } = useAuth();
  const labSigns = order.reportSigner === "lab_specialist";
  const specialist = labSigns && can("report:sign_lab");
  const finalized = !!order.report?.finalizedAt;
  // The API says up front when this specialist may not write (ran the test) or sign (licence).
  const check =
    specialist && !finalized
      ? currentCheck(order.signerCheck, refused)
      : undefined;
  // Someone who signs only for the lab, on a report the referring doctor signs.
  const specialistBeside = !labSigns && !can("report:diagnose");
  return {
    labSigns,
    specialist,
    /** The referring doctor at a location where the lab signs: reads, then adds a diagnosis. */
    doctorBeside: labSigns && !specialist,
    check,
    specialistBeside,
    mayNotWrite: specialistBeside || check?.code === "SIGNER_NOT_ALLOWED",
    licenceBad: licenceStopsSubmit(check),
    /** Any other refusal, kept on screen. The licence one is in `check`. */
    blocked:
      refused && refused.code !== "LICENCE_INVALID" ? refused.message : null,
    canAddDiagnosis: labSigns && !specialist && can("report:diagnose"),
  };
}
export type LabSigner = ReturnType<typeof useLabSigner>;

/** Set when the API refused this signer (wrong signer, licence, ran the test). */
export function signerRefusal(e: unknown): SignerCheck | null {
  return e instanceof ApiError &&
    (e.code === "SIGNER_NOT_ALLOWED" || e.code === "LICENCE_INVALID")
    ? { code: e.code, message: e.message }
    : null;
}

/** What the signer sees before the report is signed: who signs here, and why they can't. */
export function SignerBanners({ lab }: { lab: LabSigner }) {
  const { blocked } = lab;
  return (
    <>
      {lab.doctorBeside && (
        <Banner tone="info" title="The lab's specialist signs this report">
          At this location the lab&apos;s own specialist reads the results and
          signs the report. You can read it and add your own diagnosis once it
          is signed.
        </Banner>
      )}
      {lab.specialistBeside && (
        <Banner tone="info" title="The referring doctor signs this report">
          The lab&apos;s specialist can&apos;t write or sign it.
        </Banner>
      )}
      {(blocked || lab.check) && (
        <Banner
          tone={lab.licenceBad && !blocked ? "warning" : "danger"}
          title={
            lab.mayNotWrite
              ? "You can't write or sign this report"
              : lab.licenceBad
                ? "You can't sign until your licence is updated"
                : "You can't sign this report"
          }
        >
          {blocked ?? lab.check?.message}
          {lab.licenceBad && !blocked && (
            <> You can still save a draft or send results back.</>
          )}
        </Banner>
      )}
    </>
  );
}

/** The signed banner's first line for a report the lab's specialist signed (L3). */
export function SignerLicenceNote({ order }: { order: ApiOrder }) {
  const licence = order.report?.signerLicence;
  return licence ? <>Lab specialist. {licenceLine(licence)} </> : null;
}

/** Shown to the referring doctor in place of the report until the lab's specialist signs. */
export function NotSignedYet() {
  return (
    <Section title="Report">
      <p className="text-[12.5px] text-muted">
        Not signed yet. The findings appear here once the lab&apos;s specialist
        signs.
      </p>
    </Section>
  );
}

/**
 * L6: the referring doctor's own diagnoses beside the report the lab's specialist signed. Each one
 * is added, never edited, and the signed report does not change.
 */
export function ClinicianDiagnoses({
  order,
  canAdd,
  onChanged,
}: {
  order: ApiOrder;
  canAdd: boolean;
  onChanged: (order: ApiOrder) => void;
}) {
  const entries: ClinicianDiagnosis[] = order.report?.clinicianDiagnoses ?? [];
  const [text, setText] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [tried, setTried] = React.useState(false);
  const tooShort = text.trim().length < 2;
  const add = async () => {
    setTried(true);
    if (tooShort || busy) return;
    setBusy(true);
    try {
      onChanged(await orderApi.addDiagnosis(order.id, text.trim()));
      toast.success("Diagnosis added", {
        description: "Kept beside the signed report, which does not change.",
      });
      setText("");
      setTried(false);
    } catch {
      // The API client has already shown the message.
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section title="Referring doctor's diagnosis">
      <div className="space-y-4">
        <p className="text-[12.5px] text-muted">
          The lab&apos;s specialist signed this report. Your diagnosis is kept
          beside it; the signed report and its PDF do not change.
        </p>
        {entries.length ? (
          <ul className="space-y-3">
            {entries.map((d) => (
              <li
                key={d.id}
                className="rounded-md border border-hairline px-4 py-3 text-[12.5px]"
              >
                <p className="whitespace-pre-wrap">{d.text}</p>
                <p className="mt-1.5 text-[11.5px] text-subtle">
                  {d.authorName} · {fmtStamp(d.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12.5px] text-subtle">No diagnosis added yet.</p>
        )}
        {canAdd && (
          <>
            <Field
              label="Add your diagnosis"
              error={tried && tooShort ? "Write your diagnosis" : undefined}
            >
              <Textarea
                rows={4}
                disabled={busy}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Your diagnosis and next steps"
              />
            </Field>
            <div className="flex justify-end">
              <Button disabled={busy} onClick={() => void add()}>
                {busy ? "Adding…" : "Add diagnosis"}
              </Button>
            </div>
          </>
        )}
      </div>
    </Section>
  );
}
