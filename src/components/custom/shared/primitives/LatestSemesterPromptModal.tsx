"use client";

import { CalendarCheck, ArrowRight } from "lucide-react";
import BottomSheet from "../BottomSheet";
import { formatSemesterName } from "@/lib/formatSemesterName";
import { GhostButton } from "./Controls";

export interface LatestSemesterPromptModalProps {
  isOpen: boolean;
  /** The term the app is currently on, e.g. `CH20262701`. */
  currentSemesterId: string;
  /** The newest published term, e.g. `CH20262705`. */
  latestSemesterId: string;
  /** Unique overlay-stack id; override when two instances can ever coexist. */
  overlayId?: string;
  /** Decline — stay on the current term. */
  onClose: () => void;
  /** Accept — move the app to the latest term. */
  onSwitch: () => void;
}

/**
 * Bottom-sheet ask to move the app onto the newest term.
 *
 * Built from the shared primitives: `BottomSheet` for the sheet and
 * `GhostButton` for the safe way out. Deliberately a sheet rather than a
 * `confirm()` — native dialogs are blocked in some in-app browsers, and every
 * other app-wide prompt here already speaks in sheets.
 *
 * Short and read-only, so it uses `bottom-center`: a card that rose out of the
 * bottom edge instead of a drawer that took over the page. One question, one
 * decline, one accept — nothing to configure, nothing to remember in here.
 * Whether to ask at all (and how often) is the controller's job.
 */
export default function LatestSemesterPromptModal({
  isOpen,
  currentSemesterId,
  latestSemesterId,
  overlayId = "latest-semester-prompt",
  onClose,
  onSwitch,
}: LatestSemesterPromptModalProps) {
  if (!isOpen) return null;

  const currentName = formatSemesterName(currentSemesterId);
  const latestName = formatSemesterName(latestSemesterId);

  return (
    <BottomSheet
      onClose={onClose}
      overlayId={overlayId}
      maxWidth="max-w-md"
      placement="bottom-center"
      contentClassName="space-y-5"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-[10px] border-2 border-border-ink bg-secondary text-secondary-foreground flex items-center justify-center shrink-0">
          <CalendarCheck className="w-5 h-5" />
        </div>
        <div className="min-w-0 space-y-1.5">
          <h2 className="text-lg font-black text-text-heading tracking-tight leading-tight">
            Switch to the latest semester?
          </h2>
          <p className="text-sm text-pretty font-medium leading-relaxed text-text-secondary dark:text-text-muted">
            {latestName} ({latestSemesterId}) is now available. You&apos;re still on {currentName}. Moving over
            refreshes your timetable, attendance and marks for the new term.
          </p>
        </div>
      </div>

      <div className="flex gap-2.5 border-t border-border-strong/50 pt-4">
        <GhostButton
          onClick={onClose}
          title="Stay on the current semester"
          className="flex-1 justify-center px-4 py-2.5"
        >
          Not now
        </GhostButton>
        <button
          type="button"
          onClick={onSwitch}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-11 rounded-[10px] border-2 border-border-ink bg-primary font-mono text-xs font-bold uppercase tracking-[0.06em] text-primary-foreground shadow-brutal-sm brutal-press cursor-pointer"
        >
          Switch to {latestName}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </BottomSheet>
  );
}
