"use client";

import * as React from "react";
import { ShieldCheck } from "lucide-react";
import { Wordmark } from "@/components/layout/Logo";

const FOOTNOTE =
  "Secure session. You are signed out after 15 minutes without activity.";

/**
 * The frame around every auth screen (sign in, forgot password, set password), in the Clinova style:
 * one white card centred on the canvas, which has a soft teal glow top left and a mint glow bottom right.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-canvas bg-[radial-gradient(60%_50%_at_0%_0%,color-mix(in_srgb,var(--color-brand)_10%,transparent),transparent_70%),radial-gradient(50%_40%_at_100%_100%,color-mix(in_srgb,var(--color-brand-2)_14%,transparent),transparent_70%)]">
      <div className="flex min-h-full flex-col items-center justify-center gap-6 px-4 pb-6 pt-16">
        <div className="w-full max-w-[440px] animate-rise-in rounded-3xl border border-line-soft bg-surface px-6 pb-7 pt-8 text-muted shadow-pop sm:px-9 sm:pt-9">
          <Wordmark className="mb-[1.6rem] h-8 text-ink" />
          {children}
        </div>
        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-subtle">
          <ShieldCheck className="size-3.5 shrink-0" aria-hidden /> {FOOTNOTE}
        </p>
      </div>
    </div>
  );
}

/** The title and line of text at the top of an auth form. */
export function AuthHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-6">
      <h1 className="m-0 text-[1.6rem] font-bold leading-tight text-ink">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-[0.35rem] text-sm leading-6 text-subtle">{subtitle}</p>
      )}
    </div>
  );
}
