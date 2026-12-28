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

- [ ] Multiple primitive providers supported.
- [ ] Multiple implementations per component supported.
- [ ] Primitive selection independent of DS selection.
- [ ] DS can define primitive defaults.
- [ ] Screen can override primitive provider.
- [ ] Component can override implementation.
- [ ] Compatible providers can coexist on same screen.

### Extensibility

- [ ] New DS registerable without modifying existing screens.
- [ ] New primitive provider addable without engine core rewrite.
- [ ] New component implementations registerable.
- [ ] New UX patterns registerable.
- [ ] Compatibility/fallback works.

### UX/config

- [ ] Global config works.
- [ ] Screen-level config works.
- [ ] Component-level config works.
- [ ] Preferences persist/migrate.
- [ ] Runtime switching works.
- [ ] Settings expose real registered capabilities only.

### Quality

- [ ] No functionality regressions.
- [ ] Accessibility preserved.
- [ ] No visual inconsistencies across themes.
- [ ] `pnpm exec tsc --noEmit` passes.
- [ ] Relevant Vitest tests pass.
- [ ] Visual smoke passes on https://localhost:3001.

## Ultimate acceptance test (must pass)

Introduce a completely new design system, a new primitive provider, and a new UX pattern after initial implementation. Register via extension mechanisms. Then:

- select new DS globally
- use different primitive provider on one screen
- override a component on another screen
- mix compatible providers within one screen
- change theme
- switch back to original DS

All without rewriting existing app screens, modifying unrelated business logic, or adding DS-specific conditionals into shared components.
