"use client";

import * as React from "react";
import {
  CalendarCheck,
  ClipboardList,
  FileText,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { Wordmark as Logo } from "@/components/layout/Logo";
import { cn } from "@/lib/utils";

/** The four flows the product runs, shown beside the form. */
const FLOW = [
  {
    icon: ClipboardList,
    title: "Order",
    body: "Clinics request vestibular tests in minutes.",
  },
  {
    icon: CalendarCheck,
    title: "Confirm and assign",
    body: "Operators verify cover and book a technician.",
  },
  {
    icon: Stethoscope,
    title: "Test",
    body: "Results and signatures captured at the visit.",
  },
  {
    icon: FileText,
    title: "Report",
    body: "The doctor signs; the PDF is ready to share.",
  },
];

function Wordmark({ light }: { light?: boolean }) {
  return (
    <Logo className={cn("h-9", light ? "text-white" : "text-[#082636]")} />
  );
}

function Ecg({
  className,
  stroke = "#7dd3fc",
}: {
  className?: string;
  stroke?: string;
}) {
  return (
    <svg
      viewBox="0 0 600 120"
      preserveAspectRatio="none"
      className={className}
      aria-hidden
    >
      <path
        className="ecg-line"
        pathLength={1}
        d="M0 70h140l24-46 36 92 30-70 22 24h348"
        fill="none"
        stroke={stroke}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FlowList({ tone }: { tone: "dark" | "light" }) {
  return (
    <ol className="space-y-3">
      {FLOW.map(({ icon: Icon, title, body }, i) => (
        <li
          key={title}
          className="flex items-start gap-3 animate-rise-in"
          style={{ animationDelay: `${150 + i * 70}ms` }}
        >
          <span
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-lg ring-1",
              tone === "dark"
                ? "bg-white/10 text-sky-200 ring-white/15"
                : "bg-primary-soft text-primary ring-primary-ring/50",
            )}
          >
            <Icon className="size-4" aria-hidden />
          </span>
          <div>
            <p
              className={cn(
                "text-sm font-semibold",
                tone === "dark" ? "text-white" : "text-ink",
              )}
            >
              {title}
            </p>
            <p
              className={cn(
                "text-[13px] leading-5",
                tone === "dark" ? "text-white/65" : "text-muted",
              )}
            >
              {body}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const FOOTNOTE =
  "Secure session. You are signed out after 15 minutes without activity.";

/** The frame around every auth screen (sign in, forgot password, set password): dark and immersive, with a white form card. */
export function AuthShell({ children }: { children: React.ReactNode }) {
  // Back to the original 16 px text base while this screen is open (see .auth-screen in globals.css).
  React.useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add("auth-screen");
    return () => root.classList.remove("auth-screen");
  }, []);
  return (
    // .auth-classic keeps the screen's own light colours in both themes (globals.css).
    <div className="auth-classic fixed inset-0 z-[70] overflow-y-auto bg-[#061722] text-white">
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden
      >
        <div className="auth-blob absolute -left-32 top-10 size-[520px] rounded-full bg-sky-500/25 blur-3xl" />
        <div className="auth-blob absolute -bottom-40 right-0 size-[560px] rounded-full bg-teal-400/20 blur-3xl [animation-delay:-7s]" />
        <div className="auth-grid absolute inset-0" />
        <Ecg className="absolute inset-x-0 bottom-6 h-24 w-full opacity-40" />
      </div>
      <div className="relative mx-auto grid min-h-full max-w-6xl items-center gap-12 px-6 py-10 lg:grid-cols-[1.1fr_minmax(0,440px)] lg:gap-20">
        <div className="hidden lg:block">
          <Wordmark light />
          <h2 className="mt-10 max-w-md text-4xl font-semibold leading-tight tracking-tight text-white">
            Balance and hearing diagnostics,{" "}
            <span className="bg-gradient-to-r from-sky-300 to-teal-300 bg-clip-text text-transparent">
              from referral to report.
            </span>
          </h2>
          <p className="mt-4 max-w-md text-[15px] leading-6 text-white/65">
            Orders, scheduling, testing and diagnosis in one secure workspace.
          </p>
          <div className="mt-10 max-w-md">
            <FlowList tone="dark" />
          </div>
        </div>
        <div className="w-full">
          <div className="mb-6 flex justify-center lg:hidden">
            <Wordmark light />
          </div>
          <div className="auth-card animate-rise-in rounded-2xl bg-white p-7 text-ink shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_30px_80px_-20px_rgba(14,165,233,0.35)] sm:p-9">
            {children}
          </div>
          <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-white/55">
            <ShieldCheck className="size-3.5" aria-hidden /> {FOOTNOTE}
          </p>
        </div>
      </div>
    </div>
  );
}

/** The icon badge, title and line of text at the top of an auth form. */
export function AuthHeading({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary ring-8 ring-primary-soft/50">
        <Icon className="size-5" />
      </span>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-ink">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-1.5 text-sm leading-6 text-muted">{subtitle}</p>
      )}
    </div>
  );
}
