"use client";

import { useEffect, useState } from "react";
import { useAtomValue } from "jotai";
import { LATEST_SEMESTER_ID, settingsAtom } from "@/store";
import { getTypedStorageItem, setTypedStorageItem } from "@/lib/storage";
import LatestSemesterPromptModal from "../shared/primitives/LatestSemesterPromptModal";

/** Which latest term was declined, so a future term still gets its own ask. */
const DECLINED_KEY = "latest_semester_prompt_declined";

/**
 * App-wide controller for the "move to the newest term" sheet.
 *
 * A fresh install already opens on `LATEST_SEMESTER_ID`, so this only speaks to
 * someone whose saved settings still point at an older term. They get asked
 * once per latest term: declining records that term and stays quiet until a
 * newer one is published; accepting hands the switch to the shell's reload,
 * which owns the settings write, the broadcast and the forced full re-sync.
 *
 * Mounted at the root (not in a tab) so a sub-tab change cannot dismiss it or
 * re-trigger it.
 */
export default function LatestSemesterPrompt({
  enabled,
  onSwitch,
}: {
  /** Only ask inside a real session — not over the sign-in/onboarding hero. */
  enabled: boolean;
  onSwitch: () => void;
}) {
  const currentSemesterId = useAtomValue(settingsAtom).currSemesterID;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    if (!currentSemesterId || currentSemesterId === LATEST_SEMESTER_ID) return;
    if (getTypedStorageItem(DECLINED_KEY) === LATEST_SEMESTER_ID) return;
    setOpen(true);
  }, [enabled, currentSemesterId]);

  const decline = () => {
    setTypedStorageItem(DECLINED_KEY, LATEST_SEMESTER_ID);
    setOpen(false);
  };

  const accept = () => {
    // Clear the flag so this term is never asked about again, while a future
    // latest term still earns a fresh prompt.
    setTypedStorageItem(DECLINED_KEY, null);
    setOpen(false);
    onSwitch();
  };

  return (
    <LatestSemesterPromptModal
      isOpen={open}
      currentSemesterId={currentSemesterId}
      latestSemesterId={LATEST_SEMESTER_ID}
      onClose={decline}
      onSwitch={accept}
    />
  );
}
