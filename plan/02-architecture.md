# 02 — Engine Architecture (Target)

## Goal

A modular Composable UI/UX Engine with stable contracts and deterministic resolution. Adapt to existing implementation; do not blindly restructure.

## Suggested module layout (target)

```
src/lib/ui-engine/
  core/
    registry/        # register/discover DS, primitives, components, UX patterns, themes
    resolver/        # deterministic config resolution + explanation
    composition/     # compose resolved config into renderable bindings
    runtime/         # apply DS/theme/font/density/motion at runtime
    compatibility/   # capability checks, fallback rules, validation
    contracts/       # normalized interfaces/types
  design-systems/    # classic / neobrutalism / minimalist modules
  primitives/        # radix / base-ui / amazecc adapters
  components/        # buttons/cards/dialogs/... implementations registered per contract
  ux-patterns/       # navigation/layout/interaction/feedback
  themes/            # light/dark/midnight
  configuration/     # global + ds + screen + component preferences
  settings/          # settings schema generated from registry
```

## Core contracts (must be explicit)

- **DesignSystemModule**: id, label, tokens, theme support, typography/radius/shadow/spacing/motion defaults, preferred primitives/components/UX patterns, capability metadata.
- **PrimitiveProviderModule**: id, label, supported component contracts, capabilities, adapter factory/loaders.
- **ComponentImplementation**: id, contract id, provider id (if any), variant ids, capability metadata, compatibility constraints, lazy loader/render adapter.
- **UXPatternModule**: id, kind (navigation/layout/interaction/feedback/search/dialog/etc.), supported slots/screens, config schema.
- **ThemeModule**: id, label, token overrides/compatibility.
- **Config schema**: global, per-DS, per-screen, per-component override records.

## Resolver (critical)

Inputs: global config, active DS, screen id, component/slot id, registries.
Output: resolved implementation + variant + provider + theme tokens + source/explanation.

Resolution order:

1. component override
2. screen override
3. design-system default
4. global default
5. compatibility fallback (deterministic)

Resolver must return/expose:

- selected value
- source level
- fallback reason (if any)
- compatibility warnings (dev/test-visible)

## Compatibility

- Capability declarations per provider/component/pattern.
- Validation before applying overrides.
- No silent incompatible render.
- Safe fallback to compatible implementation.
- Mixed-provider screen supported when contracts are compatible.

## Normalized component contracts

Screens consume AmazeCC contracts (e.g. `Button`, `Dialog`, `Select`, `Sheet`, `Tabs`, `Input`, `Switch`, `DropdownMenu`, `Tooltip`, `Popover`, `Table`, `CommandPalette`). Contracts must preserve:

- functionality, events, controlled/uncontrolled behavior as applicable
- accessibility/ARIA, keyboard nav, focus management
- loading/disabled/error/validation states

Do not over-abstract away required capability; use capability flags/adapters.

## Runtime/performance

- Lazy-load provider/component implementations where practical.
- Avoid loading all provider bundles up front.
- Apply DS/theme/font/density/motion via root attributes + scoped tokens.
- Runtime switching without full reload.

## Migration strategy (from current state)

- Keep existing `src/lib/designSystem/*` working; evolve it into/behind the engine core.
- Introduce contracts/resolver/registry incrementally.
- First migrate primitives already abstracted (badge/button/...) then expand.
- Preserve existing `GatedScreen`/screen defs/nav gating behavior.
- Add adapter layer so current screens don’t import Radix/Base directly.
