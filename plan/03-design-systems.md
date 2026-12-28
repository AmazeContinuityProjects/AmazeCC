# 03 — Design Systems (Classic / Neobrutalism / Minimalist-Nostalgic)

## Required systems

| ID             | Label                  | Reference                     | Intent                                                                                                 |
| -------------- | ---------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| `classic`      | Classic                | existing AmazeCC              | stable/original AmazeCC look; must remain intact                                                       |
| `neobrutalism` | Neobrutalism           | Anas `amazecc` `entry-polish` | Friendly Brutalist reference; tokens/spacing/radius/surfaces/components must match reference direction |
| `minimalist`   | Minimalist / Nostalgic | `../UniCC` original           | clean/simple nostalgic UniCC look (shadcn/oklch feel), minimal surfaces                                |

> Naming note: UI label should communicate "Minimalist / Nostalgic (UniCC)" while ID remains stable (`minimalist` unless existing constraints require aliasing; support discovery/migration safely).

## Per-DS definition (required)

Each DS module must define:

- token set (colors/surfaces/text/borders/shadows/radii/spacing/motion hooks)
- light/dark/midnight behavior (or explicit mapping)
- typography defaults (compatible with font preset system)
- primitive/component default preferences
- component variant support
- theme compatibility/capabilities

## Token scoping rules

- Tokens split per DS. No neobrutalism-only token leakage into classic/minimalist.
- Use root attributes: `data-design-system`, `data-theme`/class (`dark`/`night`/midnight mapping), `data-font-preset`, density/motion attrs as added.
- Prefer semantic tokens (`--surface`, `--text-*`, `--border-*`, `--primary`, etc.) over hardcoded component colors.
- Hardcoded colors allowed only when justified and DS-safe.

## DS-specific guidance

### Classic

- Preserve current look/behavior.
- Dark mode must be fully tokenized/readable.
- Flat/glassmorphism-leaning; not brutalist.

### Neobrutalism (Anas reference)

- Source of truth: inspect `C:\Users\sugee\Github\AnasAfreen123\amazecc` before porting.
- Port tokens, rounding, padding, borders, shadows, surface treatments, component details per surface.
- Keep existing DS gating/feature logic in AmazeCC branch.
- Do not blindly copy files that depend on reference-only modules.

### Minimalist / Nostalgic (UniCC reference)

- Source of truth: inspect `../UniCC/src/app/globals.css`, layout/fonts, components/ui patterns.
- Reproduce visual language: clean minimal surfaces, oklch neutral palette, simple radius, restrained shadows, light/dark/midnight.
- Map midnight support cleanly into AmazeCC theme model (supports `dark` + `night` today; ensure midnight equivalent works).
- Must be a real selectable DS with per-DS feature decisions and settings visibility.

## Dark mode requirement

- All 3 DSes support light + dark + midnight (or explicit equivalent) with readable contrast.
- Theme switching must not break primitives/components.
- Per-DS token blocks required where values differ.

## Validation for each DS

- switch DS in settings
- verify home, nav, settings, dashboard key surfaces
- verify light/dark/midnight
- verify font preset interaction
- verify no classic regression when neobrutalism/minimalist active
