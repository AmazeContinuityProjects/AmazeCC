# 04 — Primitives, Components, and UX Patterns

## 4.1 Primitive providers (first-class)

Support interchangeable primitive providers behind normalized AmazeCC contracts.

Target provider categories:

- **AmazeCC/custom** (existing/internal)
- **Radix** primitives
- **Base UI** primitives
- compatible component collections (e.g. shadcn-style) treated as **component collections built on primitives**, not mislabeled as primitive-equivalent providers

Rules:

- App screens import AmazeCC contracts, never provider-specific APIs.
- Provider modules declare capabilities + supported contracts.
- Missing capability => compatibility fallback or blocked invalid config (never silent broken render).
- Lazy-load provider implementations.

## 4.2 Normalized contracts (initial set)

Buttons, dialogs, dropdowns/select menus, tooltips, popovers, tabs, accordions, command palette, inputs, checkboxes, radio groups, switches, tables, menus, sheets/drawers, badges, cards, separators, skeletons, toggles.

Contract requirements:

- events/state/controlled-uncontrolled (where applicable)
- accessibility/ARIA/keyboard/focus
- disabled/loading/error/validation
- theming/token compatibility

## 4.3 Component implementations & variants

- Multiple implementations per contract (e.g. Button: classic, brutal, minimal; Dialog: radix/base/custom).
- Variants registered declaratively; no scattered DS-specific conditionals in screens.
- Per-DS defaults, overridable per screen/component.
- Variant metadata: id, label, contract, provider, capabilities, preview?

## 4.4 UX patterns

Independent configurable patterns for:

- navigation (sidebar/mobile nav/command/search)
- layout composition
- tabs/subpages
- dialogs/overlays
- feedback/notifications
- data presentation (tables/cards/lists)

Patterns must be reusable across screens and not hardwire business logic.

## 4.5 Composition examples (must be possible)

- Dashboard (Neobrutalism) + Radix dialogs + Base UI dropdowns + custom buttons.
- Timetable (Neobrutalism) + Base UI.
- Profile (Minimalist) + shadcn-based components.
- Settings (Classic) + AmazeCC custom.
- Same screen mixed compatible providers by component.

## 4.6 Current starting point in codebase

- `src/lib/designSystem/variants.ts` has basic badge/button variant maps (classic/neobrutalism) — extend into real contract/component registry.
- `features.ts` supports enable/variant decisions per DS.
- `resolveVariant` exists for primitive variant class lookup — evolve into general resolver.
- DS scoping is via root attributes/CSS variables.

## 4.7 Safety rules

- no silent fallback to broken UI
- explicit capability mismatch handling
- do not load every provider eagerly
- keep accessibility parity across implementations
