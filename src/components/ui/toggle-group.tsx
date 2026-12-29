"use client";

import * as React from "react";
import * as ToggleGroupPrimitive from "@radix-ui/react-toggle-group";
import { cn } from "@/lib/utils";
import { useResolvedComponentVariant, useResolvedComponentMeta } from "@/lib/designSystem/useResolvedComponent";

type ToggleGroupProps = React.ComponentProps<typeof ToggleGroupPrimitive.Root> & { uiSlot?: string };

const ToggleGroup = React.forwardRef<React.ElementRef<typeof ToggleGroupPrimitive.Root>, ToggleGroupProps>(
  ({ className, uiSlot, ...props }, ref) => {
    const resolved = useResolvedComponentVariant("toggle-group", undefined, uiSlot);
    const meta = useResolvedComponentMeta("toggle-group", uiSlot);
    return (
      <ToggleGroupPrimitive.Root
        ref={ref}
        data-ui-provider={meta.provider.value}
        data-ui-implementation={meta.implementation.value}
        className={cn(
          "inline-flex items-center rounded-md border border-input bg-background p-1 text-sm",
          resolved,
          className,
        )}
        {...props}
      />
    );
  },
);
ToggleGroup.displayName = ToggleGroupPrimitive.Root.displayName;

type ToggleGroupItemProps = React.ComponentProps<typeof ToggleGroupPrimitive.Item> & { uiSlot?: string };

const ToggleGroupItem = React.forwardRef<React.ElementRef<typeof ToggleGroupPrimitive.Item>, ToggleGroupItemProps>(
  ({ className, uiSlot, ...props }, ref) => {
    const resolved = useResolvedComponentVariant("toggle-group", undefined, uiSlot);
    const meta = useResolvedComponentMeta("toggle-group", uiSlot);
    return (
      <ToggleGroupPrimitive.Item
        ref={ref}
        data-ui-provider={meta.provider.value}
        data-ui-implementation={meta.implementation.value}
        className={cn(
          "rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground",
          resolved,
          className,
        )}
        {...props}
      />
    );
  },
);
ToggleGroupItem.displayName = ToggleGroupPrimitive.Item.displayName;

export { ToggleGroup, ToggleGroupItem };
