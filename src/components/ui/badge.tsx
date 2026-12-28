"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useResolvedComponentVariant } from "@/lib/designSystem/useResolvedComponent";

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "secondary" | "destructive" | "outline";
  className?: string;
  uiSlot?: string;
}

const BADGE_BASE =
  "inline-flex items-center border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2";

export function Badge({ className, variant, uiSlot, ...props }: BadgeProps) {
  const resolved = useResolvedComponentVariant("badge", variant || "default", uiSlot);
  return <div className={cn(BADGE_BASE, resolved, className)} {...props} />;
}
