"use client";

import * as React from "react";
import { ExternalLink, Paperclip, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Dashed upload target from the design files. `onFile` gets the name, size and the real File.
 * The "Use sample file" link shows only when a `sampleName` is given (screens that still use sample data).
 * `maxMb` is the size limit, 25 MB unless the caller sets a lower one.
 */
export function FileDrop({
  onFile,
  sampleName,
  maxMb = 25,
  accept = "application/pdf",
  disabled,
  invalid,
  compact,
  formats = "PDF",
}: {
  onFile: (file: { name: string; sizeKb: number }, raw?: File) => void;
  sampleName?: string;
  maxMb?: number;
  accept?: string;
  disabled?: boolean;
  invalid?: boolean;
  compact?: boolean;
  formats?: string;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [over, setOver] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const take = (f: File) => {
    if (accept === "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) return setError("Only PDF files are supported for now.");
    if (f.size > maxMb * 1024 * 1024) return setError(`Files must be ${maxMb} MB or smaller.`);
    setError(null);
    onFile({ name: f.name, sizeKb: Math.max(1, Math.round(f.size / 1024)) }, f);
  };

  return (
    <div>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !disabled) inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f && !disabled) take(f);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed text-center transition",
          compact ? "py-3" : "py-5",
          over ? "border-primary bg-primary-soft" : invalid ? "border-danger bg-danger-soft" : "border-primary/60 bg-surface hover:bg-primary-soft/50",
          disabled && "cursor-not-allowed opacity-50",
        )}
      >
        <Upload className="size-4 text-primary" aria-hidden />
        <p className="mt-1 text-[12px] font-semibold text-primary">Click to upload</p>
        <p className="text-[11px] text-subtle">or drag and drop a {formats} file</p>
        {sampleName && (
          <button
            type="button"
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              onFile({ name: sampleName, sizeKb: 180 + Math.round(Math.random() * 400) });
            }}
            className="mt-1.5 text-[11px] text-subtle underline-offset-2 hover:text-primary hover:underline"
          >
            Use sample file
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) take(f);
            e.target.value = "";
          }}
        />
      </div>
      {error && <p className="mt-1 text-xs text-danger-text">{error}</p>}
    </div>
  );
}

/** Attached file rows: paperclip, blue name, remove or open. */
export function FileList({
  files,
  onRemove,
  onOpen,
  className,
}: {
  files: { id: string; name: string }[];
  onRemove?: (id: string) => void;
  onOpen?: (id: string) => void;
  className?: string;
}) {
  if (!files.length) return null;
  return (
    <ul className={cn("mt-2 space-y-1.5", className)}>
      {files.map((f) => (
        <li key={f.id} className="flex items-center gap-2 text-[12.5px]">
          <Paperclip className="size-3.5 shrink-0 text-primary" aria-hidden />
          <button type="button" onClick={() => onOpen?.(f.id)} className="min-w-0 flex-1 truncate text-left text-primary hover:underline">
            {f.name}
          </button>
          {onOpen && (
            <button type="button" onClick={() => onOpen(f.id)} className="text-subtle hover:text-primary" aria-label={`Open ${f.name}`}>
              <ExternalLink className="size-3.5" />
            </button>
          )}
          {onRemove && (
            <button type="button" onClick={() => onRemove(f.id)} className="text-ink hover:text-danger-text" aria-label={`Remove ${f.name}`}>
              <X className="size-3.5" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
