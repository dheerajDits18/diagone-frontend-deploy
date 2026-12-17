import { cn } from "@/lib/utils";

/** Diagone emblem: a ring with a balance line through it. */
export function LogoMark({ className, tone = "light" }: { className?: string; tone?: "light" | "brand" }) {
  const ring = tone === "light" ? "#ffffff" : "#0b6a9a";
  const accent = tone === "light" ? "#7dd3fc" : "#d92d20";
  return (
    <svg viewBox="0 0 32 32" className={cn("size-7", className)} aria-hidden>
      <circle cx="16" cy="16" r="13" fill="none" stroke={ring} strokeWidth="2.4" />
      <path d="M6 17h5l2.5-6 4 11 2.5-5H26" fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ collapsed, tone = "light" }: { collapsed?: boolean; tone?: "light" | "brand" }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <LogoMark tone={tone} />
      <span className={cn("text-[9px] font-bold tracking-[0.18em]", tone === "light" ? "text-white" : "text-primary", collapsed && "sr-only")}>DIAGONE</span>
    </div>
  );
}

/** Letterhead block used on generated documents (testing information, superbill, reports). */
export function Letterhead({ title }: { title: string }) {
  return (
    <div className="flex items-start justify-between gap-6 rounded-md border border-hairline bg-surface px-6 py-5">
      <div>
        <h2 className="text-2xl font-light text-accent">{title}</h2>
        <div className="mt-3 text-[12px] leading-5 text-ink">
          <p className="font-semibold">Diagone</p>
          <p>Main phone: (512) 555-0140</p>
          <p>Fax: (512) 555-0141</p>
          <p className="text-accent">Support email: support@diagone.example</p>
          <p className="text-primary underline">www.diagone.example</p>
        </div>
      </div>
      <div className="flex flex-col items-center">
        <LogoMark tone="brand" className="size-12" />
        <span className="mt-1 text-lg font-bold tracking-wide text-accent">DIAGONE</span>
      </div>
    </div>
  );
}
