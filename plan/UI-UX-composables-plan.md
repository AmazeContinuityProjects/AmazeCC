# Plan: UI/UX composable selection system (updated)

## 1. Goal

Two design systems exist in the repo:

- **classic** — the current AmaenCC UI on `main`: flat design + glassmorphism.
- **neobrutalism** — the redesign (PR #314 / `AmazeCC-redesign` checkout): hard shadows, brand colors, "Friendly Brutalist" (see `src/app/brand.css` in the redesign).

We need a single composable layer such that:

- A screen is a **declarative definition** (a `@composable`-style or JSON-ish definition) that names primitives and their variants; the screen is **built from those primitives** (no hand-written per-screen markup).
- Switching design systems is simple: a settings option picks the design system; the primitive variants for that design system are used.
- If there are **extra features** (redesign-only features: App lock, borrowed books, tasks, the status page, games, etc.), they are **available in both** design systems.
- If a feature or the way a component is built from primitives **differs** between designs, the user chooses in settings (a per-feature decision).

## 2. Comparison (summary)

The comparison was done between the current repo (`main`) and the `AmazeCC-redesign` checkout (the PR #314 source).

### 2.1 Basic composables (`src/components/ui/*`)

| File                                                                                                                | Status                    | Notes                                      |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------- | ------------------------------------------ |
| `card.tsx`, `dialog.tsx`, `input.tsx`, `separator.tsx`, `sheet.tsx`, `skeleton.tsx`, `tabs.tsx`, `toggle-group.tsx` | identical (byte-for-byte) | API unchanged                              |
| `badge.tsx`, `button.tsx`                                                                                           | differ                    | only the `destructive` variant class names |

Concrete token renames in the `destructive` variants:

- `badge`: `bg-red-500 text-red-50` → `bg-coral text-danger-foreground`
- `button`: → `bg-coral text-danger-foreground hover:bg-danger-surface focus-visible:ring-coral`

### 2.2 Design token layer

- Current (`src/app/globals.css`): imports `@amazecontinuityprojects/amazeui/tailwind.css`, defines `--font-outfit`/`--font-mono` in `@theme`.
- Redesign: additionally imports `./brand.css`, moves the font definitions to `brand.css`, adds off-scale step aliases (zinc/gray/slate off-scale steps) via `@theme inline`.

### 2.3 Surfaces / features

Redesign-only files: `src/app/status/*`, `AppIconBadge`, `ReminderScheduler`, `FacultyDayView`, `TermCompare`, `BrickBreak`, `GameSheet`, `LandingMotion`, `LegalLayout`, `ExamWeekCard`, `HomeNudge`, `MessToday`, `TimetableExportSheets`, `courseDisplayName`, `OnboardingBackdrop`, `AppLoading`, `BrandLogo`, `CalendarExportNote`, `DebouncedSearchInput`, `ErrorScreen`, `LogoMark`, `NewSemesterWizard`, `PullToRefresh`, `BrandBackButton`, `tasks/*`, `theme/*`, `timetable/WeekView`.

Redesign feature changes: App lock, borrowed books on the Library page, newer reminders (tasks, morning summary, mess menu); fixes for mess timings, exam order, FFCS planner on laptops, skip plan, settings.

Divergence verdict: not a total rewrite — primitive APIs are unchanged; divergence is token-level, feature-level, and file-level.

## 3. Design

### 3.1 One declarative screen format

A screen is a definition (JSON-ish or a `@composable` DSL) that names primitives and their variants, plus the features it includes. Example (JSON-ish):

```json
{
  "id": "home",
  "designs": {
    "classic": { "primitives": ["card", "button", "badge"] },
    "neobrutalism": {
      "primitives": ["card", "button", "badge"],
      "overrides": [{ "primitive": "badge", "variant": "destructive", "classNames": "bg-coral text-danger-foreground" }]
    }
  },
  "features": ["tasks", "status"]
}
```

The engine builds the screen from the definition: it resolves the design system (from settings), applies the primitive variants (falling back to the default when a variant doesn't exist for that design), and instantiates the primitives.

### 3.2 Primitive variants

Each primitive may have variants (e.g., `badge` has `default`/`secondary`/`destructive`/`outline`; the `destructive` variant differs between designs: classic uses red classes, neobrutalism uses coral/danger classes). These variants are data (class name maps), selectable via the design system choice in settings.

### 3.3 Extra features

Redesign-only features are added as separate composables/features that are part of every screen definition that uses them; availability is not tied to the design system.

### 3.4 Per-feature decisions in settings

Where a feature or the way a component is built from primitives differs between designs (e.g., how a modal is built), the settings contain a choice for that feature, letting the user pick the better option.

## 4. Work items (phases)

### Phase 0 — baseline and decisions

- Record the comparison (this plan).
- Decide: adopt the neobrutalism token names as canonical, or keep the classic names and alias them.

### Phase 1 — unify the token layer and define primitive variants as data

- `src/app/globals.css`: import `brand.css` (or port its content), remove the `--font-outfit` / `--font-mono` duplicates, add the off-scale aliases.
- `src/components/ui/badge.tsx` and `button.tsx`: update the `destructive` variant class names to the new token names.
- Record the primitive variants (class name maps) as data, so each design system can select its variant per primitive.

### Phase 2 — declarative screen definitions

- Create a screen registry where each screen is a definition (JSON-ish or a `@composable` DSL) naming primitives and variants.
- Create the engine that builds a screen from its definition (resolve design system → primitives + variants → instantiate).

### Phase 3 — settings: design system, primitive variant options, per-feature decisions

- Settings option to pick the design system (classic | neobrutalism).
- Settings options for primitive variants (per primitive, where they differ).
- Per-feature decisions for features/components that differ between designs.
- Extra features (redesign-only ones) are made available in both design systems.

### Phase 4 — refactor existing screens onto the definitions

- Replace hand-written per-screen markup with the declarative definitions (mechanical, behavior-preserving).

### Phase 5 — verification

- Type check, lint, and the test suite must pass.
- Add tests for the token unification, the primitive variants, and the screen engine.

## 5. Deliverables

- `plan/UI-UX-composables-plan.md` (this file)
- Code changes:
  - `src/app/globals.css` (token layer unification)
  - `src/app/brand.css` (new, ported from the redesign)
  - `src/components/ui/badge.tsx`, `src/components/ui/button.tsx` (destructive variant token names)
  - screen registry + definitions (new, e.g. `src/lib/surfaces/registry.json` or a TS registry)
  - screen engine (new, builds a screen from its definition)
  - settings UI/logic (design system choice, primitive variant options, per-feature decisions)

## 6. Open questions

1. Should the neobrutalism token names (`coral`, `danger-*`) be canonical, or should the classic names be kept with aliases?
2. Where exactly do per-feature decisions live (settings form, a config file)?
3. Should the screen definitions be JSON files, TypeScript modules, or a DSL? (JSON is simplest; TS is more expressive.)

## 7. Discovered constraints (Batch 1/2)

- **Token scoping (D7, PENDING):** `src/app/brand.css` is imported globally from `globals.css` (Batch 1). That means the neobrutalism token layer currently applies unconditionally. Runtime switching between `classic` and `neobrutalism` therefore requires scoping brand.css's `:root`/`.dark`/class overrides behind a root attribute (e.g. `data-design-system="neobrutalism"`), while leaving `@theme` tokens that are harmless/global (like `--color-coral`) available. This is same-file-risk with D1 and must be done carefully with a dedicated gate.
- **Default:** `neobrutalism` is the default design system because the brand token layer is now canonical (D1). Classic remains selectable once D7 lands.
