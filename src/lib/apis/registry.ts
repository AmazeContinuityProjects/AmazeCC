/**
 * API registry - mounts, resolution, failover.
 *
 * Mounts are declared in `spec.json` (or the `NEXT_PUBLIC_API_MOUNTS` env
 * override); definition files in this directory carry the shape and behavior;
 * the registry resolves operations against the ordered mount list and keeps
 * selection + diagnostics in one place.
 *
 * Failover is 5xx/timeout/network only - never a 401, never a 4xx. A response
 * is an answer, and re-asking it elsewhere would burn VTOP attempts.
 */
import type { ApiAuth, ApiDefinition, ApiRoute } from "./types";
import { honoDefinition } from "./hono";
import { legacyDefinition } from "./legacy";
import { cachePublicDefinition } from "./cache";
import { uniccDefinition } from "./unicc";
import { loadMountSpec, type MountSpecEntry } from "./spec";

const ORDER_KEY = "amazecc_api_order";
const PREF_KEY = "amazecc_api_pref";

/** lib key (in the spec) -> the definition file providing the behavior. */
const LIBS: Record<string, ApiDefinition> = {
  "cache-public": cachePublicDefinition,
  hono: honoDefinition,
  legacy: legacyDefinition,
  unicc: uniccDefinition,
};

export interface MountedApi extends ApiDefinition {
  /** Stable id from the spec (usually the same as `lib`, but may differ). */
  mountId: string;
  /** Display name for UIs and the settings picker. */
  name: string;
  /** Position in the resolved order. */
  index: number;
}

function buildMounts(): MountedApi[] {
  const spec = loadMountSpec();
  const order = spec.order.length ? spec.order : Object.keys(spec.mounts);
  const out: MountedApi[] = [];
  for (const id of order) {
    const entry: MountSpecEntry | undefined = spec.mounts[id];
    if (!entry || entry.enabled === false) continue;
    const impl = LIBS[entry.lib];
    if (!impl) {
      console.warn(`[apis] spec mount '${id}' names unknown lib '${entry.lib}' - skipped`);
      continue;
    }
    out.push({
      ...impl,
      mountId: id,
      name: entry.name ?? impl.title,
      baseUrl: entry.baseUrl ?? impl.baseUrl,
      index: out.length,
    });
  }
  return out;
}

/** Mount registration - call once at module import (client-side). */
export const MOUNTS: MountedApi[] = buildMounts();

export interface ResolvedRoute {
  mount: MountedApi;
  route: ApiRoute;
  url: string;
  method: "GET" | "POST";
}

const FAIL_STATUSES = new Set([500, 502, 503, 504]);
export function isFailoverStatus(status: number): boolean {
  return FAIL_STATUSES.has(status);
}

let preferredMountMemory: string | null = null;
let mountOrderMemory: string[] | null = null;

function readStorage(key: string): string | null {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // storage unavailable - keep in-memory state
  }
}

function normalizeOrder(order: string[]): string[] {
  const known = new Set(MOUNTS.map((m) => m.mountId));
  const out: string[] = [];
  for (const id of order) {
    if (known.has(id) && !out.includes(id)) out.push(id);
  }
  for (const m of MOUNTS) {
    if (!out.includes(m.mountId)) out.push(m.mountId);
  }
  return out;
}

/** Read the user's preferred mount id from localStorage (never throws). */
export function getPreferredMount(): string | null {
  return readStorage(PREF_KEY) ?? preferredMountMemory;
}

/** Persist the user's preferred mount id ("auto" clears it). */
export function setPreferredMount(id: string | "auto"): void {
  preferredMountMemory = id === "auto" ? null : id;
  writeStorage(PREF_KEY, preferredMountMemory);
}

/** User-defined mount priority order (full list of mount ids). */
export function getMountOrder(): string[] {
  const raw = readStorage(ORDER_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return normalizeOrder(parsed.filter((x): x is string => typeof x === "string"));
    } catch {
      // fall through
    }
  }
  if (mountOrderMemory) return normalizeOrder(mountOrderMemory);
  return MOUNTS.map((m) => m.mountId);
}

/** Persist full mount priority order. Unknown/missing ids are normalized. */
export function setMountOrder(order: string[]): void {
  mountOrderMemory = normalizeOrder(order);
  writeStorage(ORDER_KEY, JSON.stringify(mountOrderMemory));
}

/** Move one mount to the front (convenience for "prefer this server"). */
export function preferMount(id: string): void {
  setPreferredMount(id);
  const order = getMountOrder().filter((x) => x !== id);
  setMountOrder([id, ...order]);
}

export function resetMountOrder(): void {
  mountOrderMemory = null;
  preferredMountMemory = null;
  writeStorage(ORDER_KEY, null);
  writeStorage(PREF_KEY, null);
}

function eligible(mount: MountedApi, op: string, auth: ApiAuth): ApiRoute | null {
  const route = mount.routeFor(op);
  if (!route) return null;
  const routeAuth = route.auth ?? "vtop";
  if (!mount.auth.includes(routeAuth)) return null;
  // The caller's auth gates the mount too: Amaze ID / DPoP ops must never fall
  // through to a host that only speaks VTOP credentials, even when it is first
  // in the priority order.
  if (!mount.auth.includes(auth)) return null;
  return route;
}

function orderedMounts(): MountedApi[] {
  const order = getMountOrder();
  const rank = new Map(order.map((id, i) => [id, i]));
  const preferred = getPreferredMount();
  return [...MOUNTS].sort((a, b) => {
    if (preferred) {
      if (a.mountId === preferred && b.mountId !== preferred) return -1;
      if (b.mountId === preferred && a.mountId !== preferred) return 1;
    }
    return (rank.get(a.mountId) ?? 999) - (rank.get(b.mountId) ?? 999);
  });
}

/** Ordered candidates for an operation, filtered for mount + auth fit. */
export function resolveOperation(op: string, auth: ApiAuth = "vtop"): ResolvedRoute[] {
  const out: ResolvedRoute[] = [];
  for (const mount of orderedMounts()) {
    const route = eligible(mount, op, auth);
    if (!route) continue;
    out.push({
      mount,
      route,
      url: `${mount.baseUrl}${route.path}`,
      method: route.method ?? "POST",
    });
  }
  return out;
}

/** Single best mount for an operation (diagnostics / tests). */
export function resolveOperationOne(op: string, auth: ApiAuth = "vtop"): ResolvedRoute | null {
  return resolveOperation(op, auth)[0] ?? null;
}

/** Diagnostics: which mounts would be tried, in order. */
export function explainOperation(op: string, auth: ApiAuth = "vtop") {
  return resolveOperation(op, auth).map((r) => ({
    mount: r.mount.mountId,
    name: r.mount.name,
    method: r.method,
    path: r.route.path,
    url: r.url,
  }));
}

/** Mount list for UIs — name/order/baseUrl, only enabled mounts. */
/** Mount list for UIs - name/order/baseUrl, only enabled mounts. */
export function listMounts() {
  return orderedMounts().map((m) => ({ id: m.mountId, lib: m.id, name: m.name, baseUrl: m.baseUrl, title: m.title }));
}

/** Does the named mount serve `op` for `auth`? Used by pickers to hide irrelevant mounts. */
export function mountServes(mountId: string, op: string, auth: ApiAuth = "vtop"): boolean {
  const m = MOUNTS.find((x) => x.mountId === mountId);
  if (!m) return false;
  return eligible(m, op, auth) !== null;
}
