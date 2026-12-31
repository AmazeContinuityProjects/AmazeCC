"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useResolvedComponentVariant, useResolvedComponentMeta } from "@/lib/designSystem/useResolvedComponent";

interface SeparatorProps extends React.HTMLAttributes<HTMLHRElement> {
  className?: string;
  orientation?: "horizontal" | "vertical";
  decorative?: boolean;
  uiSlot?: string;
}

export function Separator({
  className,
  orientation = "horizontal",
  decorative = true,
  uiSlot,
  ...props
}: SeparatorProps) {
  const resolved = useResolvedComponentVariant("separator", undefined, uiSlot);
  const meta = useResolvedComponentMeta("separator", uiSlot);
  return (
    <hr
      data-ui-provider={meta.provider.value}
      data-ui-implementation={meta.implementation.value}
      className={cn(
        "relative w-full bg-border",
        orientation === "horizontal" ? "h-[1px] w-full" : "h-full w-[1px]",
        resolved,
        className,
      )}
      aria-orientation={orientation}
      aria-hidden={decorative}
      {...props}
    />
  );
}
