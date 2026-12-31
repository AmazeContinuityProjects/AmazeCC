"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useResolvedComponentVariant, useResolvedComponentMeta } from "@/lib/designSystem/useResolvedComponent";

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "secondary" | "destructive" | "outline";
  className?: string;
  uiSlot?: string;
}

const BADGE_BASE =
  "inline-flex items-center border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2";

const PLAIN_BADGE_BASE =
  "inline-flex items-center rounded-full border border-neutral-300 bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-800 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100";

export function Badge({ className, variant, uiSlot, ...props }: BadgeProps) {
  const resolved = useResolvedComponentVariant("badge", variant || "default", uiSlot);
  const meta = useResolvedComponentMeta("badge", uiSlot);
  const usePlain = meta.implementation.value === "plain.badge" || meta.provider.value === "plain";
  if (usePlain) {
    return (
      <div
        data-ui-provider={meta.provider.value}
        data-ui-implementation={meta.implementation.value}
        className={cn(PLAIN_BADGE_BASE, className)}
        {...props}
      />
    );
  }
  return (
    <div
      data-ui-provider={meta.provider.value}
      data-ui-implementation={meta.implementation.value}
      className={cn(BADGE_BASE, resolved, className)}
      {...props}
    />
  );
}
