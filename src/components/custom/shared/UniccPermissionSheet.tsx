"use client";

import { useSyncExternalStore } from "react";
import { AnimatePresence } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import BottomSheet from "./BottomSheet";
import { answerUnicc, isUniccQuestionOpen, subscribeUniccPermission } from "@/lib/uniccPermission";

const BUTTON = "w-full rounded-xl px-4 py-3 text-sm font-bold transition-colors";
const SECONDARY =
  "border border-zinc-200 text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800";

/** Asks before a sync falls back to UniCC. Rendered with the sync sheet, above it. */
export default function UniccPermissionSheet() {
  const open = useSyncExternalStore(subscribeUniccPermission, isUniccQuestionOpen, () => false);
  return (
    <AnimatePresence>
      {open && (
        <BottomSheet
          overlayId="unicc-permission"
          onClose={() => answerUnicc(false)}
          title="Load your data through UniCC?"
          icon={<ShieldCheck size={18} />}
          backdropZIndex={310}
          panelZIndex={320}
        >
          <div className="space-y-4 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            <p>
              Our servers are taking a break. We can still load your data through UniCC, a student project we trust.
            </p>
            <p>
              It uses your current VTOP session, and your Moodle login if you saved one. Your VTOP password isn&apos;t
              sent.
            </p>
            <div className="space-y-2">
              <button
                type="button"
                className={`${BUTTON} bg-indigo-600 text-white hover:bg-indigo-500`}
                onClick={() => answerUnicc(true)}
              >
                Continue
              </button>
              <button type="button" className={`${BUTTON} ${SECONDARY}`} onClick={() => answerUnicc(false)}>
                Not now
              </button>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              We&apos;ll remember if you continue. You can change this in Profile.
            </p>
          </div>
        </BottomSheet>
      )}
    </AnimatePresence>
  );
}
