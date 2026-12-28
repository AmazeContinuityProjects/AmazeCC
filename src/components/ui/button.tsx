"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";
import { useDesignSystemId } from "@/lib/designSystem/useDesignSystem";
import { resolveVariant } from "@/lib/designSystem/registry";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "icon";
  asChild?: boolean;
}

const BUTTON_SIZES = {
  default: "h-10 px-4 py-2",
  sm: "h-9 px-3",
  lg: "h-11 px-8",
  icon: "h-10 w-10",
} as const;

const BUTTON_BASE =
  "inline-flex items-center justify-center text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";

const buttonVariants = (
  ds: ReturnType<typeof useDesignSystemId>,
  variant?: ButtonProps["variant"],
  size?: ButtonProps["size"],
) => {
  const v = variant || "default";
  const resolved =
    resolveVariant(ds, "button", v) || "bg-primary text-primary-foreground hover:bg-primary/90 rounded-md";
  return cn(BUTTON_BASE, resolved, BUTTON_SIZES[size || "default"]);
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const ds = useDesignSystemId();
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants(ds, variant, size), className)} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";
