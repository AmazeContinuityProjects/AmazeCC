import { listMounts, preferMount, resetMountOrder } from "./apis/registry";

/**
 * Legacy API host compat layer.
 *
 * Source of truth is the registry mount priority/order (apis/registry).
 * This module remains only so older UI controls can read/switch host prefs.
 */

export const PRIMARY_API_URL = process.env.NEXT_PUBLIC_API_URL || "https://api.amazecc.com";
export const BACKUP_API_URL = process.env.NEXT_PUBLIC_BACKUP_API_URL || "https://backup.amazecc.com";

export type ApiHostChoice = "default" | "backup" | "custom";

/** The API in use. Never the public cache, which has only a few open lists. */
function topMountBase(): string {
  const top = listMounts().find((m) => m.lib !== "cache");
  return (top?.baseUrl || PRIMARY_API_URL).replace(/\/+$/, "");
}

export function hasBackupApi(): boolean {
  return listMounts().filter((m) => m.lib !== "cache").length > 1;
}

export function getActiveApiUrl(): string {
  return topMountBase();
}

export function setActiveApiUrl(url: string) {
  const normalized = url.replace(/\/+$/, "");
  const match = listMounts().find((m) => m.baseUrl.replace(/\/+$/, "") === normalized);
  if (match) {
    preferMount(match.id);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem("amazecc_active_api_url", match.baseUrl);
      } catch {}
    }
    return;
  }
  // Custom URL: keep legacy storage key for old UI; registry order remains source of truth for known mounts.
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem("amazecc_custom_api_url", url);
      window.localStorage.setItem("amazecc_active_api_url", url);
    } catch {}
  }
}

export function setCustomApiUrl(url: string) {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    if (url) {
      window.localStorage.setItem("amazecc_custom_api_url", url);
      window.localStorage.setItem("amazecc_active_api_url", url);
      const normalized = url.replace(/\/+$/, "");
      const match = listMounts().find((m) => m.baseUrl.replace(/\/+$/, "") === normalized);
      if (match) preferMount(match.id);
    } else {
      window.localStorage.removeItem("amazecc_custom_api_url");
    }
  } catch {}
}

export function switchApiHost(choice: ApiHostChoice, customUrl?: string): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    if (choice === "custom") {
      setCustomApiUrl(customUrl ?? "");
      return;
    }
    window.localStorage.removeItem("amazecc_custom_api_url");
    if (choice === "backup") {
      preferMount("hono");
    } else {
      resetMountOrder();
      preferMount("legacy");
    }
  } catch {}
}

export function getRewrittenUrl(url: string): string {
  if (url.startsWith("/")) return getActiveApiUrl() + url;
  return url;
}

// Compat export used by older code; transport owns real timeout/fetch now.
export async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 60000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new DOMException(`Request timed out after ${timeoutMs}ms`, "TimeoutError")),
    timeoutMs,
  );
  const signal = options.signal
    ? typeof (AbortSignal as any).any === "function"
      ? (AbortSignal as any).any([options.signal, controller.signal])
      : options.signal
    : controller.signal;
  try {
    return await fetch(url, { ...options, signal });
  } finally {
    clearTimeout(timer);
  }
}

/** @deprecated legacy compat for old tests/callers; transport layer owns failover. */
export function rewriteUrlIfNeeded(url: string): string {
  return getRewrittenUrl(url);
}
/** @deprecated no-op: global fetch monkeypatch removed. */
export function setOriginalFetchForTest(_f: typeof fetch) {
  /* no-op */
}
/** @deprecated legacy wrapper; prefer sync-engine request/apiRequest. */
export async function fetchWithFailover(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : (input as Request).url;
  return fetchWithTimeout(getRewrittenUrl(url), init, 90000);
}
