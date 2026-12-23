"use client";

import { useSyncExternalStore } from "react";
import { AnimatePresence } from "framer-motion";
import { ShieldAlert } from "lucide-react";
import BottomSheet from "./BottomSheet";
import { UNICC_HOST, answerUnicc, isUniccQuestionOpen, subscribeUniccPermission } from "@/lib/uniccPermission";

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
          onClose={() => answerUnicc("no")}
          title="Use UniCC for now?"
          icon={<ShieldAlert size={18} />}
          backdropZIndex={310}
          panelZIndex={320}
        >
          <div className="space-y-4 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            <p>AmazeCC&apos;s servers aren&apos;t answering. UniCC, a separate student project, may still work.</p>
            <p>
              To load your data, UniCC (<strong className="break-all">{UNICC_HOST}</strong>) would receive your current
              VTOP session, which gives it access to your VTOP account until the session ends. Your passwords
              aren&apos;t sent.
            </p>
            <div className="space-y-2">
              <button
                type="button"
                className={`${BUTTON} bg-indigo-600 text-white hover:bg-indigo-500`}
                onClick={() => answerUnicc("once")}
              >
                Use UniCC this time
              </button>
              <button type="button" className={`${BUTTON} ${SECONDARY}`} onClick={() => answerUnicc("always")}>
                Always allow when AmazeCC is down
              </button>
              <button type="button" className={`${BUTTON} ${SECONDARY}`} onClick={() => answerUnicc("no")}>
                Not now
              </button>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              If you choose Not now, your saved data stays on this device and you can sync again later.
            </p>
          </div>
        </BottomSheet>
      )}
    </AnimatePresence>
  );
}
