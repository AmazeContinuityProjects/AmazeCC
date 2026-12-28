# 01 — Ground Truth (Workspace / References / State)

## Workspace

- Primary worktree: `C:\Users\sugee\Github\AmazeContinuityProjects\AmaenCC-ui-ux`
- Branch: `ui-ux-composables`
- Dev server: `https://localhost:3001` (Next.js 16.4.6, webpack)
- API: port `3000`
- Constraint: keep frontend on 3001 when running dev; do not disturb unrelated/original repo uncommitted changes.

## Reference repositories (inspect before porting; do not assume unchanged)

- **Neobrutalism reference (Anas):** `C:\Users\sugee\Github\AnasAfreen123\amazecc`, branch `entry-polish`, latest known `d596818b` ("Keep badges and buttons in the reading font"). Use for neobrutalism visual language, tokens, spacing/rounding/surfaces, component details.
- **Minimalist / Nostalgic reference (UniCC original):** `C:\Users\sugee\Github\AmazeContinuityProjects\AmaenCC-ui-ux\..\UniCC` (package `unicc` 0.7.0). Uses shadcn/radix + Tailwind v4 oklch tokens, light/dark/midnight (`.midnight`), Geist/Geist Mono/Roboto, simple/minimal UI. Use as source for the 3rd DS.

## Current implemented state (verified baseline)

- **DS foundation (D1-D66 lineage):** registry/runtime (`src/lib/designSystem/registry.ts`), declarative screen definitions + engine (`screens.ts`, `engine.ts`), per-DS feature decisions with migration (`features.ts`), hooks (`useDesignSystem.ts`), `GatedScreen`/`ScreenFrame`, dashboard routes wired through `GatedScreen`, nav/command gating fail-open for unmapped IDs (`src/lib/navigation/navGating.ts`), heavy-mount tests, council-chairman audited commits.
- **Design systems present:** `classic`, `neobrutalism` (default neobrutalism). `data-design-system` applied on `<html>`; early-apply script in `src/app/layout.tsx`.
- **Tokens/styling:**
  - `src/app/brand.css`: neobrutalism token/style layer scoped to `:not([data-design-system="classic"])` (ported from Anas reference) + classic light/dark/night token blocks + font preset overrides.
  - `src/app/globals.css`: ported from Anas reference (semantic-var based).
- **Settings (Design & UX):** separate section/page in `src/components/custom/header/ProfilePage.tsx` + `settings/sections.ts`; DS selector, font preset, component UX variants, per-screen feature decisions (per active DS).
- **Variants/UX controls added:** `sidebar-style` (`rounded`/`modern`) stored per DS; feature decisions support optional `variant`; font preset (`default`/`geist`/`system`) persisted/applied.
- **Fixes done:** AmazeCC logo card styling removed (sidebar/home); classic dark-mode token split added; layout early scripts converted to `next/script` `beforeInteractive`; GuestExperience theme hydration mismatch guarded by mount.
- **Gates:** `pnpm exec tsc --noEmit` pass; targeted vitest pass (6 files, 29 tests: designSystemVariants/features/engine/scoping/hooks + navHidingContract).

## Known gaps / unresolved (must remain honest)

- Neobrutalism parity is **partial**: tokens/globals ported; many Anas component-level screen/surface/subpage styling changes NOT yet merged into DS-gated components (nav/library/home/dashboard surfaces/primitives need per-surface merge preserving gating).
- Minimalist/Nostalgic (UniCC) not integrated as a real DS yet.
- Primitive provider composability is not implemented (no Radix/Base UI/AmazeCC provider contracts/overrides/resolver beyond current DS variant map).
- Screen-level/component-level primitive/provider override system not implemented.
- Club `events`/`registration` have no defensible real surface (no fake gate). Closure recorded in D66.
- Nav/command mapping `profile -> settings` unresolved (needs explicit confirmation). Other unmapped IDs intentionally fail-open.
- App-lock is home-only/local-only.
- Some hardcoded color classes remain in components (tokenization/DS-safety incomplete).
- "Modern sidebar" variant is currently a minimal real toggle (data attr + mobile nav style), not full Anas sidebar parity.

## Non-negotiables from user

- Keep classic intact.
- Keep neobrutalism matching Anas direction/reference.
- Add UniCC as 3rd DS named Minimalist/Nostalgic.
- DS switching + per-component UX variant switching must be real.
- Dark mode compatible per design system.
- No fake gates/mappings/surfaces; no invented functionality.
- Swarm discipline + gates + council audits + register/board updates for substantive work.
