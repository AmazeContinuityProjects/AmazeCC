"use client";

import { useState } from "react";
import { loadCadenceOverrides, resetCadenceOverrides, setCadenceOverride } from "@/lib/sync-engine/sync-modes";
import { SYNC_ITEMS } from "@/lib/sync-engine/syncItems";
import { ACTION_BUTTON } from "../header/settings/SettingBox";
import SyncItemPicker from "./SyncItemPicker";

/** What the built-in syncs get. Anything turned off here is left out of all of them. */
export default function SyncCadenceGuide() {
  const [overrides, setOverrides] = useState(() => loadCadenceOverrides());
  const off = SYNC_ITEMS.filter((item) => overrides[item.op] === false).length;

  return (
    <div className="space-y-5">
      <p className="px-1 text-sm leading-relaxed text-text-muted">
        Tap anything you never use to leave it out. Syncs you made yourself don&apos;t change.
      </p>
      <SyncItemPicker
        isOn={(op) => overrides[op] !== false}
        onToggle={(op, on) => {
          setCadenceOverride(op, on);
          setOverrides((prev) => ({ ...prev, [op]: on }));
        }}
      />
      <div className="flex min-h-11 items-center justify-between gap-3  px-1">
        <p role="status" className="text-sm font-semibold text-text-primary">
          {off === 0 ? "Nothing is left out" : `${off} left out`}
        </p>
        {off > 0 ? (
          <button
            type="button"
            onClick={() => {
              resetCadenceOverrides();
              setOverrides({});
            }}
            className={`${ACTION_BUTTON} bg-surface text-text-primary`}
          >
            Get everything
          </button>
        ) : null}
      </div>
    </div>
  );
}
