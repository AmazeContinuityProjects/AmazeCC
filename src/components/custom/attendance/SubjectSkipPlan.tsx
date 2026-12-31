"use client";

import { useState } from "react";
import { Activity } from "lucide-react";
import { startOfDay } from "@/lib/attendancePredictor";
import { TILE_CARD } from "@/lib/uiTokens";
import { SectionHeader, SegmentedControl } from "../shared/primitives";
import SkipDates from "./SkipDates";

/**
 * How many of a subject's coming classes can be skipped, then the percentage
 * they would finish at. The same rule the overall attendance predictor uses
 * (lib/attendancePredictor has not grown it yet, so it lives beside the plan).
 */
function skipAllowance({
  attended,
  total,
  left,
  skipping = 0,
  isLab,
  target,
}: {
  attended: number;
  total: number;
  left: number;
  skipping?: number;
  isLab: boolean;
  target: number;
}): { canSkip: number; finalPct: number } {
  const weight = isLab ? 2 : 1;
  const finalAttended = attended + (left - skipping) * weight;
  const finalTotal = total + left * weight;
  // Whole numbers until the last step, so 75% exactly is not lost to rounding.
  const slack = Math.floor((100 * finalAttended - target * finalTotal) / (100 * weight));
  return {
    canSkip: Math.max(0, Math.min(left - skipping, slack)),
    finalPct: finalTotal > 0 ? (finalAttended / finalTotal) * 100 : 0,
  };
}

/** Floor the percentage the same way lib/percent's formatPercent does. */
function formatSkipPercent(value: number, oneDecimal: boolean): string {
  if (!Number.isFinite(value)) return "0";
  const step = oneDecimal ? 10 : 1;
  // The tiny amount undoes binary fractions such as 28.999999999999996.
  return (Math.floor(value * step + 1e-9) / step).toFixed(oneDecimal ? 1 : 0);
}

/** Touch feedback; the app has no haptics module yet. */
function haptic() {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(10);
    }
  } catch {}
}

export interface SkipWindow {
  id: string;
  /** "CAT II", used in sentences. */
  label: string;
  dates: Date[];
}

/**
 * How many of one subject's coming classes can be skipped, then the classes
 * themselves to try it out. One window at a time: CAT II's list is the start
 * of FAT's, so showing both repeated the same dates.
 */
export default function SubjectSkipPlan({
  windows,
  attended,
  total,
  isLab,
  target,
  decimalValues,
}: {
  windows: readonly SkipWindow[];
  attended: number;
  total: number;
  isLab: boolean;
  target: number;
  decimalValues?: boolean;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<ReadonlySet<number>>(new Set());
  const open = windows.find((w) => w.id === picked) ?? windows[0];
  if (!open) return null;

  const left = open.dates.length;
  const skipping = open.dates.filter((d) => skipped.has(startOfDay(d).getTime())).length;
  const { canSkip, finalPct } = skipAllowance({ attended, total, left, skipping, isLab, target });
  const best = skipAllowance({ attended, total, left, skipping: 0, isLab, target });
  const pct = (n: number) => `${formatSkipPercent(n, decimalValues)}%`;
  const noun = isLab ? "lab" : "class";
  const plural = isLab ? "labs" : "classes";

  let headline: string;
  let detail: string;
  if (skipping > 0) {
    const over = skipping - best.canSkip;
    headline = `Skip ${skipping}, finish at ${pct(finalPct)}`;
    detail =
      over > 0
        ? best.canSkip > 0
          ? `That is ${over} too many for ${target}%.`
          : `You need every ${noun} for ${target}%.`
        : canSkip > 0
          ? `You could skip ${canSkip} more.`
          : `That is the most you can skip.`;
  } else if (best.canSkip > 0) {
    headline = `You can skip ${best.canSkip} of ${left}`;
    detail = `${best.canSkip === left ? "Even then" : "Attend the rest and"} you stay at ${target}% or above.`;
  } else if (best.finalPct >= target) {
    headline = `Don't skip any`;
    detail = `Attend all ${left} ${left === 1 ? noun : plural} to finish at ${pct(best.finalPct)}.`;
  } else {
    headline = `You'll be short of ${target}%`;
    detail = `Attending all ${left} ${left === 1 ? noun : plural} gets you to ${pct(best.finalPct)}.`;
  }
  const safe = finalPct >= target;

  return (
    <section className="space-y-3">
      <SectionHeader icon={Activity} title="Skip plan" />
      {windows.length > 1 ? (
        <SegmentedControl
          grow
          options={windows.map((w) => ({ value: w.id, label: `Till ${w.label}` }))}
          value={open.id}
          onChange={setPicked}
        />
      ) : null}
      <div className={`${TILE_CARD} space-y-4`}>
        <div className="space-y-1" aria-live="polite" data-private="attendance">
          <p className={`font-title text-lg font-bold ${safe ? "text-text-heading" : "text-danger-foreground"}`}>
            {headline}
          </p>
          <p className="text-sm text-text-secondary">{detail}</p>
        </div>
        <div className="space-y-2 border-t border-border-muted pt-3">
          <div className="flex min-h-8 items-center justify-between gap-2 text-sm text-text-muted">
            <span>
              {left} {left === 1 ? noun : plural} till {open.label}. Tap to skip.
            </span>
            {skipping > 0 ? (
              <button
                type="button"
                onClick={() => setSkipped(new Set())}
                className="hit-expand relative cursor-pointer font-semibold text-primary underline underline-offset-4"
              >
                Clear
              </button>
            ) : null}
          </div>
          <SkipDates
            key={open.id}
            dates={open.dates}
            skipped={skipped}
            onToggle={(date) => {
              haptic();
              const time = startOfDay(date).getTime();
              setSkipped((prev) => {
                const next = new Set(prev);
                if (!next.delete(time)) next.add(time);
                return next;
              });
            }}
          />
          {isLab ? <p className="text-xs text-text-muted">A lab counts as two classes.</p> : null}
        </div>
      </div>
    </section>
  );
}
