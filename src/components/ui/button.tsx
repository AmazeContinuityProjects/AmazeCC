"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";
import { useResolvedComponentVariant } from "@/lib/designSystem/useResolvedComponent";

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

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, uiSlot, ...props }, ref) => {
    const resolved = useResolvedComponentVariant("button", variant || "default", uiSlot);
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(BUTTON_BASE, resolved, BUTTON_SIZES[size || "default"], className)} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";
