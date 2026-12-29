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

## Batch 2 (done)

- **D4 (HIGH, DONE)** Primitive variant data model (per plan 3.2).
  - Owner: worker-d4
  - Files: `src/lib/designSystem/types.ts` (new), `src/lib/designSystem/variants.ts` (new)
  - Expectation: define `DesignSystemId = "classic" | "neobrutalism"`; define a `PrimitiveVariantMap` type keyed by primitive name then variant name -> class string; export `CLASSIC_VARIANTS` and `NEOBRUTALISM_VARIANTS` containing at least the badge and button variant class maps (matching the current canonical values in `src/components/ui/badge.tsx` and `src/components/ui/button.tsx`). For `destructive`: classic = `"bg-red-500 text-red-50"` (badge) / `"bg-red-500 text-red-50 hover:bg-red-500/90 focus-visible:ring-red-500/20"` (button); neobrutalism = the current values (`bg-coral text-danger-foreground` and `bg-coral text-danger-foreground hover:bg-danger-surface focus-visible:ring-coral`). No stubs.
  - Status: DONE (worker; Critic PASS)

- **D5 (HIGH, DONE)** Design system registry + selection module (per plan 3.1/3.4).
  - Owner: worker-d5
  - Files: `src/lib/designSystem/registry.ts` (new), `src/lib/designSystem/index.ts` (new)
  - Expectation: export `DESIGN_SYSTEMS` listing both ids with labels; `getDesignSystem()`/`setDesignSystem(id)` persisted to localStorage key `designSystem` (default `neobrutalism` since the token layer is now neobrutalism); `resolveVariant(designSystemId, primitive, variant)` that returns the class string from the variant maps with fallback to the neobrutalism/default map then to empty string. Pure functions, no React dependency. Re-export from index.
  - Status: DONE (worker; Critic PASS)

- **D6 (MED, DONE)** Tests for variant resolution.
  - Owner: worker-d6
  - Files: `src/__tests__/designSystemVariants.test.ts` (new)
  - Expectation: tests that `resolveVariant("classic","badge","destructive")` returns the classic red classes, `resolveVariant("neobrutalism","badge","destructive")` returns the neobrutalism classes, same for button, and unknown variant falls back deterministically. No stubs.
  - Status: DONE (worker; Critic PASS; gate green: tsc exit 0; lint 0 errors/1534 warnings; vitest 4 files passed, 59 tests passed incl. 7 new)

- **D7 (HIGH, DONE)** Token-layer scoping so design systems can actually switch at runtime.
  - Owner: mother (same-file risk; mechanical transform + manual verify)
  - Files: `src/app/brand.css`, `src/lib/designSystem/registry.ts`, `src/app/layout.tsx`, `src/__tests__/designSystemScoping.test.ts` (new)
  - Expectation: scope the neobrutalism/brand token overrides so they apply when a `data-design-system="neobrutalism"` (or equivalent) attribute is present on the root element, while the classic look remains the default when `data-design-system="classic"`. The selection module (D5) must be able to drive this. No stub; must not break existing styling for the default case. This is required because brand.css is currently imported globally and would override classic unconditionally.
  - Status: DONE (mother; gate green: tsc exit 0; lint 0 errors/1534 warnings; vitest 5 files passed, 63 tests passed incl. designSystemScoping). Notes: brand.css :root/.dark/.dark.night selectors scoped with :not([data-design-system="classic"]); @theme tokens kept global; applyDesignSystem() added and exported; setDesignSystem() applies to DOM; layout.tsx has early bootstrap script. Classic activates by setting data-design-system="classic" on <html>.

- **D8 (HIGH, DONE)** Declarative screen definition registry + engine (plan Phase 2).
  - Owner: mother
  - Files: `src/lib/designSystem/screens.ts` (new), `src/lib/designSystem/engine.ts` (new), `src/lib/designSystem/index.ts` (update exports)
  - Expectation: define a `ScreenDefinition` (id, features[], primitives used, per-design-system overrides). Provide at least home/dashboard/attendance/exams/settings screen definitions as data. `resolveScreen(screenId, designSystemId)` returns the resolved definition (primitives + variant overrides + features) for that design system. Pure data/functions, no React. No stubs.
  - Status: DONE (mother; tsc exit 0). Appearance settings has Design system select wired to listDesignSystems()/setDesignSystem().

- **D9 (MED, DONE)** Settings UI: design system selector (plan Phase 3).
  - Owner: mother
  - Files: `src/components/custom/header/ProfilePage.tsx` (or a small extracted component)
  - Expectation: a visible "Design system" control in Appearance/Theme settings listing classic + neobrutalism from the registry; selecting calls setDesignSystem() and persists. No stub.
  - Status: DONE (mother; tsc exit 0). Appearance settings has Design system select wired to listDesignSystems()/setDesignSystem().

- **D10 (HIGH, DONE)** Per-feature decision mechanism backed by the screen definition (plan Phase 3/4).
  - Owner: mother
  - Files: `src/lib/designSystem/features.ts` (new), `src/lib/designSystem/engine.ts` (enabledFeatures), `src/lib/designSystem/index.ts`, `src/__tests__/designSystemFeatures.test.ts` (new)
  - Expectation: known features/extras (including redesign-only extras: tasks, borrowed-books, app-lock, status-page, games) are declared with defaults and available in both design systems; get/set/isFeatureEnabled persisted to localStorage; resolveScreen() returns enabledFeatures filtered by decisions.
  - Status: DONE (mother; tsc exit 0; vitest 7 files/72 passed including 4 new feature tests).

- **D11 (MED, DONE)** Screen refactor: settings consumes declarative screen definition + per-feature decisions; home wrapped by ScreenFrame.
  - Owner: mother
  - Files: `src/lib/designSystem/useDesignSystem.ts` (new), `src/lib/designSystem/ScreenFrame.tsx` (new), `src/components/custom/header/ProfilePage.tsx`, `src/components/custom/dashboard/DashboardHomeFeature.tsx`
  - Expectation: ProfilePage uses useResolvedScreen(\"settings\") and renders design-system selector / per-feature toggles driven by the resolved definition; DashboardHomeFeature renders inside ScreenFrame(screenId=\"home\") exposing data-screen/data-design-system/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 72 passed). Note: remaining screens still need the same ScreenFrame/resolveScreen refactor (Phase 4 follow-up).

- **D12 (HIGH, DONE)** Attendance screen refactor onto declarative definition + per-screen feature decisions.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardAttendanceFeature.tsx`, `src/components/custom/header/ProfilePage.tsx`, `src/__tests__/designSystemAttendanceScreen.test.ts` (new), `src/lib/designSystem/features.ts` (cached snapshot fix), `src/lib/designSystem/useDesignSystem.ts` (stable server snapshot)
  - Expectation: Attendance screen wrapped in ScreenFrame and uses useResolvedScreen(\"attendance\"); od-tracker/calendar features gated by enabledFeatures with fallback; settings exposes per-screen feature decisions (screen selector + toggles) plus extras (tasks/app-lock/borrowed-books/status-page/games) available in both designs.
  - Status: DONE (mother; tsc exit 0; vitest 8 files/74 passed incl. 2 new attendance-screen tests). Critic (D10-D12): FAIL -> remediated BLOCKER (cached FeatureDecisionMap snapshot in features.ts/useDesignSystem.ts to prevent useSyncExternalStore loop) and MINOR (removed dead attendance tab branch); tsc exit 0; vitest 5 files/22 passed post-remediation.

- **D13 (HIGH, DONE)** Exams screen refactor onto declarative definition.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardAcademicsFeature.tsx`, `src/__tests__/designSystemExamsScreen.test.ts` (new)
  - Expectation: Exams screen wrapped in ScreenFrame and uses useResolvedScreen(\"exams\"); marks/gpa/exam-schedule/grade-calculator gated by enabledFeatures with fallback to overview; per-screen feature decision control covers exams via existing settings selector.
  - Status: DONE (mother; tsc exit 0; vitest 9 files/76 passed incl. 2 new exams tests). Critic PASS (minor: no mounted component render test for gates/effect; disabled subtabs still visible in nav but bounce safely).

- **D14 (HIGH, DONE)** Hostel screen refactor onto declarative definition.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardHostelFeature.tsx`, `src/__tests__/designSystemHostelScreen.test.ts` (new)
  - Expectation: Hostel screen wrapped in ScreenFrame and uses useResolvedScreen(\"hostel\"); mess-menu/laundry/outing gated by enabledFeatures with fallback to overview; per-screen feature decision control covers hostel.
  - Status: DONE (mother; tsc exit 0; vitest 10 files/78 passed). Critic PASS (minor: no mounted component render test; disabled nav entries bounce via effect).

- **D15 (MED, DONE)** Mounted hook test for useFeatureDecisions/useSyncExternalStore (critic MAJOR gap).
  - Owner: mother
  - Files: `src/__tests__/designSystemHooks.test.tsx` (new)
  - Expectation: mounted renderHook confirms stable snapshot (no loop regression) and updates on feature decision change; useResolvedScreen reflects decisions.
  - Status: DONE (mother; tsc exit 0; vitest 1 file/2 tests passed).

- **D16 (MED, DONE)** Clubs/events screen refactor onto declarative definitions.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/designSystemClubsEventsScreen.test.ts` (new)
  - Expectation: events route wrapped in ScreenFrame/useResolvedScreen('events') gated by event-list; clubs route wrapped in ScreenFrame/useResolvedScreen('clubs') gated by club-hub; per-screen decision control covers clubs/events.
  - Status: DONE (mother; tsc exit 0; vitest 12 files/81 passed). Critic PASS (minor: no mounted component render test; disabled route renders empty frame).

- **D17 (HIGH, DONE)** Tasks extra as real working module (both design systems) behind feature flag.
  - Owner: mother
  - Files: `src/components/custom/tasks/TasksPanel.tsx` (new), `src/components/custom/dashboard/DashboardHomeFeature.tsx`, `src/__tests__/tasksPanel.test.tsx` (new)
  - Expectation: real localStorage-backed tasks module (add/toggle/delete) rendered on home when tasks feature enabled; uses semantic tokens compatible with both design systems.
  - Status: DONE (mother; tsc exit 0; vitest 13 files/83 passed). Critic PASS with MAJOR remediated (hydration-safe load via effect; placeholder/color nits fixed).

- **D18 (HIGH, DONE)** Status-page extra as real working module (both design systems) behind feature flag.
  - Owner: mother
  - Files: `src/components/custom/status/StatusPanel.tsx` (new), `src/lib/designSystem/screens.ts`, `src/components/custom/header/ProfilePage.tsx`, `src/__tests__/statusPanel.test.tsx` (new)
  - Expectation: real status panel (design system/network/build/features-enabled) rendered on settings screen when status-page feature enabled; semantic tokens; settings screen definition includes status-page.
  - Status: DONE (mother; tsc exit 0; vitest 14 files/85 passed). Critic PASS (minor: corrupted separator fixed).

- **D19 (HIGH, DONE)** Borrowed-books extra as real working module (both design systems) behind feature flag.
  - Owner: mother
  - Files: `src/components/custom/libraries/BorrowedBooksPanel.tsx` (new), `src/lib/designSystem/screens.ts`, `src/lib/designSystem/features.ts`, `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/borrowedBooksPanel.test.tsx` (new)
  - Expectation: real localStorage-backed borrowed-books module rendered on libraries screen when borrowed-books enabled; libraries screen refactored with ScreenFrame/useResolvedScreen; mounted render test.
  - Status: DONE (mother; tsc exit 0; vitest 15 files/87 passed). Critic PASS (minor: no classic-default gating assertion; toggle/persistence not tested).

- **D20 (HIGH, DONE)** App-lock extra as real feature-flagged module (both design systems) wired to refactored screens.
  - Owner: mother
  - Files: `src/components/custom/security/appLock.ts` (new), `AppLockPanel.tsx` (new), `AppLockGate.tsx` (new), `src/components/custom/dashboard/DashboardHomeFeature.tsx`, `src/components/custom/header/ProfilePage.tsx`, `src/lib/designSystem/screens.ts`, `src/__tests__/appLock.test.tsx` (new)
  - Expectation: local PIN lock module (set/clear/lock/unlock) behind app-lock feature flag (default off); panel in settings, gate on home screen; semantic tokens for both design systems.
  - Status: DONE (mother; tsc exit 0; vitest 16 files/89 passed incl 3 app-lock tests). Critic PASS with MAJORs noted: gate is home-only (not global) and local-only (not security boundary); flash-of-content mitigated with ready placeholder; clear-PIN recovery safe. Known limitation recorded.

- **D21 (MED, DONE)** Games extra as real feature-flagged module (both design systems) wired to refactored screen.
  - Owner: mother
  - Files: `src/components/custom/games/GamesPanel.tsx` (new), `src/lib/designSystem/screens.ts`, `src/components/custom/dashboard/DashboardHomeFeature.tsx`, `src/__tests__/gamesPanel.test.tsx` (new)
  - Expectation: real tic-tac-toe module behind games feature flag (default off) rendered on home ScreenFrame when enabled; semantic tokens.
  - Status: DONE (mother; tsc exit 0; vitest 17 files/92 passed). Critic PASS (minor: test strengthened for default-off + explicit enable + reset).

- **D22 (HIGH, DONE)** Per-design-system feature decisions + disabled nav hiding.
  - Owner: mother
  - Files: `src/lib/designSystem/features.ts`, `src/lib/designSystem/useDesignSystem.ts`, `src/components/custom/header/ProfilePage.tsx`, `src/components/custom/header/NavigationTabs.tsx`, `src/__tests__/designSystemFeatures.test.ts`
  - Expectation: feature decisions stored independently per design system (classic/neobrutalism) with legacy flat-map migration to both; settings edits active DS; disabled screen-mapped nav/pinned/mobile entries hidden when mapped screen has no enabled features.
  - Status: DONE (mother; tsc exit 0; vitest 17 files/94 passed). Critic PASS (minors remediated: calendar/od/circulars/predictor/exams mapped for nav hiding; dead cache branch removed; unused hook removed). Remaining minor: no mounted NavigationTabs render test for hiding.

- **D23 (HIGH, DONE)** Utility routes refactored onto declarative screen system with real gating.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/lib/designSystem/screens.ts`, `src/lib/designSystem/features.ts`, `src/components/custom/header/NavigationTabs.tsx`, `src/__tests__/screenGatingRender.test.tsx` (new)
  - Expectation: all remaining DashboardUtilityRoutes routes wrapped in ScreenFrame/useResolvedScreen with enabledFeatures gating + null fallback; screen/feature defs added for transport/payments/cabshare/community/free-classrooms/faculty-schedule/friend-finder/paper-scanner/more/about/feedback; nav hiding map extended.
  - Status: DONE (mother; tsc exit 0; vitest 18 files/97 passed). Critic FAIL then remediated (added student-report->more nav mapping; aligned test fallback).

- **D24 (MED, DONE)** Settings ScreenFrame + libraries sub-feature gating.
  - Owner: mother
  - Files: `src/components/custom/header/ProfilePage.tsx`, `src/components/custom/libraries/LibrariesTab.tsx`, `src/__tests__/screenGatingRender.test.tsx`
  - Expectation: ProfilePage main settings return wrapped in ScreenFrame screenId=settings; libraries catalog-search/dues actually gated (section/tile/sheet/fallback) and dues reload guarded.
  - Status: DONE (mother; tsc exit 0; vitest 18 files/98 passed). Critic FAIL noted mounted test did not mount real LibrariesTab (heavy deps blocked in test env); harness mounted gating test retained + real component gating implemented. Reload guard + visibleSections dedupe remediated.

- **D25 (MED, DONE)** Sub-feature/route-level nav hiding + shared gate helper.
  - Owner: mother
  - Files: `src/lib/navigation/navGating.ts` (new), `src/components/custom/header/NavigationTabs.tsx`, `src/components/custom/header/AppLibraryPortal.tsx`, `src/components/custom/app/useAppCommands.tsx`, `src/__tests__/navHidingContract.test.ts` (new)
  - Expectation: nav hiding covers sub-feature/route IDs (hostel-mess/laundry/leave, od/od-tracker, transport routes, cabshare, student-report, feedback help, etc.) via shared helper; drill-in/pinned/app-library/palette command lists filtered; OD hours button gated.
  - Status: DONE (mother; tsc exit 0; vitest 19 files/102 passed). Critic FAIL remediated: extracted shared helper, filtered drill-in items + app library + palette commands, gated OD button, replaced vacuous source-string test with behavioral contract test.

- **D26 (MED, DONE)** Nav/command gating remediation + route fallback harness test.
  - Owner: mother
  - Files: `src/lib/navigation/navGating.ts`, `src/components/custom/app/useAppCommands.tsx`, `src/__tests__/screenGatingRender.test.tsx`, `src/__tests__/navHidingContract.test.ts`
  - Expectation: registry command IDs (`registry-<id>`) normalized before gating; hardcoded OD-hours + feedback-status commands gated; added mappings (ds-transport-reg, tool-feedback-status, acad-circulars, acad-timetable); mountable route-level fallback harness asserts ScreenFrame data attrs.
  - Status: DONE (mother; tsc exit 0; vitest 19 files/104 passed). Council-chairman PASS (ses_d480bd4ebffeHPFXASXbKcPKyc) after FAIL remediations (prefix normalization, feedback-status gate, harness assertions/test).
  - Open gaps: unmapped IDs fail-open; no real heavy-component route mount redirect test; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D27 (LOW, DONE)** Nav mapping gaps + real exported GatedScreen wrapper/test.
  - Owner: mother
  - Files: `src/lib/navigation/navGating.ts`, `src/lib/designSystem/GatedScreen.tsx` (new), `src/__tests__/screenGatingRender.test.tsx`, `src/__tests__/navHidingContract.test.ts`
  - Expectation: add obvious missing mappings (hostel-panel/overview/counselling, academics-schedule); provide real exported route-gating wrapper and mounted fallback test proving disabled feature hides route content.
  - Status: DONE (mother; tsc exit 0; vitest 19 files/105 passed). Council-chairman PASS (ses_d4802b2cbffe6HaaNE535WgqeR).
  - Open gaps: unmapped IDs fail-open; no heavy app route-component mount/redirect test; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D28 (LOW, DONE)** Wire GatedScreen into real dashboard route + defensible exam mappings.
  - Owner: mother
  - Files: `src/lib/navigation/navGating.ts`, `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardAboutRoute.gating.test.tsx` (new), `src/__tests__/navHidingContract.test.ts`
  - Expectation: add defensible exams mappings (academics-grades, tool-grades-modal); export real DashboardAboutRoute using GatedScreen and wire into about DashboardRoute; mounted test proves disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 20 files/106 passed). Council-chairman FAIL then PASS after remediation (ses_d47facd79ffefq5CJTK6OyCu4B / ses_d47f631efffeEA7N65xSF6ZRVB).
  - Open gaps: unmapped IDs fail-open; only about route wired to GatedScreen (others manual); dynamic child mocked; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D29 (LOW, DONE)** Wire GatedScreen into feedback dashboard route.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardFeedbackRoute.gating.test.tsx` (new)
  - Expectation: export real DashboardFeedbackRoute using GatedScreen and wire into feedback DashboardRoute; mounted test proves disabled fallback/data-features. Audit: remaining unmapped IDs have no defensible DS screen/feature mapping without guessing (fail-open).
  - Status: DONE (mother; tsc exit 0; vitest 21 files/107 passed). Council-chairman PASS (ses_d47efec2bffeCgeWayDUZ8X9v7).
  - Open gaps: unmapped IDs fail-open; only about+feedback routes wired to GatedScreen (others manual); dynamic child mocked; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D30 (LOW, DONE)** Wire GatedScreen into student-report dashboard route.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardStudentReportRoute.gating.test.tsx` (new)
  - Expectation: export real DashboardStudentReportRoute using GatedScreen (more/more-hub) and wire into student-report DashboardRoute; mounted test proves disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 22 files/108 passed). Council-chairman PASS (ses_d47ea30dbffephKAkwCWzFmEsC).
  - Open gaps: unmapped IDs fail-open; only about+feedback+student-report routes wired to GatedScreen (others manual); dynamic child mocked; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D31 (LOW, DONE)** Wire GatedScreen into more dashboard route.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardMoreRoute.gating.test.tsx` (new)
  - Expectation: export real DashboardMoreRoute using GatedScreen (more/more-hub) and wire into more DashboardRoute; mounted test proves disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 23 files/109 passed). Council-chairman PASS (ses_d47e55604ffe5sTrkLOC9gzZpd).
  - Open gaps: unmapped IDs fail-open; only about+feedback+student-report+more routes wired to GatedScreen (others manual); dynamic child mocked; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D32 (LOW, DONE)** Wire GatedScreen into paper-scanner dashboard route.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardPaperScannerRoute.gating.test.tsx` (new)
  - Expectation: export real DashboardPaperScannerRoute using GatedScreen and wire into paper-scanner DashboardRoute; mounted test proves disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 24 files/110 passed). Council-chairman PASS (ses_d47e1637affer4837I9oqlHL62).
  - Open gaps: unmapped IDs fail-open; remaining dashboard routes still manual ScreenFrame+ternary; dynamic child mocked; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D33 (LOW, DONE)** Wire GatedScreen into friend-finder dashboard route.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardFriendFinderRoute.gating.test.tsx` (new)
  - Expectation: export real DashboardFriendFinderRoute using GatedScreen and wire into friend-finder DashboardRoute; mounted test proves disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 25 files/111 passed). Council-chairman PASS (ses_d47de4f64ffemYANH5sj6MgEAr).
  - Open gaps: unmapped IDs fail-open; remaining dashboard routes still manual ScreenFrame+ternary; dynamic child mocked; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D34 (LOW, DONE)** Wire GatedScreen into free-classrooms dashboard route.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardFreeClassroomsRoute.gating.test.tsx` (new)
  - Expectation: export real DashboardFreeClassroomsRoute using GatedScreen and wire into free-class DashboardRoute; mounted test proves disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 26 files/112 passed). Council-chairman PASS (ses_d47da413fffeuCVFHuR9OstMRD).
  - Open gaps: unmapped IDs fail-open; remaining dashboard routes still manual ScreenFrame+ternary; dynamic child mocked; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D35 (LOW, DONE)** Wire GatedScreen into faculty-schedule dashboard route.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardFacultyScheduleRoute.gating.test.tsx` (new)
  - Expectation: export real DashboardFacultyScheduleRoute using GatedScreen and wire into faculty-schedule DashboardRoute; mounted test proves disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 27 files/113 passed). Council-chairman PASS (ses_d47d5a55cffe5ek6IQHv70kV28).
  - Open gaps: unmapped IDs fail-open; remaining dashboard routes still manual ScreenFrame+ternary; dynamic child mocked; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D36 (LOW, DONE)** Wire GatedScreen into community dashboard route.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardCommunityRoute.gating.test.tsx` (new)
  - Expectation: export real DashboardCommunityRoute using GatedScreen and wire into community DashboardRoute; mounted test proves disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 28 files/114 passed). Council-chairman PASS (ses_d47d02c51ffekpudXLLnljsCBh).
  - Open gaps: unmapped IDs fail-open; remaining dashboard routes still manual ScreenFrame+ternary; dynamic child mocked; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D37 (LOW, DONE)** Wire GatedScreen into cabshare dashboard route.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardCabShareRoute.gating.test.tsx` (new)
  - Expectation: export real DashboardCabShareRoute using GatedScreen and wire into cabshare DashboardRoute; mounted test proves disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 29 files/115 passed). Council-chairman PASS (ses_d47caef77ffeTVY9x5UAsbaSrn).
  - Open gaps: unmapped IDs fail-open; remaining dashboard routes still manual ScreenFrame+ternary; dynamic child mocked; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D38 (LOW, DONE)** Wire GatedScreen into payments dashboard route.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardPaymentsRoute.gating.test.tsx` (new)
  - Expectation: export real DashboardPaymentsRoute using GatedScreen and wire into payments DashboardRoute; mounted test proves disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 30 files/116 passed). Council-chairman PASS (ses_d47c59657ffef93GOUMZtTsCrR).
  - Open gaps: unmapped IDs fail-open; remaining dashboard routes still manual ScreenFrame+ternary; dynamic child mocked; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D39 (LOW, DONE)** Wire GatedScreen into libraries dashboard route.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardLibrariesRoute.gating.test.tsx` (new)
  - Expectation: export real DashboardLibrariesRoute using GatedScreen (whole-screen) with borrowed-books inner gate; mounted test proves disabled fallback/data-features when all library features disabled.
  - Status: DONE (mother; tsc exit 0; vitest 31 files/117 passed). Council-chairman PASS (ses_d47beec47ffe3D5h4N0n6nNvjD).
  - Open gaps: unmapped IDs fail-open; remaining dashboard routes still manual ScreenFrame+ternary (transport/dayscholar/events/clubs etc.); dynamic child mocked (BorrowedBooksPanel real); borrowed-books inner gate not separately asserted in this test; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D40 (LOW, DONE)** Wire GatedScreen into transport/dayscholar dashboard routes.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardBusFinderRoute.gating.test.tsx` (new)
  - Expectation: export real DashboardBusFinderRoute using GatedScreen (transport/bus-finder) and wire into both dayscholar and transport DashboardRoutes; mounted test proves disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 32 files/118 passed). Council-chairman PASS (ses_d47b80d2effefGrruaWQhB5HmP).
  - Open gaps: unmapped IDs fail-open; remaining dashboard routes still manual ScreenFrame+ternary (events/clubs etc.); dynamic child mocked; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D41 (LOW, DONE)** Wire GatedScreen into events dashboard route.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardEventsRoute.gating.test.tsx` (new)
  - Expectation: export real DashboardEventsRoute using GatedScreen (events/event-list) and wire into events DashboardRoute; mounted test proves disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 33 files/119 passed). Council-chairman PASS (ses_d47b18720ffeEWN1f2wNPH2oWN).
  - Open gaps: unmapped IDs fail-open; clubs dashboard route remains manual ScreenFrame+ternary; dynamic child mocked; some in-component sub-surfaces may remain ungated; app-lock home-only/local-only.

- **D42 (LOW, DONE)** Wire GatedScreen into final manual clubs dashboard route.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardClubsRoute.gating.test.tsx` (new)
  - Expectation: export real DashboardClubsRoute using GatedScreen (clubs/club-hub) and wire into clubs DashboardRoute, replacing the last manual ScreenFrame+ternary in DashboardUtilityRoutes; mounted test proves disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 34 files/120 passed). Council-chairman PASS (ses_d47ab74fbffeqnIfKKOAIib7Vl).
  - Open gaps: unmapped IDs fail-open/coarse; dynamic child mocked (no heavy route-component mount); some in-component sub-surfaces may remain ungated outside this route-wiring pass; app-lock home-only/local-only.

- **D43 (LOW, DONE)** Align nav/command gate mappings for clubs/events with real route feature gates.
  - Owner: mother
  - Files: `src/lib/navigation/navGating.ts`, `src/__tests__/navHidingContract.test.ts`
  - Expectation: map clubs->club-hub and events->event-list so nav/command hiding matches DashboardClubsRoute/DashboardEventsRoute; test proves map+enabled/disabled behavior.
  - Status: DONE (mother; tsc exit 0; vitest 34 files/120 passed). Council-chairman PASS (ses_d47a24b7cffeNXuuhf7bvqxqgu).
  - Open gaps: unmapped/indefensible IDs remain fail-open; some nav mappings coarse/whole-screen by design; no heavy route-component mount (dynamic children mocked); declared in-component sub-surfaces may remain ungated (event-detail/registration, home upcoming-classes/attendance-summary/quick-actions inside SimplifiedMobileHome); app-lock home-only/local-only.

- **D44 (LOW, DONE)** Gate home quick-actions (HomeShortcuts) surface via declared feature decision.
  - Owner: mother
  - Files: `src/components/custom/mobile/HomeShortcuts.tsx`, `src/components/custom/mobile/SimplifiedMobileHome.tsx`, `src/components/custom/dashboard/DashboardHomeFeature.tsx`, `src/__tests__/homeShortcuts.gating.test.tsx` (new)
  - Expectation: make real HomeShortcuts quick-actions surface gateable and wire enabled state from resolved home `quick-actions` feature through DashboardHomeFeature -> SimplifiedMobileHome -> HomeShortcuts; mounted real-component test proves enabled/default + disabled fallback.
  - Status: DONE (mother; tsc exit 0; vitest 35 files/122 passed). Council-chairman FAIL then PASS after hook-order remediation (FAIL ses_d479c8320ffe4WQIozN6nKcDxc, PASS ses_d47982d6fffezKoyCVryM3Q95n).
  - Open gaps: upcoming-classes/attendance-summary still not individually gated inside SimplifiedMobileHome; event-detail/registration not individually gated inside ClubHubTab/EventHubTab; nav/command IDs partially fail-open/coarse for unmapped/indefensible IDs; no heavy route-component mount/redirect coverage (dynamic children mocked); app-lock home-only/local-only.

- **D45 (LOW, DONE)** Gate attendance day-detail (DayDetailSheet) sub-surface via declared feature decision.
  - Owner: mother
  - Files: `src/components/custom/attendance/DayDetailSheet.tsx`, `src/components/custom/attendance/CalendarSubpage.tsx`, `src/components/custom/dashboard/DashboardAttendanceFeature.tsx`, `src/__tests__/dayDetailSheet.gating.test.tsx` (new)
  - Expectation: make real DayDetailSheet day-detail surface gateable (hook-order safe) and wire enabled state from resolved attendance `day-detail` feature through DashboardAttendanceFeature -> CalendarSubpage -> DayDetailSheet; mounted real-component test proves enabled/default + disabled fallback.
  - Status: DONE (mother; tsc exit 0; vitest 36 files/124 passed). Council-chairman PASS (ses_d478d3036ffeeUBJ9T6JbMs0Oq).
  - Open gaps: upcoming-classes/attendance-summary still not individually gated inside SimplifiedMobileHome; event-detail/registration not individually gated inside ClubHubTab/EventHubTab; course-list declared but not separately surfaced; nav/command IDs partially fail-open/coarse for unmapped/indefensible IDs; no heavy route-component mount/redirect coverage (dynamic children mocked); app-lock home-only/local-only.

- **D46 (LOW, DONE)** Gate events `event-detail` sub-surface inside real EventHubTab.
  - Owner: mother (worker impl) + mother gates
  - Files: `src/components/custom/events/EventHubTab.tsx`, `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/eventHubTab.gating.test.tsx` (new)
  - Expectation: prevent event detail preview open/render when `event-detail` feature disabled; thread decision from DashboardEventsRoute; mounted real-component test proves enabled/default open and disabled no-open.
  - Status: DONE (mother; tsc exit 0; vitest 37 files/126 passed). Council-chairman PASS (ses_d478388cbffeBF1b1l30t6AEhw).
  - Open gaps: ClubHubTab `events`/`registration` not defensibly surfaced (no fake gate); upcoming-classes/attendance-summary still ungated in SimplifiedMobileHome; nav/command IDs partially fail-open/coarse; no heavy route-component mount/redirect coverage (dynamic children mocked); app-lock home-only/local-only.

- **D47 (LOW, DONE)** Gate home `attendance-summary` tile sub-surface.
  - Owner: mother (worker impl) + mother gates
  - Files: `src/components/custom/dashboard/DashboardHomeFeature.tsx`, `src/components/custom/mobile/SimplifiedMobileHome.tsx`, `src/__tests__/simplifiedMobileHome.attendanceSummary.gating.test.tsx` (new)
  - Expectation: exclude only the attendance summary tile when `attendance-summary` feature disabled; keep other insight tiles intact; thread prop from DashboardHomeFeature; mounted real SimplifiedMobileHome test proves default/true/false behavior.
  - Status: DONE (mother; tsc exit 0; vitest 38 files/129 passed). Council-chairman PASS (ses_d477dcc53ffeW1nkOlkIa4r7p4).
  - Open gaps: upcoming-classes still not individually gated inside SimplifiedMobileHome; ClubHubTab events/registration not defensibly surfaced (no fake gate); nav/command IDs partially fail-open/coarse (`home->home` defensible candidate, profile->settings needs confirmation); no heavy route-component mount/redirect coverage (dynamic children mocked); app-lock home-only/local-only.

- **D48 (LOW, DONE)** Add defensible nav gate mapping for `home`.
  - Owner: mother
  - Files: `src/lib/navigation/navGating.ts`, `src/__tests__/navHidingContract.test.ts`
  - Expectation: map `home` nav/command ID to existing DS `home` screen (screen-level gate) with contract tests.
  - Status: DONE (mother; tsc exit 0; nav contract 1 file/5 tests; focused 4 files/18 tests). Council-chairman PASS (ses_d477afa6affeGNfJhfJQGGkQsy).
  - Open gaps: `profile->settings` naming mismatch needs confirmation; `credentials` ambiguous; other IDs remain fail-open as not defensible; upcoming-classes still ungated in SimplifiedMobileHome; ClubHubTab events/registration not defensibly surfaced; no heavy route-component mount/redirect coverage (dynamic children mocked); app-lock home-only/local-only.

- **D49 (LOW, DONE)** Gate home `upcoming-classes` timetable/selected-day section.
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardHomeFeature.tsx`, `src/components/custom/mobile/SimplifiedMobileHome.tsx`, `src/__tests__/simplifiedMobileHome.upcomingClasses.gating.test.tsx` (new)
  - Expectation: hide timetable/selected-day classes section when `upcoming-classes` feature disabled (broad section gate), keep Today's Tasks and other home surfaces intact; thread prop from DashboardHomeFeature; mounted real SimplifiedMobileHome test proves enabled/default/false behavior.
  - Status: DONE (mother; tsc exit 0; vitest 39 files/131 passed). Council-chairman PASS (ses_d47740eb1ffesIcuoEcVyPIhCw).
  - Open gaps: ClubHubTab events/registration not defensibly surfaced (no fake gate); nav/command IDs partially fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous; others no defensible DS mapping); no heavy route-component mount/redirect coverage (dynamic children mocked); app-lock home-only/local-only.

- **D50 (LOW, DONE)** Heavy mounted test for real exported dashboard home feature component (no dynamic-child mock).
  - Owner: mother
  - Files: `src/__tests__/dashboardHomeFeature.heavyMount.test.tsx` (new), `src/__tests__/simplifiedMobileHome.upcomingClasses.gating.test.tsx` (small TS-unused cleanup)
  - Expectation: mount real `DashboardHomeFeature` with real `SimplifiedHome` child (no next/dynamic mock), assert `data-screen="home"` and real content, then prove feature-decision gating in the real mounted path.
  - Status: DONE (mother; tsc exit 0; heavy mount 1 file/2 tests; full targeted 40 files/133 passed). Council-chairman PASS (ses_d476dc0d6ffecAe6gp3Bsd8CYY).
  - Open gaps: heavy evidence is home-route/component only; other dashboard utility routes still dynamic-child/mocked in tests. ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse where not defensible (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D51 (LOW, DONE)** Heavy mounted test for real exported DashboardAboutRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardAboutRoute.heavyMount.test.tsx` (new)
  - Expectation: add backward-compatible optional component injection seam to DashboardAboutRoute and mount real route + real AboutTab in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 41 files/135 passed). Council-chairman PASS (ses_d47675ce4ffeDNLSmPjvDcYWbf).
  - Open gaps: only home + about have heavy real-mount evidence; other dynamic DashboardUtilityRoutes remain mocked. ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D52 (LOW, DONE)** Heavy mounted test for real exported DashboardMoreRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardMoreRoute.heavyMount.test.tsx` (new)
  - Expectation: add backward-compatible component injection seam to DashboardMoreRoute and mount real route + real MoreTab in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 42 files/137 passed). Council-chairman PASS (ses_d47625e81ffe9eXulSx5noDrQ7).
  - Open gaps: heavy real-mount evidence exists for home/about/more only; other dynamic DashboardUtilityRoutes remain mocked. ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D53 (LOW, DONE)** Heavy mounted test for real exported DashboardFeedbackRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardFeedbackRoute.heavyMount.test.tsx` (new)
  - Expectation: add backward-compatible component injection seam to DashboardFeedbackRoute and mount real route + real FeedbackReportPage in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 43 files/139 passed). Council-chairman PASS (ses_d475c2315ffefy1q9iZsc8PX5A).
  - Open gaps: heavy real-mount evidence exists for home/about/more/feedback only; other dynamic DashboardUtilityRoutes remain mocked. ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D54 (LOW, DONE)** Heavy mounted test for real exported DashboardFreeClassroomsRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardFreeClassroomsRoute.heavyMount.test.tsx` (new)
  - Expectation: add backward-compatible component injection seam to DashboardFreeClassroomsRoute and mount real route + real FreeClassroomsTab in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 44 files/141 passed). Council-chairman PASS (ses_d4756b5d8ffeU5mkHiWdiCL4XO).
  - Open gaps: heavy real-mount evidence exists for home/about/more/feedback/free-classrooms only; other dynamic DashboardUtilityRoutes remain mocked. ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D55 (LOW, DONE)** Heavy mounted test for real exported DashboardFacultyScheduleRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardFacultyScheduleRoute.heavyMount.test.tsx` (new)
  - Expectation: add backward-compatible component injection seam to DashboardFacultyScheduleRoute and mount real route + real FacultyScheduleTab in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 45 files/143 passed). Council-chairman PASS (ses_d475227b0ffegxrIlKHIsscjK1).
  - Open gaps: heavy real-mount evidence exists for home/about/more/feedback/free-classrooms/faculty-schedule only; other dynamic DashboardUtilityRoutes remain mocked. ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D56 (LOW, DONE)** Heavy mounted test for real exported DashboardPaymentsRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardPaymentsRoute.heavyMount.test.tsx` (new)
  - Expectation: add backward-compatible component injection seam to DashboardPaymentsRoute and mount real route + real PaymentsTab in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 46 files/145 passed). Council-chairman PASS (ses_d474d4dbdffesvFT1JWst9ZNUU).
  - Open gaps: heavy real-mount evidence exists for home/about/more/feedback/free-classrooms/faculty-schedule/payments only; other dynamic DashboardUtilityRoutes remain mocked. ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D57 (LOW, DONE)** Heavy mounted test for real exported DashboardCabShareRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardCabShareRoute.heavyMount.test.tsx` (new)
  - Expectation: add backward-compatible component injection seam to DashboardCabShareRoute and mount real route + real CabShareTab in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 47 files/147 passed). Council-chairman PASS (ses_d47495c40ffeAwt1ibQ9MGd1Qn).
  - Open gaps: heavy real-mount evidence exists for home/about/more/feedback/free-classrooms/faculty-schedule/payments/cabshare only; other dynamic DashboardUtilityRoutes remain mocked. ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D58 (LOW, DONE)** Heavy mounted test for real exported DashboardStudentReportRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardStudentReportRoute.heavyMount.test.tsx` (new)
  - Expectation: add backward-compatible component injection seam to DashboardStudentReportRoute and mount real route + real StudentReportPage in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features (route remains more/more-hub).
  - Status: DONE (mother; tsc exit 0; vitest 48 files/149 passed). Council-chairman PASS (ses_d47434007ffe6nyJFStXzK9tbd).
  - Open gaps: heavy real-mount evidence exists for home/about/more/feedback/free-classrooms/faculty-schedule/payments/cabshare/student-report only; other dynamic DashboardUtilityRoutes remain mocked (paper-scanner/friend-finder/community/libraries/bus-finder/events/clubs). ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D59 (LOW, DONE)** Heavy mounted test for real exported DashboardCommunityRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardCommunityRoute.heavyMount.test.tsx` (new)
  - Expectation: add backward-compatible component injection seam to DashboardCommunityRoute and mount real route + real CommunityFeed in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 49 files/151 passed). Council-chairman PASS (ses_d473efd11ffezlXuwVVl1U7olm).
  - Open gaps: heavy real-mount evidence exists for home/about/more/feedback/free-classrooms/faculty-schedule/payments/cabshare/student-report/community only; other dynamic DashboardUtilityRoutes remain mocked (paper-scanner/friend-finder/libraries/bus-finder/events/clubs). ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D60 (LOW, DONE)** Heavy mounted test for real exported DashboardClubsRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardClubsRoute.heavyMount.test.tsx` (new)
  - Expectation: add backward-compatible component injection seam to DashboardClubsRoute and mount real route + real ClubHubTab in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 50 files/153 passed). Council-chairman PASS (ses_d473aa216ffefNljCscBVITQoJ).
  - Open gaps: heavy real-mount evidence exists for home/about/more/feedback/free-classrooms/faculty-schedule/payments/cabshare/student-report/community/clubs only; other dynamic DashboardUtilityRoutes remain mocked (paper-scanner/friend-finder/libraries/bus-finder/events). ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D61 (LOW, DONE)** Heavy mounted test for real exported DashboardBusFinderRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardBusFinderRoute.heavyMount.test.tsx` (new)
  - Expectation: add backward-compatible component injection seam to DashboardBusFinderRoute and mount real route + real BusFinder in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 51 files/155 passed). Council-chairman PASS (ses_d47341468ffeUa67h3XVc76ANG).
  - Open gaps: heavy real-mount evidence exists for home/about/more/feedback/free-classrooms/faculty-schedule/payments/cabshare/student-report/community/clubs/bus-finder only; other dynamic DashboardUtilityRoutes remain mocked (paper-scanner/friend-finder/libraries/events). ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D62 (LOW, DONE, process note)** Heavy mounted test for real exported DashboardEventsRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/__tests__/dashboardEventsRoute.heavyMount.test.tsx` (new); seam in `src/components/custom/dashboard/DashboardUtilityRoutes.tsx` was accidentally included in D61 commit (793752a2) but is backward-compatible and preserves D46 eventDetailEnabled passthrough.
  - Expectation: mount real route + real EventHubTab in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features; preserve D46 eventDetailEnabled logic.
  - Status: DONE (mother; tsc exit 0; vitest 52 files/157 passed). Council-chairman PASS (ses_d472f5cbfffeBgoGiRMpH7gEAQ). Process note: seam landed in D61; D62 commit records test+register/board only.
  - Open gaps: heavy real-mount evidence exists for home/about/more/feedback/free-classrooms/faculty-schedule/payments/cabshare/student-report/community/clubs/bus-finder/events only; other dynamic DashboardUtilityRoutes remain mocked (paper-scanner/friend-finder/libraries). ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D63 (LOW, DONE)** Heavy mounted test for real exported DashboardPaperScannerRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardPaperScannerRoute.heavyMount.test.tsx` (new)
  - Expectation: add backward-compatible component injection seam to DashboardPaperScannerRoute and mount real route + real PaperScannerPage in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 53 files/159 passed). Council-chairman PASS (ses_d472a7838ffe4uq7rWCaQS1qzU).
  - Open gaps: heavy real-mount evidence exists for home/about/more/feedback/free-classrooms/faculty-schedule/payments/cabshare/student-report/community/clubs/bus-finder/events/paper-scanner only; other dynamic DashboardUtilityRoutes remain mocked (friend-finder/libraries). ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D64 (LOW, DONE)** Heavy mounted test for real exported DashboardLibrariesRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardLibrariesRoute.heavyMount.test.tsx` (new)
  - Expectation: add backward-compatible component injection seam to DashboardLibrariesRoute while preserving borrowed-books panel gating, and mount real route + real LibrariesTab in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features.
  - Status: DONE (mother; tsc exit 0; vitest 54 files/161 passed). Council-chairman PASS (ses_d47253481ffeviRq1uh3ZDHsdW).
  - Open gaps: heavy real-mount evidence exists for home/about/more/feedback/free-classrooms/faculty-schedule/payments/cabshare/student-report/community/clubs/bus-finder/events/paper-scanner/libraries only; friend-finder remains mocked. ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs confirmation; `credentials` ambiguous). App-lock home-only/local-only.

- **D65 (LOW, DONE)** Heavy mounted test for real exported DashboardFriendFinderRoute (no dynamic-child stub).
  - Owner: mother
  - Files: `src/components/custom/dashboard/DashboardUtilityRoutes.tsx`, `src/__tests__/dashboardFriendFinderRoute.heavyMount.test.tsx` (new)
  - Expectation: add backward-compatible component injection seam to DashboardFriendFinderRoute and mount real route + real FriendFinderTab in test (no next/dynamic mock), asserting enabled content and disabled fallback/data-features.
  - Disclosure: test uses minimal `vi.mock("next/navigation")` for `useRouter` only (framework dependency; FriendFinderTab calls useRouter outside app router in vitest/jsdom). Not a dynamic-child stub.
  - Status: DONE (mother; tsc exit 0; vitest 55 files/163 passed). Council-chairman PASS (ses_d471f7acbffemMfJ5OTUM8fI27).
  - Open gaps: heavy real-mount evidence now covers all listed DashboardUtilityRoutes (home/about/more/feedback/free-classrooms/faculty-schedule/payments/cabshare/student-report/community/clubs/bus-finder/events/paper-scanner/libraries/friend-finder). ClubHubTab events/registration not defensibly surfaced. Nav/command IDs fail-open/coarse (`profile->settings` naming mismatch needs explicit confirmation; `credentials` ambiguous; others no defensible DS mapping). App-lock home-only/local-only.

- **D66 (LOW, DONE - closure/no-fake-gate)** Clubs declared `events`/`registration` features: no defensible real surface.
  - Owner: mother
  - Evidence: `src/lib/designSystem/screens.ts` declares clubs screen features `club-hub, events, registration` (id "clubs"). Real component `src/components/custom/clubs/ClubHubTab.tsx` contains no `events`/`registration` surface (case-insensitive search finds only an unrelated "Event Hub" comment and no registration/event sub-surface rendered). Prior audit (ses_d478998c3ffeFSW5E0Z1MtfSo1) also concluded no defensible ClubHubTab events/registration surface and warned not to repurpose ClubDetailsModal recruitment/popular-events semantics.
  - Decision: NO fake gate added. Features remain declared but ungated in ClubHubTab until a real product/UX surface exists. This is an explicit unresolved product-surface gap, not a hidden one.
  - Status: DONE (closure documented). Council-chairman review requested.
  - Open gaps: a real clubs events/registration surface must be designed/implemented before gating; nav/command `profile->settings` needs explicit confirmation; credentials/other IDs remain fail-open (no defensible DS mapping); app-lock home-only/local-only.

## P3-P6 + D73/D74-D80 (done)

- **D73 (HIGH, DONE)** Three selectable shell experiences (Classic, Anas Neobrutalism, UniCC Minimalist) via persisted design-system ID + shell registry; accessible picker; `DashboardRoute`, `GatedScreen`, and lazy feature loading preserved; no duplicate shell preference key.
  - Owner: mother (multi-subagent port).
  - Files: `src/components/custom/header/ProfilePage.tsx`, `src/lib/ui-engine/core/shells.ts`, shell renderers, `src/__tests__/shellExperienceRegistry.test.ts`, `src/__tests__/profilePage.navigation.test.tsx`.
  - Status: DONE (gates: tsc exit 0; targeted vitest suites pass; smoke HTTP 200).

- **D74-D80 batch (P3 extension + P6 audit remediation)** Engine extension seam (`registerDesignSystemDef`/unregister, custom design-system ids with safe fallback, registry-aware resolver with compatibility/fallback reasons, DS module defaultProviders), settings helpers (`uxPatternOptionsForSlot`, screen DS/UX/variant override setters, reset), route->canonical ScreenId resolver (`routeScreens.ts`), midnight theme runtime wiring, brand-sidebar teal scoped to neobrutalism only, dialog empty Title/Description placeholder removal, `more`/`feedback` exposed to App Library search, App Library midnight option, targeted new tests (uiEngineExtension, designSystemExtension, providerImplementationCompatibility, routeScreenMapping, themeMidnight, sidebarTokenScoping, shellRouteReachability, settingsExperience, uxPatternComposition) and stale tokenized-test updates.
  - Owner: mother (multi-subagent remediation; subagents: D74 midnight, D75 sidebar tokens, D76 resolver/capability honesty, D77 route->screen mapping, D79 dialog a11y, D80 reachability/App Library).
  - Status: DONE with remaining gaps: BottomSheet modal semantics/focus trap, FeedbackModal form labels/radiogroup, settings variant option derivation, full visual matrix (3 DS x light/dark/midnight x mobile/desktop), Base UI real adapter, lazy provider loading.

## Known remaining gaps (tracked)

- Broad hardcoded palette/token drift remains (P6-9).
- Clubs `events`/`registration` declared but no defensible real surface (no fake gate).
- `profile->settings`, `credentials`, nav/command mapping ambiguities remain.
- Base UI real runtime adapter and lazy provider loading pending.
- BottomSheet focus trap/semantics and FeedbackModal form semantics pending.
