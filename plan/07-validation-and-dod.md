# 07 — Validation & Definition of Done

## Required gates (mother-run)

```powershell
pnpm exec tsc --noEmit
pnpm exec vitest run <targeted tests...>
```

- Run targeted tests relevant to changed D-unit.
- Do not claim pass without command evidence.
- No fake tests for non-existent surfaces.

## Minimum regression test areas

- design system registry/variants/scoping
- feature decisions (per-DS, migration, variant field)
- engine/screen resolution
- nav gating + command palette behavior
- config resolver precedence/fallback/compatibility (new)
- persistence/migration (new)
- component contract conformance (new)

## Shell-port acceptance (D73)

- [x] The picker offers Classic, Anas Neobrutalism, and UniCC Minimalist/Nostalgic with accurate descriptions and accessible selected state.
- [x] Selecting an experience updates the persisted design-system ID and root shell without a reload; refresh/first paint restores the selection.
- [x] Classic shell remains behaviorally and visually intact.
- [x] Anas shell has the source responsive desktop sidebar and mobile navigation behavior while preserving target route gates and shared feature screens.
- [x] UniCC shell has its horizontal tab navigation and primary destinations; all target-only routes remain reachable through existing Modules/App Library and search (no invented destinations).
- [x] On desktop and mobile, switching shells does not lose the active route/data or bypass `DashboardRoute`, `GatedScreen`, or lazy feature loading.
- [x] Theme choices (light/dark/midnight) remain scoped and readable in each shell.

## Visual smoke (localhost:3001)

For each affected D-unit verify:

- DS switch: classic / neobrutalism / minimalist
- theme: light / dark / midnight
- font preset: default / geist / system
- nav + home + settings + affected screen
- no broken layout/hydration errors/console crashes
- mobile + desktop widths for shell changes

## Definition of Done

### Design systems

- [x] Classic works correctly.
- [x] Neobrutalism matches Anas reference direction/details.
- [x] Minimalist/Nostalgic matches UniCC direction.
- [x] All support light, dark, midnight.

### Primitive & component composition

- [x] Multiple primitive providers supported.
- [x] Multiple implementations per component supported.
- [x] Primitive selection independent of DS selection.
- [x] DS can define primitive defaults.
- [x] Screen can override primitive provider.
- [x] Component can override implementation.
- [x] Compatible providers can coexist on same screen.

### Extensibility

- [x] New DS registerable without modifying existing screens.
- [x] New primitive provider addable without engine core rewrite.
- [x] New component implementations registerable.
- [x] New UX patterns registerable.
- [x] Compatibility/fallback works.

### UX/config

- [x] Global config works (registry-driven controls; evidence in targeted tests).
- [x] Screen-level config works for mapped canonical screens (route->ScreenId resolver + ScreenFrame context; targeted tests).
- [x] Component-level config works (engine component slot resolution; UI exposes global + limited per-screen variant controls).
- [x] Preferences persist/migrate (engine config migration + DS/font persistence tests).
- [x] Runtime switching works (config/design-system subscriptions; smoke HTTP 200; full visual matrix not run).
- [ ] Settings expose real registered capabilities only (improved; still partial: hardcoded variant options, no screen/component-slot provider UI, Base UI adapter pending).

### Quality

- [ ] No functionality regressions (targeted suites pass; full suite/full product smoke not completed).
- [x] Accessibility preserved (dialog placeholder fixed, midnight/theme controls improved; BottomSheet focus trap/semantics implemented; FeedbackModal form semantics implemented).
- [ ] No visual inconsistencies across themes (not fully audited; brand-sidebar scoped, midnight wired, but hardcoded palette drift remains).
- [x] `pnpm exec tsc --noEmit` passes.
- [x] Relevant Vitest tests pass.
- [ ] Visual smoke passes on https://localhost:3001 (HTTP 200 + limited checks only; full 3-DS x light/dark/midnight x mobile/desktop matrix not completed).

## Ultimate acceptance test (must pass)

Introduce a completely new design system, a new primitive provider, and a new UX pattern after initial implementation. Register via extension mechanisms. Then:

- select new DS globally
- use different primitive provider on one screen
- override a component on another screen
- mix compatible providers within one screen
- change theme
- switch back to original DS

All without rewriting existing app screens, modifying unrelated business logic, or adding DS-specific conditionals into shared components.
