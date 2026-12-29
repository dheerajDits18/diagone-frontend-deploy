import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A card on the company profile: an icon tile, title and line of help in the header, the body, and an
 * optional footer bar for the card's actions.
 */
export function ProfileCard({
  icon,
  title,
  description,
  action,
  footer,
  className,
  bodyClassName,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  const titleId = React.useId();
  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "flex flex-col rounded-card border border-line-soft bg-surface shadow-card",
        className,
      )}
    >
      <header className="flex items-start gap-3 border-b border-line-soft px-5 py-4">
        <span
          className="grid size-10 shrink-0 place-items-center rounded-ctl bg-primary-soft text-primary-text [&_svg]:size-[18px]"
          aria-hidden
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={titleId} className="text-[15px] font-semibold text-ink">
            {title}
          </h3>
          {description && (
            <p className="mt-0.5 text-[13px] leading-5 text-subtle">
              {description}
            </p>
          )}
        </div>
        {action}
      </header>
      <div className={cn("flex-1 p-5", bodyClassName)}>{children}</div>
      {footer && (
        <footer className="flex flex-wrap items-center justify-between gap-3 rounded-b-card border-t border-line-soft bg-surface-2 px-5 py-3">
          {footer}
        </footer>
      )}
    </section>
  );
}
