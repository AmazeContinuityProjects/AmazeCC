"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useResolvedComponentVariant, useResolvedComponentMeta } from "@/lib/designSystem/useResolvedComponent";

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  uiSlot?: string;
}

export function Skeleton({ className, uiSlot, ...props }: SkeletonProps) {
  const resolved = useResolvedComponentVariant("skeleton", undefined, uiSlot);
  const meta = useResolvedComponentMeta("skeleton", uiSlot);
  return (
    <div
      data-ui-provider={meta.provider.value}
      data-ui-implementation={meta.implementation.value}
      className={cn("animate-pulse rounded-md bg-surface-secondary", resolved, className)}
      {...props}
    />
  );
}
