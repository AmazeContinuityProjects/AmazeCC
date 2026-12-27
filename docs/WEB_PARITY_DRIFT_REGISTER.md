# UI/UX Composites Drift Register (Swarm)

Mother-owned register. One D per worker. No worker builds/commits. Mother runs gates.

## Gates (mother only)

- `pnpm exec tsc --noEmit`
- `pnpm run lint`
- `pnpm exec vitest run src/__tests__/mobileGlobalCss.test.ts src/__tests__/uiTokens-layout.test.ts src/__tests__/zinc-palette-binding.test.ts`

## Batch 1 (done)

- **D1 (HIGH, DONE)** Port the redesign token layer: create `src/app/brand.css` (copy verbatim from the `AmaenCC-redesign` checkout) and update `src/app/globals.css` to import `./brand.css` and drop the `--font-outfit` / `--font-mono` duplicates from its `@theme` block.
  - Owner: worker-d1
  - Files: `src/app/brand.css` (new), `src/app/globals.css`
  - Expectation: `brand.css` copied verbatim from the redesign; `globals.css` imports `./brand.css`; `--font-outfit` / `--font-mono` removed from the `@theme` block in `globals.css`. Off-scale alias blocks are intentionally NOT added (src/**tests**/mobileGlobalCss.test.ts forbids them in this repo).
  - Status: DONE (worker; Critic PASS after remediation; gate green: `pnpm exec tsc --noEmit` exit 0; `pnpm run lint` 0 errors / 1534 pre-existing warnings; vitest: mobileGlobalCss 7 passed, uiTokens-layout 6 passed, zinc-palette-binding 39 passed; `src/app/brand.css` byte-parity with the redesign: SHA256 `CF359D972C3D8CF7511FD26FE378B66FEF9461378E54501089A20BEA55E007EC`; remediation applied: surviving `:root`/`.dark` `--border-muted`/`--border-strong` override blocks removed from `globals.css`, and the `@layer base` heading rule narrowed to `h4,h5,h6 { font-family: var(--font-sans); }`)
- **D2 (MED, DONE)** `badge.tsx` destructive variant.
  - Owner: worker-d2
  - Files: `src/components/ui/badge.tsx`
  - Expectation: destructive variant class names updated to `bg-coral text-danger-foreground`; other variants unchanged; no API change.
  - Status: DONE (worker; Critic PASS; gate green)
- **D3 (MED, DONE)** `button.tsx` destructive variant.
  - Owner: worker-d3
  - Files: `src/components/ui/button.tsx`
  - Expectation: destructive variant class names updated to `bg-coral text-danger-foreground hover:bg-danger-surface focus-visible:ring-coral`; other variants unchanged; no API change.
  - Status: DONE (worker; Critic PASS; gate green)
