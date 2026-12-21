# Sync Engine Drift Register (Swarm)

Mother-owned register. One D per worker. No worker builds/commits. Mother runs gates.

## Gates (mother only)

- `pnpm exec tsc --noEmit`
- `pnpm exec vitest run src/__tests__/single-sync.test.ts src/__tests__/sync-session.test.ts src/lib/apis/registry.test.ts` (plus any D-specific tests)
- `pnpm run lint` (exit 0)

## Batch 1 (dispatched)

- **D1 (HIGH, open)** `single-sync.ts` abort handling leaks sync session.
  - Owner: worker-d1
  - Files: `src/lib/sync-engine/single-sync.ts`, `src/__tests__/single-sync.test.ts` (only if needed)
  - Expectation: on AbortError, append cancel line, set progress 0, close session (no stuck running session), return null; no fake success. Non-abort behavior unchanged.
  - Status: DONE (worker; Critic PASS; gate green)

- **D4 (MED, open)** request dedupe ignores caller cancellation context.
  - Owner: worker-d4
  - Files: `src/lib/sync-engine/request-layer.ts` (and a focused test if added under `src/__tests__/`)
  - Expectation: shared inflight dedupe must not make a caller ignore its own abort signal; cancellation should be caller-scoped while not breaking shared request efficiency.
  - Status: DONE (worker + mother integration; Critic PASS). Mother restored unified request-layer and kept D4 caller-scoped dedupe wait.

- **D10 (MED, open/verify)** EventHub session not attached on GET/no-body path.
  - Owner: worker-d10
  - Files: `src/lib/sync-engine/index.ts` (eventHubRequest only), `src/__tests__/eventHubRequest.test.ts` (new, focused)
  - Expectation: eventHubRequest always attaches jsessionid for authenticated EventHub calls; GET path must include session (query or equivalent) without breaking POST body contract. No unrelated refactors.
  - Status: DONE (worker; Critic PASS; gate green)

## Batch 2 (dispatched)

- **D3 (MED/HIGH, open)** syncMode background result mutation after return.
  - Owner: worker-d3
  - Files: `src/lib/sync-engine/index.ts` (syncMode only)
  - Expectation: no post-return mutation of caller-visible results/errors when background is not awaited; abort respected before/while bg launch; deterministic results.
  - Status: DISPATCHED

## Batch 2b (dispatched)

- **D2+D5 (MED/HIGH, open)** abort-vs-error progress semantics + session ownership/cancel leaks.
  - Owner: worker-d2d5
  - Files: `src/lib/sync-engine/index.ts`, `src/lib/sync-engine/sync-session.ts` (+ focused tests if needed)
  - Expectation: aborted ops are not recorded as normal failures; session auto-management does not orphan/leak across manual sessions; dismiss/cancel scope is sane; no fake success; preserve existing visible success/error behavior.
  - Status: DONE (worker + mother fix after Critic FAIL). Mother prevented manual-takeover orphan event leaks in sync-session.ts; added regression test. Critic MAJOR resolved; gate green.

## Batch 3 (dispatched)

- **D6 (LOW/MED, open)** incremental page-sync progress.
  - Owner: worker-d6
  - Files: `src/lib/sync-engine/single-sync.ts` (+ test if needed)
  - Expectation: progress advances per completed step/group (not only 0/100); no fake success; abort/error behavior preserved.
  - Status: DONE (worker; Critic PASS; gate green).

- **D9 (MED, open)** explicit registration/factory, remove side-effect import.
  - Owner: worker-d9
  - Files: `src/lib/sync-engine/index.ts`, `src/lib/sync-engine/operation-registry.ts`, `src/lib/sync-engine/operations.ts` (minimal)
  - Expectation: explicit default-op registration/factory; no side-effect `import "./operations"`; keep legacy `syncEngine`/`syncApi` exports working.
  - Status: DONE (worker; Critic PASS with noted compat residual; gate green).

## Batch 4

- **D7 (HIGH, open)** remove remaining legacy transport dead paths / unify transport dependencies.
  - Owner: mother
  - Files: `request-layer.ts`, `fetch-utils.ts`, `workerBase.ts`, `request-layer.test.ts` (+ removed obsolete legacy failover tests)
  - Expectation: request-layer owns timeout+route resolution (no fetch-utils/workerBase dependency for transport core); fetch-utils reduced to compat shim; no behavior regression.
  - Status: DONE (mother). request-layer owns timeout; decoupled from fetch-utils. workerBase uses registry (no fetch-utils). fetch-utils reduced to compat shim. Obsolete global-fetch-failover tests removed (architecture intentionally replaced).

## Backlog

- D8 auth domain boundaries naming (minor)
- D11 raw/blob/text non-ok failover policy (decision needed)
- D5 global session cancel/ownership leaks (sync-session.ts)
- D6 incremental page-sync progress (single-sync.ts)
- D7 remove remaining legacy transport dead paths (fetch-utils/workerBase callers)
- D8 auth domain boundaries naming
- D9 explicit registration/factory (remove side-effect import)
- D11 raw/blob/text non-ok failover policy
