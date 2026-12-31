"use client";

import { BookOpen, Building2, Check, GraduationCap, User, type LucideIcon } from "lucide-react";
import { cn } from "@amazecontinuityprojects/amazeui";
import { SYNC_GROUPS } from "@/lib/sync-engine/syncItems";
import { SettingBox } from "../header/settings/SettingBox";

const ICONS: Record<string, LucideIcon> = {
  Classes: BookOpen,
  Results: GraduationCap,
  Campus: Building2,
  "About you": User,
};

/** Everything a sync can get, as tap-to-pick buttons. Each group has its own box. */
export default function SyncItemPicker({
  isOn,
  onToggle,
}: {
  isOn: (op: string) => boolean;
  onToggle: (op: string, on: boolean) => void;
}) {
  return SYNC_GROUPS.map((group) => (
    <SettingBox key={group.name} name={group.name} icon={ICONS[group.name]} tone="sky">
      <div className="flex flex-wrap gap-2 p-3.5">
        {group.items.map((item) => {
          const on = isOn(item.op);
          return (
            <button
              key={item.op}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(item.op, !on)}
              className={cn(
                "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[10px] border-2 px-3 text-sm font-bold transition-colors",
                on
                  ? "border-border-ink bg-secondary text-secondary-foreground"
                  : "border-border-muted bg-surface text-text-muted",
              )}
            >
              {on ? <Check className="h-4 w-4 shrink-0" strokeWidth={3} aria-hidden /> : null}
              {item.label}
            </button>
          );
        })}
      </div>
    </SettingBox>
  ));
}
