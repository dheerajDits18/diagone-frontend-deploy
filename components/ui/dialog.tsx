"use client";
import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

/**
 * Modal in the design-file style: titled header with a boxed close button,
 * scrollable body and a footer bar for actions.
 */
export function DialogContent({
  className,
  children,
  title,
  description,
  footer,
  size = "default",
  ...props
}: Omit<
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>,
  "title"
> & {
  title: React.ReactNode;
  description?: React.ReactNode;
  footer?: React.ReactNode;
  /** One width for every form and confirmation; "wide" only for document and report previews. */
  size?: "default" | "wide";
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#05121a]/55 data-[state=open]:animate-overlay-in data-[state=closed]:animate-overlay-out" />
      <DialogPrimitive.Content
        className={cn(
          "fixed left-1/2 top-1/2 z-50 flex max-h-[92vh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-[20px] border border-hairline bg-surface shadow-pop outline-none data-[state=open]:animate-dialog-in data-[state=closed]:animate-dialog-out",
          size === "wide" ? "max-w-4xl" : "max-w-2xl",
          className,
        )}
        {...props}
      >
        <div className="flex items-center justify-between gap-4 border-b border-line-soft px-6 py-4">
          <div className="min-w-0">
            <DialogPrimitive.Title className="font-sans text-[1.05rem] font-semibold text-ink">
              {title}
            </DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description className="mt-0.5 text-[13px] text-subtle">
                {description}
              </DialogPrimitive.Description>
            ) : (
              <DialogPrimitive.Description className="sr-only">
                {typeof title === "string" ? title : "Dialog"}
              </DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close
            className="grid size-8 shrink-0 place-items-center rounded-[9px] border border-hairline text-subtle hover:bg-surface-2 hover:text-ink"
            aria-label="Close"
          >
            <X className="size-4" />
          </DialogPrimitive.Close>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {children}
        </div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-line-soft px-6 py-4">
            {footer}
          </div>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
