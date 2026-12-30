"use client";

import { useState } from "react";
import { FOCUS_RING } from "@/lib/uiTokens";
import { startOfDay } from "@/lib/attendancePredictor";

/** Two rows of four; longer lists open on request. */
const FIRST = 8;

/** The classes still to come, as small day buttons. Tap one to skip it. */
export default function SkipDates({
  dates,
  skipped,
  onToggle,
}: {
  dates: readonly Date[];
  /** Midnight timestamps. */
  skipped: ReadonlySet<number>;
  onToggle: (date: Date) => void;
}) {
  const [all, setAll] = useState(false);
  // One spare row is shorter than a button that reveals it.
  const shown = all || dates.length <= FIRST + 4 ? dates : dates.slice(0, FIRST);
  const hiddenSkips = dates.slice(shown.length).filter((d) => skipped.has(startOfDay(d).getTime())).length;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
        {shown.map((date) => {
          const time = startOfDay(date).getTime();
          const on = skipped.has(time);
          return (
            <button
              key={time}
              type="button"
              aria-pressed={on}
              aria-label={`${on ? "Skipping" : "Skip"} ${date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}`}
              onClick={() => onToggle(date)}
              className={`min-h-12 cursor-pointer rounded-[10px] border px-1 py-1.5 text-center transition-colors ${FOCUS_RING} ${
                on
                  ? "border-danger bg-danger-surface text-danger-foreground"
                  : "border-border-muted bg-surface text-text-primary"
              }`}
            >
              <span className={`block text-sm font-bold leading-tight ${on ? "line-through" : ""}`}>
                {date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              </span>
              <span className={`block text-xs ${on ? "" : "text-text-muted"}`}>
                {on ? "Skip" : date.toLocaleDateString("en-GB", { weekday: "short" })}
              </span>
            </button>
          );
        })}
      </div>
      {shown.length < dates.length ? (
        <button
          type="button"
          onClick={() => setAll(true)}
          className={`min-h-11 w-full cursor-pointer text-sm font-semibold text-primary ${FOCUS_RING}`}
        >
          Show all {dates.length} classes{hiddenSkips > 0 ? ` (${hiddenSkips} skipped)` : ""}
        </button>
      ) : null}
    </div>
  );
}
