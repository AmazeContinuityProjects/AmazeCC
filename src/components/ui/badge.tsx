"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useDesignSystemId } from "@/lib/designSystem/useDesignSystem";
import { resolveVariant } from "@/lib/designSystem/registry";

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "secondary" | "destructive" | "outline";
  className?: string;
}

const BADGE_BASE =
  "inline-flex items-center border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2";

export function Badge({ className, variant, ...props }: BadgeProps) {
  const ds = useDesignSystemId();
  const v = variant || "default";
  const resolved = resolveVariant(ds, "badge", v) || "bg-primary text-primary-foreground rounded-md";
  return <div className={cn(BADGE_BASE, resolved, className)} {...props} />;
}
