"use client";

import * as React from "react";
import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { cn } from "@/lib/utils";

function initialsOf(name: string) {
  return (
    name
      .replace(/^Dr\.?\s+/i, "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}

/**
 * shadcn Avatar on Radix. The app stores no photos, so it shows the person's initials;
 * pass `src` to show an image, with the initials while it loads or if it fails.
 */
export function Avatar({
  name,
  src,
  className,
  fallbackClassName,
  ...props
}: React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root> & {
  name: string;
  src?: string;
  fallbackClassName?: string;
}) {
  return (
    <AvatarPrimitive.Root
      aria-hidden
      className={cn(
        "relative flex size-9 shrink-0 overflow-hidden rounded-full bg-primary-soft text-[12.5px] font-semibold text-primary-text",
        className,
      )}
      {...props}
    >
      {src && (
        <AvatarPrimitive.Image
          src={src}
          alt=""
          className="aspect-square size-full object-cover"
        />
      )}
      <AvatarPrimitive.Fallback
        className={cn(
          "flex size-full items-center justify-center rounded-full",
          fallbackClassName,
        )}
      >
        {initialsOf(name)}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
