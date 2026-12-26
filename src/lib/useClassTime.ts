"use client";

import { useCallback } from "react";
import { useAtomValue } from "jotai";
import { settingsAtom } from "@/store/settingsAtoms";
import { classTimeText, minutesToTimeStr } from "@/lib/social/schedule";

/** Class times in the student's format (Settings → Appearance): VTOP's text, or minutes since midnight. */
export function useClassTime(): (time: string | number | null | undefined) => string {
  const clock24 = useAtomValue(settingsAtom)?.clock24 === true;
  return useCallback(
    (time) => (typeof time === "number" ? minutesToTimeStr(time, clock24) : classTimeText(time, clock24)),
    [clock24],
  );
}
