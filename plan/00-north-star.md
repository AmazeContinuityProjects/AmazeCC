# 00 — North Star

## Vision

Transform AmazeCC into a fully composable, modular, extensible UI/UX platform.

The goal is **not** a design-system switcher or a bundle of hardcoded themes. The goal is a **Composable UI/UX Engine** that decouples application functionality from:

- visual presentation
- component implementations
- primitive providers
- layouts
- interaction patterns

Users must be able to independently select, customize, and combine:

- design systems
- primitive providers
- component implementations
- component variants
- UX patterns
- layout systems
- themes / appearance modes
- typography and spacing systems
- motion and interaction systems

The engine must dynamically compose these configurations into a coherent application experience.

## Core architectural principle

**The application should not depend on any particular design system, primitive library, component collection, or UX implementation.**

Adding new experiences must be straightforward, modular, and must not require rewriting existing application screens or modifying engine core.

## The Four Core Composition Dimensions

1. **Design Systems** — visual identity (tokens, palettes, typography, radii, shadows, spacing, surfaces, defaults, compatibility).
2. **Primitive Providers** — underlying UI primitives (Radix/Base UI/AmazeCC custom/etc.), normalized behind AmazeCC contracts.
3. **Component Implementations & Variants** — interchangeable implementations/variants per component (buttons/cards/dialogs/inputs/sidebar/tables/etc.).
4. **UX Patterns** — navigation, layout, interaction, feedback, search, command/menu/dialog behaviors; reusable across screens.

## Independent composition (critical)

Engine must support configuration at:

- global
- design-system
- screen
- individual component

A screen must NOT be restricted to the primitive provider selected by its design system. Individual components within the same screen must be independently configurable (e.g. Radix dialogs + Base UI dropdowns + custom buttons + separate table implementation) without inconsistency or broken interactions.

### Configuration inheritance/resolution

Deterministic hierarchy (most specific valid wins):

1. Global defaults
2. Design-system defaults
3. Screen-level overrides
4. Individual component overrides

Rules:

- changing global DS must not erase intentional screen/component overrides
- missing variants use predictable fallbacks
- unsupported combinations detected
- incompatible overrides must not silently break rendering
- users can reset individual overrides
- inheritance is inspectable and testable
- resolver can explain where a config came from and why

## Extensibility (first-class)

Adding a module should ideally require only: create module → define metadata/contracts → register capabilities → provide implementation → define compatibility → add tests.
Must NOT require editing every screen, adding scattered conditionals, modifying unrelated DSes, rewriting business logic, or changing engine core for every new module.

## Ultimate acceptance test

After initial implementation, introduce a completely new design system, a new primitive provider, and a new UX pattern. Register them via extension mechanisms. Then:

- select new DS globally
- use different primitive provider on one screen
- override a component on another screen
- mix compatible providers within a single screen
- change theme
- switch back to original DS

All must work without rewriting existing app screens, modifying unrelated business logic, or adding DS-specific conditionals into shared components. If not achievable, the engine is not sufficiently composable.
