"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, ExternalLink, type LucideIcon } from "lucide-react";
import { cn } from "@amazecontinuityprojects/amazeui";
import { FOCUS_RING_INSET, TONE_ICON_TILE } from "@/lib/uiTokens";
import BottomSheet from "../../shared/BottomSheet";
import CategoryBox from "../../shared/primitives/CategoryBox";
import { SwitchTrack } from "../../shared/primitives/Switch";

/** Building blocks for Settings, Profile and About: a titled colour box holding divided lines. */
export function SettingBox({
  name,
  icon,
  tone,
  note,
  children,
}: {
  name: string;
  icon: LucideIcon;
  tone: string;
  /** One sentence under the title, when the lines need it. */
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <CategoryBox name={name} icon={icon} tone={tone}>
      {note ? <p className="border-b border-border-muted px-4 py-3 text-sm text-text-muted">{note}</p> : null}
      <div className="divide-y divide-border-muted">{children}</div>
    </CategoryBox>
  );
}

const LINE = "flex w-full min-h-16 gap-3 px-4 py-3.5 text-left";
const PRESS = `cursor-pointer transition-colors hover:bg-surface-secondary ${FOCUS_RING_INSET}`;

function LineText({ title, hint, danger }: { title: ReactNode; hint?: ReactNode; danger?: boolean }) {
  return (
    <span className="block min-w-0 flex-1">
      <span
        className={cn(
          "block text-base font-bold leading-snug",
          danger ? "text-danger-foreground" : "text-text-heading",
        )}
      >
        {title}
      </span>
      {hint ? <span className="mt-0.5 block text-sm leading-snug text-text-muted">{hint}</span> : null}
    </span>
  );
}

/** A line with a control. `wide` puts the control under the text on phones. */
export function SettingLine({
  title,
  hint,
  wide = false,
  children,
}: {
  title: ReactNode;
  hint?: ReactNode;
  wide?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={cn(LINE, wide ? "flex-col sm:flex-row sm:items-center" : "items-center")}>
      <LineText title={title} hint={hint} />
      {children ? <div className={cn("min-w-0 shrink-0", wide && "w-full sm:w-72")}>{children}</div> : null}
    </div>
  );
}

/** An on/off line. The whole line is the switch. */
export function SettingSwitch({
  title,
  hint,
  checked,
  onChange,
  disabled = false,
}: {
  title: string;
  hint?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(LINE, "items-center disabled:cursor-not-allowed disabled:opacity-60", PRESS)}
    >
      <LineText title={title} hint={hint} />
      <SwitchTrack checked={checked} disabled={disabled} />
    </button>
  );
}

/** A line that opens something: a page of the app, a link, or an action. */
export function SettingLink({
  title,
  hint,
  icon: Icon,
  tone = "zinc",
  value,
  danger,
  href,
  onClick,
}: {
  title: string;
  hint?: ReactNode;
  icon?: LucideIcon;
  tone?: string;
  value?: ReactNode;
  danger?: boolean;
  href?: string;
  onClick?: () => void;
}) {
  const external = !!href && !href.startsWith("/");
  const inner = (
    <>
      {Icon ? (
        <span
          aria-hidden
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border-2 !border-border-ink ${TONE_ICON_TILE[tone]}`}
        >
          <Icon className="h-5 w-5" strokeWidth={2.2} />
        </span>
      ) : null}
      <LineText title={title} hint={hint} danger={danger} />
      {value ? (
        <span
          className={cn(
            "max-w-24 shrink-0 text-right font-mono text-xs font-semibold leading-tight text-text-primary sm:max-w-40",
            // No room beside the text on the smallest phones; a status badge always stays.
            typeof value === "string" && "max-[359px]:hidden",
          )}
        >
          {value}
        </span>
      ) : null}
      {external ? (
        <ExternalLink className="h-4 w-4 shrink-0 text-text-muted" aria-hidden />
      ) : (
        <ChevronRight className="h-5 w-5 shrink-0 text-text-muted" aria-hidden />
      )}
    </>
  );
  const className = cn(LINE, "items-center", PRESS);
  if (href && external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {inner}
      </a>
    );
  }
  if (href) {
    return (
      <Link href={href} className={className}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className}>
      {inner}
    </button>
  );
}

export const ACTION_BUTTON =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border-2 border-border-ink px-4 text-sm font-bold shadow-brutal-sm brutal-press disabled:cursor-not-allowed disabled:opacity-60";

/** "Are you sure" for the actions that can't be undone. */
export function ConfirmSheet({
  id,
  title,
  text,
  action,
  onConfirm,
  onClose,
}: {
  id: string;
  title: string;
  text: string;
  action: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet onClose={onClose} overlayId={id} maxWidth="max-w-md" title={title} closeLabel="Cancel">
      <div className="space-y-5 pb-2">
        <p className="text-base leading-relaxed text-text-primary">{text}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onClose} className={`${ACTION_BUTTON} bg-surface text-text-primary`}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onConfirm();
            }}
            className={`${ACTION_BUTTON} bg-coral text-obsidian`}
          >
            {action}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
