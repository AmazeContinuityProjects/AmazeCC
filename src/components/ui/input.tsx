"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useResolvedComponentVariant, useResolvedComponentMeta } from "@/lib/designSystem/useResolvedComponent";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  className?: string;
  uiSlot?: string;
}

export function Input({ className, type, uiSlot, ...props }: InputProps) {
  const resolved = useResolvedComponentVariant("input", undefined, uiSlot);
  const meta = useResolvedComponentMeta("input", uiSlot);
  return (
    <input
      type={type}
      data-ui-provider={meta.provider.value}
      data-ui-implementation={meta.implementation.value}
      className={cn(
        "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        resolved,
        className,
      )}
      {...props}
    />
  );
}
