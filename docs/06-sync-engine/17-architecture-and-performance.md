---
title: "Sync Engine Architecture and Performance Plan"
description: "Current AmazeCC sync flow across the web app, legacy API, Worker API, Amaze ID, endpoint routing, and storage."
---

# Sync Engine Architecture and Performance Plan

This is the source map and migration plan for the cross-repository sync work. It was written
before implementation so the migration can keep current request and persistence behavior.

## Repositories and responsibilities

| System             | Responsibility                                                                                                                       | Relevant implementation                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| AmazeCC web        | Sync modes, operation registry, session management, endpoint selection, response translation, browser cache, and UI publication      | `src/lib/sync-engine/`, `src/lib/apis/`, `src/lib/storage.ts`             |
| `amazecc-api`      | Legacy Next.js API, VTOP scraping, PostgreSQL data, B2/S3 paper objects                                                              | `src/app/api/`, `src/lib/db.ts`, `src/lib/clients/s3.ts`                  |
| `amazecc-api-hono` | Worker API, `/api/remote/*` scrapers, `/api/services/*`, D1 data, queue-backed ingestion, R2/S3 paper objects                        | `src/app.ts`, `src/routes/`, `src/lib/syncQueue.ts`, `src/lib/storage.ts` |
| Amaze ID           | OIDC identity and access tokens. AmazeCC stores the DPoP key in IndexedDB and uses DPoP-bound tokens for protected Worker endpoints. | AmazeCC `src/lib/oauth2.ts`, `src/lib/dpop.ts`; Hono `src/lib/amazeId.ts` |
| UniCC              | Third-party VTOP fallback for an explicit route allowlist                                                                            | AmazeCC `src/lib/apis/unicc.ts`, `src/lib/unicc-fallback.ts`              |

The checked-out repositories are `AmazeCC`, `amazecc-api`, and `amazecc-api-hono`. UniCC and
the Amaze ID identity-provider repository are external dependencies; their contracts are
read-only from this workspace. Backend persistence remains owned by each API.

## Current request and data flow

```mermaid
flowchart LR
  UI[Feature UI] --> INV[SyncEngine / runPageSync]
  INV --> OP[Named operation]
  OP --> REQ[request or apiRequest]
  REQ --> REG[API mount registry or workerBase]
  REG --> LEGACY[amazecc-api]
  REG --> HONO[amazecc-api-hono]
  REG --> UNICC[UniCC allowlist]
  LEGACY --> VTOP[VTOP]
  HONO --> VTOP
  OP --> STORE[typed browser storage]
  OP --> STATE[Jotai state bridge]
  STORE --> UI
  STATE --> UI
```

The app already has named operations, a mount registry, endpoint definitions, typed browser
storage, progress events, and background modes. The pieces are not yet one consistent path.

### Invocation

- Screens use `syncEngine.sync()` for operations, `syncBackground()` for silent backfills,
  `syncSocial()` for Social, and `syncMode()`/`syncAll()` for tiered sync.
- `runPageSync()` owns the visible progress-sheet lifecycle. Before the performance pass it
  probed VTOP before every step except `lms`, including public and EventHub-only operations.
  It now lets the engine and credential manager own authentication and only runs adjacent
  steps concurrently when the caller explicitly gives them the same `parallelGroup`.
- `api()`/`apiRequest()` is also called directly by Social, CabShare, QBank, marks utilities,
  and other features.

### Endpoint resolution and authentication

- `request()` resolves operation names with `src/lib/apis/registry.ts`, then sends each
  candidate through the global `fetch` wrapper. The wrapper also performs host and UniCC
  failover, so an outage can traverse the same endpoint twice.
- `apiRequest()` resolves through `src/lib/workerBase.ts` instead. `fetch-utils.ts` contains
  another set of host and path rules for cache routes, active API URL, Amaze ID routes, and
  UniCC.
- `ApiRoute` declares `mapBody`, `mapResponse`, timeout, and retry settings, but `request()`
  currently ignores the adapter hooks. `apiRequest()` bypasses the endpoint registry.
- VTOP and EventHub sessions are owned by `credential-manager.ts`. Amaze ID tokens and DPoP
  proofs are handled separately by `oauth2.ts`, `dpop.ts`, and host/path checks in
  `fetch-utils.ts`. `ApiAuth` includes `amazeId`, while sync-engine `AuthDomain` does not.

### Data translation and persistence

- `operations.ts` translates responses such as unified grades and FFCS bundles into shapes
  consumed by UI atoms. It writes through the typed `storage` facade and `stateBridge`.
- Operations also access the concrete `storage` singleton directly. Response translation,
  browser persistence, and UI publication therefore have no injectable storage contract.
- These stores have different owners: browser caches use `localStorage`; DPoP keys use
  IndexedDB; the legacy API uses PostgreSQL and B2/S3; Hono uses D1, Cloudflare Queues, and
  R2/S3. The frontend contract concerns canonical payloads and browser persistence, not one
  shared database driver.

### API service contracts

- `amazecc-api` accepts VTOP session fields in JSON bodies, scrapes VTOP in Next.js routes,
  and owns PostgreSQL-backed marks/social data. Attendance performs best-effort marks and
  class ingestion; login starts a daily VTOP-club refresh.
- Hono keeps `/api/<remote-op>` aliases for existing clients and also exposes
  `/api/remote/<remote-op>`. It moves selected service routes under `/api/services/*`, stores
  service data in D1, and queues some attendance ingestion. Its first-party Social, CabShare,
  Profile, and admin routes require Amaze ID; the legacy Next.js Social identity-sync route
  still accepts VTOP credentials directly.
- Hono and the legacy API are not full interchangeable implementations for every operation.
  The resolver must filter by route and auth capability; unsupported routes must not be
  retried through UniCC as if they were transient failures.

## Findings and risks

1. **Two application API resolution paths.** Behavior depends on whether a caller uses
   `request()` or `apiRequest()`.
2. **Duplicated fallback ownership.** The operation request loop and global fetch wrapper both
   fail over. An outage can repeat calls and lengthen the critical path.
3. **Adapter hooks are unused.** Endpoint-specific payload translation can still leak into
   operation code.
4. **Amaze ID auth is implicit.** The public type mentions `amazeId`, but auth attachment
   depends on global URL/path checks.
5. **Sync persistence is coupled to local storage.** Operations use the concrete store, and
   `persist()` accesses it through an untyped dynamic key.
6. **The visible path had avoidable latency.** Monthly/quarterly modes serialized `grades`,
   `all-grades`, and `calendar`; `grades` and `all-grades` call the same `/grades` endpoint
   and share one in-flight request. `runPageSync()` also probed VTOP for public/EventHub work
   and while a VTOP session was still fresh. The first frontend pass removes that extra probe
   and runs the three independent academic-history operations concurrently.
7. **Backend ingestion differs by design.** PostgreSQL and D1 queue ingestion should remain
   inside their APIs. A shared browser engine does not require shared server storage code.

## Proposed contracts

Keep interfaces small and injectable. Endpoint adapters own wire differences; operations see
canonical operation responses; the engine owns scheduling, progress, cancellation, and policy.

```ts
type ApiAuth = "none" | "vtop" | "eventhub" | "amazeId";

interface ApiRoute {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  auth: ApiAuth;
  mapBody?(input: unknown): unknown;
  mapResponse?(raw: unknown): unknown;
  timeoutMs?: number;
}

interface ApiDefinition {
  id: string;
  baseUrl: string;
  routeFor(operation: string): ApiRoute | null;
}

interface SyncStoragePort {
  read<T>(key: SyncDataKey): T | null;
  write<T>(key: SyncDataKey, value: T): void;
  remove(key: SyncDataKey): void;
}

interface SyncInvocation {
  run<T>(operation: string, args?: Record<string, unknown>): Promise<T>;
  runBackground<T>(operation: string, args?: Record<string, unknown>): Promise<T>;
  runPage<T>(options: PageSyncOptions): Promise<T | null>;
}
```

The runtime storage adapter wraps today's typed `storage` facade and preserves its existing
keys and JSON semantics. Amaze ID auth supplies an access token and a per-request DPoP proof;
operation implementations do not handle endpoint credentials. Backend storage stays private
to each API service.

## Migration and performance plan

1. Add contract and scheduler tests for API paths, auth modes, response shapes, sync ordering,
   and the rule that auth/4xx responses never fail over.
2. Route app API calls through one endpoint transport. Keep `apiRequest()` and current
   `syncEngine` methods as compatibility facades. Apply endpoint body/response adapters and
   give one layer ownership of retries and failover.
3. Add a narrow sync-storage port with a production adapter around `storage`. Preserve current
   local-storage keys and atom publication behavior.
4. Retain serial ordering for dependent steps. Declare safe parallel groups for built-in
   monthly/quarterly operations and page flows; parallel `grades` and `all-grades` can share
   one in-flight request. Keep background concurrency and fire-and-forget policy unchanged.
5. Skip VTOP health checks for non-VTOP operations and fresh sessions. Let the credential
   manager perform the one required session refresh for a VTOP operation.
6. Validate resolver and transport behavior for legacy, Hono, cache, and UniCC. Amaze ID
   routes must resolve only to a mount that supports Amaze ID. Add a future endpoint with an
   adapter, a mount declaration, and these contract tests; do not edit the engine.
7. Keep backend route payloads stable. Change `amazecc-api` or Hono only if parity tests show
   an actual server contract change is required.

## Endpoint onboarding

The frontend endpoint contract is `ApiDefinition` in `src/lib/apis/types.ts`. A new
implementation belongs in its own `src/lib/apis/<endpoint>.ts` file and owns its route paths,
auth modes, and any wire-format adaptation. To make it selectable:

1. Export an `ApiDefinition` adapter from that file.
2. Register the adapter in the endpoint catalog in `src/lib/apis/registry.ts` and declare its
   mount in `src/lib/apis/spec.json` (or the `NEXT_PUBLIC_API_MOUNTS` configuration).
3. Add registry contract tests for route support, auth mode, preference ordering, and fallback.

Operations continue to use operation names and canonical response shapes; endpoint paths stay
inside adapters. Amaze ID routes declare `auth: "amazeId"` and are served only by a mount that
supports that auth mode. The `SyncStoragePort` above is the migration target; the current
operations still use the compatibility `storage` facade and `stateBridge` directly.

## First frontend performance pass

On `refactor/modular-sync-engine`, the visible page runner no longer sends a standalone VTOP
health request before syncing. VTOP session refresh remains single-flight inside the credential
manager when the current session is stale. `PageSyncStep.parallelGroup` and the matching
`SyncModeStep.parallelGroup` opt only known-independent work into concurrency; ungrouped steps
keep their original sequential behavior. The academic history group is shared by monthly and
quarterly sync, and the curriculum integration screen now fetches curriculum and grade history
together. Session closure still waits for every operation in a page group to settle.

## Compatibility and rollout

- Keep operation names, API paths, browser storage keys, progress events, and existing
  `syncEngine`/`api()` imports working during migration.
- Keep UniCC scoped to its route allowlist. It must never become the global host for
  unsupported routes.
- Do not send VTOP credentials to the public cache or an Amaze ID-only route. A 401, 403, or
  404 is a response, not a reason to retry the call through a different identity contract.
- Measure improvements with request-count and concurrency tests, not fixed wall-clock
  assertions that are unstable in CI.
