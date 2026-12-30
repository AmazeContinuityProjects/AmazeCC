/** Minimal stub: clears local storage while keeping private sign-in preference key if present. */
export function clearStorageKeepingPrivateSignIn(): void {
  try {
    const keep: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k === "amazecc_private_signin" || k === "amazecc_private_sign_in") {
        const v = localStorage.getItem(k);
        if (v != null) keep[k] = v;
      }
    }
    localStorage.clear();
    for (const [k, v] of Object.entries(keep)) localStorage.setItem(k, v);
  } catch {
    // ignore
  }
}
