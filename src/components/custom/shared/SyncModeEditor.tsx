"use client";

import { useState } from "react";
import { Pencil, Play, Plus, Trash2 } from "lucide-react";
import { plainErrorMessage } from "@/lib/plainError";
import { FIELD_INPUT } from "@/lib/uiTokens";
import {
  createCustomMode,
  deleteCustomMode,
  loadCustomModes,
  updateCustomMode,
  type SyncMode,
  type SyncModeStep,
} from "@/lib/sync-engine/sync-modes";
import { SYNC_ITEMS } from "@/lib/sync-engine/syncItems";
import { ACTION_BUTTON } from "../header/settings/SettingBox";
import BottomSheet from "./BottomSheet";
import SyncItemPicker from "./SyncItemPicker";

interface Draft {
  id: string | null;
  label: string;
  steps: SyncModeStep[];
}

export interface SyncModeEditorContentProps {
  /** Fired after any create/update/delete with the fresh list. */
  onChanged?: (modes: SyncMode[]) => void;
  /** Optional: run a mode immediately. */
  onRun?: (modeId: string) => void;
  /** The mode the Sync button uses now. */
  defaultId?: string;
  /** Set a mode as default without running it. */
  onSetDefault?: (modeId: string) => void;
}

const contents = (mode: SyncMode) =>
  SYNC_ITEMS.filter((item) => mode.steps.some((s) => s.op === item.op))
    .map((item) => item.label)
    .join(", ");

const ICON_BUTTON =
  "flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border-2 border-border-ink bg-surface text-text-primary";

/** The student's own syncs: a name and a checklist. */
export function SyncModeEditorContent({ onChanged, onRun, defaultId, onSetDefault }: SyncModeEditorContentProps) {
  const [customs, setCustoms] = useState<SyncMode[]>(() => loadCustomModes());
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = () => {
    const next = loadCustomModes();
    setCustoms(next);
    onChanged?.(next);
  };

  const edit = (next: Draft | null) => {
    setError(null);
    setDraft(next);
  };

  const save = () => {
    if (!draft) return;
    if (!draft.label.trim()) return setError("Give it a name.");
    if (draft.steps.length === 0) return setError("Choose at least one thing to get.");
    const mode = { label: draft.label.trim(), steps: draft.steps };
    try {
      if (draft.id) updateCustomMode(draft.id, mode);
      else createCustomMode(mode);
      edit(null);
      refresh();
    } catch (e) {
      setError(plainErrorMessage(e, "Could not save this sync."));
    }
  };

  const toggle = (op: string) =>
    setDraft((d) =>
      d
        ? {
            ...d,
            steps: d.steps.some((s) => s.op === op) ? d.steps.filter((s) => s.op !== op) : [...d.steps, { op }],
          }
        : d,
    );

  if (draft) {
    const picked = SYNC_ITEMS.filter((item) => draft.steps.some((s) => s.op === item.op)).length;
    return (
      <div className="space-y-5">
        <label className="block space-y-1.5">
          <span className="text-sm font-bold text-text-heading">Name</span>
          <input
            value={draft.label}
            onChange={(e) => setDraft({ ...draft, label: e.target.value })}
            placeholder="Exam week"
            className={FIELD_INPUT}
            maxLength={40}
          />
        </label>
        <p className="flex items-baseline justify-between gap-3 px-1 text-sm text-text-muted">
          Pick what it gets
          <span className="font-bold text-text-primary">{picked} picked</span>
        </p>
        <SyncItemPicker isOn={(op) => draft.steps.some((s) => s.op === op)} onToggle={toggle} />
        {error ? (
          <p role="alert" className="text-sm font-semibold text-danger-foreground">
            {error}
          </p>
        ) : null}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => edit(null)}
            className={`${ACTION_BUTTON} flex-1 bg-surface text-text-primary`}
          >
            Cancel
          </button>
          <button type="button" onClick={save} className={`${ACTION_BUTTON} flex-1 bg-primary text-primary-foreground`}>
            {draft.id ? "Save" : "Make sync"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {customs.length === 0 ? (
        <p className="px-1 text-sm leading-relaxed text-text-muted">
          Make a sync that gets only what you want, like just Moodle and exams.
        </p>
      ) : (
        <ul className="space-y-3">
          {customs.map((m) => (
            <li
              key={m.id}
              className="space-y-3 rounded-[16px] border-2 border-border-ink bg-surface p-4 shadow-brutal-sm"
            >
              <div>
                <p className="break-words text-base font-bold text-text-heading">{m.label}</p>
                <p className="text-sm leading-snug text-text-muted">{contents(m)}</p>
              </div>
              <div className="flex items-center gap-2">
                {onRun ? (
                  <button
                    type="button"
                    onClick={() => onRun(m.id)}
                    className={`${ACTION_BUTTON} bg-primary !px-3 text-primary-foreground`}
                  >
                    <Play className="h-4 w-4" aria-hidden />
                    Run
                  </button>
                ) : null}
                {onSetDefault ? (
                  <button
                    type="button"
                    disabled={defaultId === m.id}
                    onClick={() => onSetDefault(m.id)}
                    className={`${ACTION_BUTTON} min-w-0 flex-1 bg-surface !px-2 text-text-primary`}
                  >
                    {defaultId === m.id ? "In use" : "Use for Sync"}
                  </button>
                ) : null}
                <button
                  type="button"
                  aria-label={`Edit ${m.label}`}
                  onClick={() => edit({ id: m.id, label: m.label, steps: m.steps })}
                  className={ICON_BUTTON}
                >
                  <Pencil className="h-4 w-4" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${m.label}`}
                  onClick={() => {
                    deleteCustomMode(m.id);
                    if (defaultId === m.id) onSetDefault?.("quarterly");
                    refresh();
                  }}
                  className={`${ICON_BUTTON} !text-danger-foreground`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => edit({ id: null, label: "", steps: [{ op: "attendanceMarks" }] })}
        className={`${ACTION_BUTTON} w-full bg-primary text-primary-foreground`}
      >
        <Plus className="h-4 w-4" aria-hidden />
        New sync
      </button>
    </div>
  );
}

/** The same list in a sheet, opened from the sync sheet. */
export default function SyncModeEditor({
  open,
  onClose,
  ...content
}: SyncModeEditorContentProps & {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <BottomSheet
      onClose={onClose}
      overlayId="sync-mode-editor"
      maxWidth="max-w-md"
      title="Your own syncs"
      closeLabel="Close your own syncs"
    >
      <SyncModeEditorContent {...content} />
    </BottomSheet>
  );
}
