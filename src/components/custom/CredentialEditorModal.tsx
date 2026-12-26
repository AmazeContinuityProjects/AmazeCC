"use client";

import { plainErrorMessage } from "@/lib/plainError";
import { useState } from "react";
import { confirmItsYou } from "@/lib/appLock";
import { syncEngine } from "@/lib/sync-engine";
import { storage } from "@/lib/storage";
import BottomSheet from "./shared/BottomSheet";
import PrivateSignInOption from "./shared/PrivateSignInOption";
import { AnimatePresence } from "framer-motion";
import { FOCUS_RING } from "@/lib/uiTokens";

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved?: (ids: {
    VtopUsername: string;
    VtopPassword: string;
    MoodleUsername?: string;
    MoodlePassword?: string;
  }) => void;
}

export default function CredentialEditorModal({ open, onClose, onSaved }: Props) {
  const stored = storage.ids.get();
  const [username, setUsername] = useState(stored?.VtopUsername ?? "");
  const [password, setPassword] = useState(stored?.VtopPassword ?? "");
  const [show, setShow] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const [error, setError] = useState("");

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("saving");
    setError("");
    try {
      await syncEngine.editCredentials({
        VtopUsername: username,
        VtopPassword: password,
        MoodleUsername: stored?.MoodleUsername,
        MoodlePassword: stored?.MoodlePassword,
      });
      setStatus("idle");
      onSaved?.({
        VtopUsername: username,
        VtopPassword: password,
        MoodleUsername: stored?.MoodleUsername,
        MoodlePassword: stored?.MoodlePassword,
      });
      onClose();
    } catch (err) {
      setStatus("error");
      setError(plainErrorMessage(err, "Login failed."));
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <BottomSheet
          onClose={onClose}
          overlayId="credential-editor-sheet"
          maxWidth="max-w-md"
          title="Edit credentials"
          subtitle="Wrong password? Update it here. We verify once and stop if it fails, so VTOP won't lock your account."
          closeLabel="Close credential editor"
        >
          <div role="dialog" aria-modal="true" className="pt-1">
            <form onSubmit={submit}>
              <label style={{ display: "block", fontSize: 13, marginBottom: 4 }}>VTOP Username</label>
              <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus style={inputStyle} />
              <label style={{ display: "block", fontSize: 13, margin: "12px 0 4px" }}>VTOP Password</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  type={show ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ ...inputStyle, flex: 1 }}
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (show || (await confirmItsYou())) setShow(!show);
                  }}
                  style={btnStyle}
                  className={`${FOCUS_RING} focus-visible:ring-offset-2`}
                >
                  {show ? "Hide" : "Show"}
                </button>
              </div>
              <PrivateSignInOption disabled={status === "saving"} className="mt-3" />
              {status === "error" && (
                <p role="alert" className="mt-3 text-sm font-medium text-danger-foreground">
                  {error}
                </p>
              )}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
                <button
                  type="button"
                  onClick={onClose}
                  style={btnStyle}
                  className={`${FOCUS_RING} focus-visible:ring-offset-2`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={status === "saving"}
                  style={{ ...btnStyle, background: "#4f46e5", color: "#fff" }}
                  className={`${FOCUS_RING} focus-visible:ring-offset-2`}
                >
                  {status === "saving" ? "Verifying…" : "Save & verify"}
                </button>
              </div>
            </form>
          </div>
        </BottomSheet>
      )}
    </AnimatePresence>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "8px 10px",
  borderRadius: 8,
  border: "1px solid rgba(125,125,125,0.4)",
  background: "transparent",
  color: "inherit",
  // 16px on every pointer: inline styles beat the app-wide coarse-pointer
  // 16px rule in globals.css, so anything smaller here zooms iOS Safari on focus.
  fontSize: 16,
  minHeight: 44,
};

const btnStyle: React.CSSProperties = {
  padding: "8px 14px",
  borderRadius: 8,
  border: "1px solid rgba(125,125,125,0.4)",
  background: "transparent",
  color: "inherit",
  fontSize: 14,
  cursor: "pointer",
  minHeight: 44,
};
