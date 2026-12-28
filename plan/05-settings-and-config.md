# 05 — Settings & Configuration

## Design & UX settings (dedicated, structured)

Existing page: `src/components/custom/header/ProfilePage.tsx` (`design-ux` section) + section entry in `src/components/custom/header/settings/sections.ts`.

Evolve into generated/registry-driven settings with sections:

1. Design System
2. Primitive Providers
3. Component Implementations
4. UX Patterns
5. Themes & Appearance
6. Typography
7. Layout & Density
8. Motion & Interactions
9. Screen-Specific Configuration
10. Advanced Configuration

## User capabilities

- switch global design system
- select preferred primitive providers
- override component implementations (global/DS/screen/component)
- configure component variants
- configure screen-specific experiences
- enable/disable supported UX features
- reset individual overrides / restore defaults
- preview before apply where practical
- runtime apply without full reload

## Configuration model (target)

```ts
type EngineConfig = {
  global: {
    designSystem: string;
    theme: 'light'|'dark'|'midnight'|'system';
    fontPreset: string;
    density?: string;
    motion?: string;
    radius?: string;
    providers?: Record<ContractId, ProviderId>;
    components?: Record<ComponentSlotId, ImplementationId>;
    ux?: Record<UxSlotId, PatternId>;
  };
  designSystems?: Record<DesignSystemId, Partial<...defaults/overrides>>;
  screens?: Record<ScreenId, Partial<...>>;
  components?: Record<ComponentInstanceId, Partial<...>>;
};
```

## Persistence/migration

- Persist reliably (localStorage today; versioned schema).
- Migrate existing keys:
  - `designSystem`
  - `designSystem.featureDecisions` (per-DS)
  - `designSystem.fontPreset`
- Add versioned config key for new engine config; migrate old keys forward.
- No data loss on upgrade.

## Settings rules

- Generate controls from actual registered capabilities where possible.
- No controls for unsupported/nonexistent functionality.
- Show source/override state (global/DS/screen/component) and allow reset.
- Explain incompatible choices and fallback.

## Current settings already present

- DS selector
- font preset
- component UX variant selector (features with variants)
- per-screen feature decisions per active DS
- appearance/theme controls in Appearance section

## Immediate additions needed

- Minimalist/Nostalgic DS option
- theme/midnight control aligned across DSes
- sidebar/nav/primitive component variant controls grounded in real implementations
- screen-specific config subpages (real, not placeholder)
