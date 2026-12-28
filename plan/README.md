# AmazeCC Composable UI/UX Engine — Plan (North Star)

This folder is the **only planning source** for the AmazeCC composable UI/UX engine work on branch `ui-ux-composables`.

## Read order

1. [`00-north-star.md`](./00-north-star.md) — vision, non-negotiables, ultimate acceptance test.
2. [`01-ground-truth.md`](./01-ground-truth.md) — workspace, reference repos, current implemented state, known gaps.
3. [`02-architecture.md`](./02-architecture.md) — engine architecture, contracts, resolver, registry, compatibility.
4. [`03-design-systems.md`](./03-design-systems.md) — Classic / Neobrutalism / Minimalist(Nostalgic) scope and token rules.
5. [`04-primitives-components-ux.md`](./04-primitives-components-ux.md) — primitive providers, component implementations, UX patterns, composition rules.
6. [`05-settings-and-config.md`](./05-settings-and-config.md) — Design & UX settings, persistence, preview/reset.
7. [`06-execution-plan.md`](./06-execution-plan.md) — phased execution (P0-P6) mapped to D-units/gates.
8. [`07-validation-and-dod.md`](./07-validation-and-dod.md) — validation gates, smoke checks, definition of done.

## Core principle

**Build a Composable UI/UX Engine, not a theme switcher.** The app must not depend on a particular design system, primitive library, component collection, or UX implementation. Adding/replacing/combining/switching experiences must be an extension task, not an application rewrite.

## Current execution directive

- Work in `C:\Users\sugee\Github\AmazeContinuityProjects\AmaenCC-ui-ux` on `ui-ux-composables`.
- Keep frontend on `https://localhost:3001` (API on `3000`).
- Preserve unrelated/original repo changes.
- Swarm discipline: D-workers per unit, mother runs gates, council-chairman audits meaningful D's, remediate before commit, update register/board.
- No fake gates, no guessed mappings/surfaces, no invented functionality.
