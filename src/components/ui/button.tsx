"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";
import { useResolvedComponentVariant, useResolvedComponentMeta } from "@/lib/designSystem/useResolvedComponent";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "icon";
  asChild?: boolean;
  uiSlot?: string;
}

const BUTTON_SIZES = {
  default: "h-10 px-4 py-2",
  sm: "h-9 px-3",
  lg: "h-11 px-8",
  icon: "h-10 w-10",
} as const;

const BUTTON_BASE =
  "inline-flex items-center justify-center text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";

const PLAIN_BUTTON_BASE =
  "inline-flex items-center justify-center rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm font-medium text-neutral-900 shadow-sm transition-colors hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:pointer-events-none disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800";

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, uiSlot, ...props }, ref) => {
    const resolved = useResolvedComponentVariant("button", variant || "default", uiSlot);
    const meta = useResolvedComponentMeta("button", uiSlot);
    const Comp = asChild ? Slot : "button";
    const usePlain = meta.implementation.value === "plain.button" || meta.provider.value === "plain";
    if (usePlain) {
      return (
        <Comp
          data-ui-provider={meta.provider.value}
          data-ui-implementation={meta.implementation.value}
          className={cn(PLAIN_BUTTON_BASE, BUTTON_SIZES[size || "default"], className)}
          ref={ref}
          {...props}
        />
      );
    }
    return (
      <Comp
        data-ui-provider={meta.provider.value}
        data-ui-implementation={meta.implementation.value}
        className={cn(BUTTON_BASE, resolved, BUTTON_SIZES[size || "default"], className)}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
