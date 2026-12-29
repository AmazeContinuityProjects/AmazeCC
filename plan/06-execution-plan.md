# 06 — Execution Plan (Phased)

## Working rules

- Work only in `C:\Users\sugee\Github\AmazeContinuityProjects\AmaenCC-ui-ux` (`ui-ux-composables`).
- Preserve unrelated changes.
- Substantive work uses D-units: worker(s) implement → mother runs gates → council-chairman audit → remediate if FAIL → commit → update `docs/WEB_PARITY_DRIFT_REGISTER.md` + `docs/SWARM_BOARD.md`.
- No fake gates, no guessed mappings/surfaces, no invented functionality.

## P0 — Audit and engine architecture foundation

**Goal:** make composability real before more visual porting.

- [ ] Audit current `src/lib/designSystem/*`, nav gating, settings, screen wiring.
- [ ] Define contracts/types for DS/provider/component/UX/config/resolver.
- [ ] Implement registry + deterministic resolver + compatibility checks (pure, tested).
- [ ] Add config schema + migration from existing keys.
- [ ] Keep backward compatibility with current DS/feature decision APIs.
- [ ] Tests: resolver precedence, fallback, migration, registry capabilities.

## P1 — Minimalist / Nostalgic DS (UniCC)

**Goal:** 3rd real selectable DS.

- [ ] Inspect UniCC tokens/layout/components/themes (`../UniCC`).
- [ ] Add `minimalist` DS module (tokens light/dark/midnight, variants, metadata).
- [ ] Wire DS registry/settings selection/early-apply.
- [ ] Ensure per-DS feature decisions work for minimalist.
- [ ] Map midnight theme support (`night`/`midnight`) consistently.
- [ ] Smoke: home/settings/nav/dashboard in light/dark/midnight.
- [ ] Tests: registry, DS scoping, feature decisions, settings DS options.

## P2 — Neobrutalism parity (Anas reference)

**Goal:** match Anas reference without breaking gating.

- [ ] Diff reference vs current per surface (shared primitives, nav/app library, SimplifiedMobileHome, dashboard routes/subpages).
- [ ] Port in priority order: shared primitives → nav/app library → home → dashboard subpages.
- [ ] Preserve GatedScreen/useResolvedScreen/feature gates/nav gating.
- [ ] Tokenize hardcoded colors where needed per DS.
- [ ] Visual smoke vs reference on localhost:3001.

## D73 — Three complete shell experiences (current active port)

**Goal:** make the existing design-system picker select a complete shell, not just token styling, while keeping target screens/routing/data shared.

- Classic -> preserve the current AmazeCC shell and its route reachability.
- Neobrutalism -> adapt the current Anas shell: responsive collapsible desktop sidebar, floating mobile navigation, dashboard frame and home/header composition.
- Minimalist -> port UniCC's horizontal primary tabs, understated dashboard frame/stats treatment and safe mobile navigation behavior; keep every AmazeCC-only destination reachable through the existing Modules/App Library and search rather than silently dropping routes.
- Use existing global design-system persistence as the choice; no duplicate shell preference key.
- Preserve `DashboardRoute`, `GatedScreen`, navigation registry/feature gates, shared screen state and lazy feature imports.
- Fix root early-apply for all 3 IDs/config fallback; add shell registry, responsive renderer, accessible picker, and tests for mapping/gates/reachability.
- Mother gates: typecheck, shell/registry and nav-gating tests, plus desktop/mobile smoke on localhost:3001. Capture actual active layouts for all 3 experiences before marking shell parity complete.

## P3 — Primitive & component composition

**Goal:** independent provider/component selection.

- [x] Introduce AmazeCC normalized contracts for existing primitives (button/badge/card/dialog/sheet/input/select/tabs/etc.).
- [x] Wrap current implementations as providers/components (amazecc/classic/neobrutalism/minimalist).
- [ ] Add provider registration and lazy loading. (Provider registration done with honest capabilities; lazy provider loading remains open while Base UI adapter is pending.)
- [x] Add screen/component override resolution.
- [x] Demonstrate mixed-provider screen safely.
- [x] Tests: contract conformance, resolver, compatibility, no eager bundle blowup.

## P4 — UX pattern composition

- [x] Register nav/sidebar/mobile nav/dialog/feedback patterns.
- [x] Make sidebar style / layout patterns real and switchable (registry + resolver + nav/dialog/feedback consumption).
- [x] Allow per-screen UX pattern override (engine screen ux + canonical route->screen mapping).
- [x] Preserve a11y/keyboard/focus (dialog placeholder fixed; BottomSheet focus trap/semantics implemented).
- [x] FeedbackModal form labels/radiogroup/selected-state semantics implemented (P6-7 High).
- [ ] FeedbackModal form labels/radiogroup/selected-state semantics still pending (P6-7).

## P5 — Settings experience

- [x] Expand Design & UX into structured subpages/sections (existing section expanded with engine controls).
- [ ] Expose real registered capabilities only (improved; still partial).
- [x] Add screen-specific config UI.
- [x] Add reset/preview/source indicators.
- [x] Persist/migrate new config.

## P6 — Full audit

- [ ] Screen/subpage audit across all 3 DSes and themes.
- [ ] Verify no regressions in functionality.
- [ ] Run gates + targeted tests + visual smoke.
- [ ] Final council audit.

## Immediate next D-units (recommended)

- **D67 (plan/docs):** create this plan folder north star (this task).
- **D68 (engine core):** config schema + resolver + registry contracts + tests (no UI breakage).
- **D69 (DS):** add `minimalist` DS tokens/registry/settings/midnight mapping + tests.
- **D70 (shell parity):** port Anas nav/app-library shell styling into DS-gated components.
- **D71 (home parity):** port SimplifiedMobileHome surface styling with existing gates preserved.
- **D72 (settings):** structured Design & UX subpages for DS/variants/screen config.

## Notes on risky areas

- Reference component copies may import unavailable modules; always merge manually.
- `globals.css` currently reference-ported (shared); prefer DS-safe scoping for future changes.
- Nav/command mapping ambiguities (`profile`, club events/registration) require confirmation/evidence.
