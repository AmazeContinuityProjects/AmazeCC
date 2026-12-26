"use client";

import { useSyncExternalStore } from "react";
import { LockKeyhole } from "lucide-react";
import SwitchCard from "./SwitchCard";
import {
  isPrivateSignIn,
  isPrivateSignInOffered,
  setPrivateSignIn,
  subscribePrivateSignIn,
} from "@/lib/privateSignIn/preference";

export function usePrivateSignIn(): boolean {
  return useSyncExternalStore(subscribePrivateSignIn, isPrivateSignIn, () => false);
}

/** The Private sign-in choice, for sign-in forms and Profile. Hidden where no server offers it. */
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
    <SwitchCard
      icon={LockKeyhole}
      title="Private sign-in"
      description={
        on
          ? "Your password is encrypted here and only VIT can open it. Our server can't read it. Signing in takes a few seconds longer."
          : "Encrypt your password in this browser, so our server can't read it. Signing in takes a few seconds longer."
      }
      checked={on}
      onChange={change}
      disabled={disabled}
      className={className}
    />
  );
}
