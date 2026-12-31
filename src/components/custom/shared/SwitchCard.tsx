"use client";

import type { LucideIcon } from "lucide-react";
import { SwitchTrack } from "./primitives/Switch";
import { FOCUS_RING } from "@/lib/uiTokens";

/** One on/off choice with an icon and a line of explanation. The whole card is the switch. */
export default function SwitchCard({
  icon: Icon,
  title,
  description,
  checked,
  onChange,
  disabled = false,
  className = "",
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={onChange}
      className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[10px] border-2 border-border-ink bg-surface px-3 py-2.5 text-left disabled:cursor-not-allowed ${FOCUS_RING} ${className}`.trim()}
    >
      <span
        aria-hidden
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border-2 border-border-ink bg-secondary text-secondary-foreground"
      >
        <Icon size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-text-heading">{title}</span>
        <span className="block text-xs leading-relaxed text-text-muted">{description}</span>
      </span>
      <SwitchTrack checked={checked} size="md" disabled={disabled} />
    </button>
  );
}
