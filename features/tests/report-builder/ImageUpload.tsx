"use client";

import * as React from "react";
import { ImageUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/shared/Form";
import { testBuilderApi } from "@/lib/test-builder-api";

const MAX_BYTES = 1024 * 1024;

/** Uploads an image for the report and gives back its id. */
export function ImageUpload({
  label,
  onUploaded,
}: {
  label: string;
  onUploaded: (id: string) => void;
}) {
  const input = React.useRef<HTMLInputElement>(null);
  // What was typed while the file was on its way must not be lost.
  const done = React.useRef(onUploaded);
  React.useEffect(() => {
    done.current = onUploaded;
  });
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const upload = async (file: File) => {
    if (file.size > MAX_BYTES)
      return setError("This image is larger than 1 MB. Choose a smaller one.");
    setError(null);
    setBusy(true);
    try {
      done.current((await testBuilderApi.addReportImage(file)).id);
    } catch {
      // The API client has already toasted the failure.
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-1.5">
      <input
        ref={input}
        type="file"
        className="hidden"
        aria-label={label}
        accept="image/png,image/jpeg"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void upload(file);
        }}
      />
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        <ImageUp /> {busy ? "Uploading…" : label}
      </Button>
      <p className="text-[11px] text-subtle">
        PNG or JPEG, up to 1 MB. No patient data: it is in every report.
      </p>
      <FieldError>{error}</FieldError>
    </div>
  );
}
