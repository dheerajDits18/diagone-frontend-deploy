import { Field } from "@/components/shared/Form";
import { Section } from "@/components/shared/Section";
import { Textarea } from "@/components/ui/textarea";
import {
  lineLength,
  OPENING_LINE_MAX,
  OPENING_LINES,
  type OpeningLineKey,
  type OpeningLinesValue,
} from "@/lib/opening-lines";
import { cn } from "@/lib/utils";

/** The lines as the report prints them: in the sign dialog, and at the top of a signed report. */
export function OpeningLinesText({ value }: { value: OpeningLinesValue }) {
  return (
    <div className="space-y-2 text-[14px]">
      {OPENING_LINES.map(({ key, label }) => (
        <p key={key} className="break-words">
          <span className="font-semibold text-primary">{label}:</span>{" "}
          {value[key]}
        </p>
      ))}
    </div>
  );
}

/** P9: what the referring doctor reads first. The signer writes both; a long draft is shown whole, never cut. */
export function OpeningLines({
  value,
  onChange,
  errors,
  disabled,
  signed,
}: {
  value: OpeningLinesValue;
  onChange: (change: Partial<OpeningLinesValue>) => void;
  /** Shown once signing was tried. */
  errors: Partial<Record<OpeningLineKey, string | null>>;
  disabled: boolean;
  signed: boolean;
}) {
  if (signed)
    return (
      <section className="rounded-md border border-hairline bg-surface px-5 py-4">
        <OpeningLinesText value={value} />
      </section>
    );
  return (
    <Section title="Top of the report">
      <p className="mb-3 text-[12px] text-subtle">
        The referring doctor reads these two lines first.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {OPENING_LINES.map(({ key, label, placeholder }) => {
          const length = lineLength(value[key]);
          const isLong = length > OPENING_LINE_MAX;
          return (
            <div key={key}>
              <Field
                label={label}
                htmlFor={`report-${key}`}
                error={errors[key]}
              >
                <Textarea
                  id={`report-${key}`}
                  rows={3}
                  disabled={disabled}
                  value={value[key]}
                  invalid={!!errors[key] || isLong}
                  placeholder={placeholder}
                  onChange={(e) => onChange({ [key]: e.target.value })}
                />
              </Field>
              <p
                className={cn(
                  "mt-1 text-right text-[11px] text-subtle",
                  isLong && "font-medium text-rose-600",
                )}
              >
                {length} / {OPENING_LINE_MAX}
                {isLong && ". Shorten it before signing; a draft still saves."}
              </p>
            </div>
          );
        })}
      </div>
    </Section>
  );
}
