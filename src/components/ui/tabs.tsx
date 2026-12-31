"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";
import { useResolvedComponentVariant, useResolvedComponentMeta } from "@/lib/designSystem/useResolvedComponent";

const Tabs = TabsPrimitive.Root;

type TabsListProps = React.ComponentProps<typeof TabsPrimitive.List> & { uiSlot?: string };

const TabsList = React.forwardRef<React.ElementRef<typeof TabsPrimitive.List>, TabsListProps>(
  ({ className, uiSlot, ...props }, ref) => {
    const resolved = useResolvedComponentVariant("tabs", undefined, uiSlot);
    const meta = useResolvedComponentMeta("tabs", uiSlot);
    return (
      <TabsPrimitive.List
        ref={ref}
        data-ui-provider={meta.provider.value}
        data-ui-implementation={meta.implementation.value}
        className={cn(
          "inline-flex h-10 items-center justify-center rounded-md bg-surface-secondary p-1 text-text-muted",
          resolved,
          className,
        )}
        {...props}
      />
    );
  },
);
TabsList.displayName = TabsPrimitive.List.displayName;

type TabsTriggerProps = React.ComponentProps<typeof TabsPrimitive.Trigger> & { uiSlot?: string };

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  TabsTriggerProps & { value: string }
>(({ className, value, uiSlot, ...props }, ref) => {
  const resolved = useResolvedComponentVariant("tabs", undefined, uiSlot);
  const meta = useResolvedComponentMeta("tabs", uiSlot);
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      value={value}
      data-ui-provider={meta.provider.value}
      data-ui-implementation={meta.implementation.value}
      className={cn(
        "rounded-md px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-[state=active]:bg-background data-[state=active]:text-text-heading data-[state=active]:shadow-sm",
        resolved,
        className,
      )}
      {...props}
    />
  );
});
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

type TabsContentProps = React.ComponentProps<typeof TabsPrimitive.Content> & { uiSlot?: string };

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  TabsContentProps & { value: string }
>(({ className, value, uiSlot, ...props }, ref) => {
  const resolved = useResolvedComponentVariant("tabs", undefined, uiSlot);
  const meta = useResolvedComponentMeta("tabs", uiSlot);
  return (
    <TabsPrimitive.Content
      ref={ref}
      value={value}
      data-ui-provider={meta.provider.value}
      data-ui-implementation={meta.implementation.value}
      className={cn(
        "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        resolved,
        className,
      )}
      {...props}
    />
  );
});
TabsContent.displayName = TabsPrimitive.Content.displayName;

export { Tabs, TabsList, TabsTrigger, TabsContent };
