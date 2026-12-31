"use client";

import { useSyncExternalStore } from "react";
import { LockKeyhole } from "lucide-react";
import { SwitchTrack } from "./primitives/Switch";
import {
  isPrivateSignIn,
  isPrivateSignInOffered,
  setPrivateSignIn,
  subscribePrivateSignIn,
} from "@/lib/privateSignIn/preference";
import { FOCUS_RING } from "@/lib/uiTokens";

export function usePrivateSignIn(): boolean {
  return useSyncExternalStore(subscribePrivateSignIn, isPrivateSignIn, () => false);
}

/**
 * The Private sign-in choice, for sign-in forms and Profile. Hidden where no
 * server offers it. Colours are see-through and inherited because onboarding is
 * dark in both themes.
 */
export default function PrivateSignInOption({
  disabled = false,
  className = "",
}: {
  disabled?: boolean;
  className?: string;
}) {
  const on = usePrivateSignIn();
  const offered = useSyncExternalStore(subscribePrivateSignIn, isPrivateSignInOffered, () => false);
  if (!offered) return null;

  const change = () => {
    setPrivateSignIn(!on);
    // Get the encryption code now, so signing in doesn't wait for it.
    if (!on) void import("@/lib/privateSignIn").then((m) => m.loadEngine()).catch(() => {});
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={change}
      className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-2xl border border-zinc-500/25 bg-zinc-500/10 px-3 py-2.5 text-left disabled:cursor-not-allowed ${FOCUS_RING} ${className}`.trim()}
    >
      <span
        aria-hidden
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-white"
      >
        <LockKeyhole size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">Private sign-in</span>
        <span className="block text-xs leading-relaxed opacity-75">
          {on
            ? "Your password is encrypted here and only VIT can open it. Our server can't read it. Signing in takes a few seconds longer."
            : "Encrypt your password in this browser, so our server can't read it. Signing in takes a few seconds longer."}
        </span>
      </span>
      <SwitchTrack checked={on} size="md" disabled={disabled} />
    </button>
  );
}
