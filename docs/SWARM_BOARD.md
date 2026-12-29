# Swarm board — framer-motion → CSS + Web Components migration

Format: **[n | YYYY-MM-DD] KIND → to — author (subject)**

**[1 | 2026-12-24] DONE_VERIFIED → FM-0 — mother (ThemeToggle/EventHubTab/CommunityFeed/FreeClassroomsTab migrated off framer-motion, commit b6bb9573)**
**[2 | 2026-12-24] REQUEST → workers — mother (wave 1 FM-1..FM-10 + WC-1 pilot dispatched; drag/parallax/LazyMotion clusters deferred per register)**
**[3 | 2026-12-24] DONE_VERIFIED → FM-1..FM-10 — mother (all non-BottomSheet framer-motion usages migrated to CSS; tsc + eslint clean with 0 errors)**
**[4 | 2026-12-24] DONE_VERIFIED → WC-1 — mother (native light-DOM <amaze-list-skeleton> custom element + React wrapper; SSR-identical; 5 next candidates logged)**

**[5 | 2026-12-27] REQUEST ? workers � mother (batch 1: D1 (brand.css port + globals.css import/font cleanup), D2 (badge destructive variant), D3 (button destructive variant) dispatched; register: docs/WEB_PARITY_DRIFT_REGISTER.md)

**[6 | 2026-12-27] DONE_VERIFIED ? worker-d1, worker-d2, worker-d3 � mother (Batch 1 D1-D3 + remediation: brand.css port, badge/button destructive token renames, border/heading rule cleanup; tsc exit 0, lint 0 errors / 1534 pre-existing warnings, vitest mobileGlobalCss 7 + uiTokens-layout 6 + zinc-palette-binding 39 passed; Critic PASS on re-audit)**

**[7 | 2026-12-27] REQUEST ? workers � mother (batch 2: D4 variant data model, D5 registry+selection, D6 tests dispatched; D7 token-scoping PENDING same-file risk)**

**[8 | 2026-12-27] DONE_VERIFIED ? worker-d4,d5,d6 � mother (Batch 2 D4-D6: design system types+variant maps, registry+selection module, variant-resolution tests; tsc exit 0; lint 0 errors/1534 warnings; vitest 4 files/59 tests passed; Critic PASS)**

**[9 | 2026-12-27] DONE_VERIFIED -> mother (D7) - mother (scoped brand.css token blocks behind not-classic selector so classic/neobrutalism can switch at runtime; applyDesignSystem+early bootstrap; 63 tests pass; Critic PASS with nit fixed .brand-sidebar scope)**

**[10 | 2026-12-27] DONE_VERIFIED -> mother (D9) - mother (Appearance settings: Design system selector wired to registry/setDesignSystem; tsc exit 0)**

**[11 | 2026-12-27] DONE_VERIFIED -> mother (D10-D11) - mother (per-feature decision store+engine enabledFeatures+tests; ProfilePage consumes useResolvedScreen/settings feature toggles; DashboardHomeFeature wrapped in ScreenFrame; tsc exit 0; vitest 7 files/72 passed)**

**[12 | 2026-12-27] DONE_VERIFIED -> mother (D12+D10-11 remediation) - mother (attendance ScreenFrame/useResolvedScreen with od-tracker+calendar gating+fallback; per-screen feature decisions + extras toggles in settings; fixed useSyncExternalStore cached snapshot blocker; tsc exit 0; vitest 8 files/74 passed; Critic FAIL remediated)**

**[13 | 2026-12-27] DONE_VERIFIED -> mother (D13) - mother (exams ScreenFrame/useResolvedScreen with marks/gpa/exam-schedule/grade-calculator gating+overview fallback; per-screen decisions already cover exams; tsc exit 0; vitest 9 files/76 passed; Critic PASS)**

**[14 | 2026-12-27] DONE_VERIFIED -> mother (D14) - mother (hostel ScreenFrame/useResolvedScreen with mess-menu/laundry/outing gating+overview fallback; tsc exit 0; vitest 10 files/78 passed; Critic PASS)**

**[15 | 2026-12-27] DONE_VERIFIED -> mother (D15) - mother (mounted renderHook test for useFeatureDecisions/useResolvedScreen stable snapshot + decision updates; tsc exit 0; vitest 2 passed)**

**[16 | 2026-12-27] DONE_VERIFIED -> mother (D16) - mother (clubs/events routes ScreenFrame/useResolvedScreen with club-hub/event-list gating; tsc exit 0; vitest 12 files/81 passed; Critic PASS)**

**[17 | 2026-12-27] DONE_VERIFIED -> mother (D17) - mother (tasks extra module wired to home behind feature flag; hydration fix after critic; tsc exit 0; vitest 13 files/83 passed; Critic PASS remediated)**

**[18 | 2026-12-27] DONE_VERIFIED -> mother (D18) - mother (status-page extra module wired to settings behind feature flag; separator nit fixed; tsc exit 0; vitest 14 files/85 passed; Critic PASS)**

**[19 | 2026-12-27] DONE_VERIFIED -> mother (D19) - mother (borrowed-books extra module wired to libraries ScreenFrame behind feature flag; tsc exit 0; vitest 15 files/87 passed; Critic PASS)**

**[20 | 2026-12-27] DONE_VERIFIED -> mother (D20) - mother (app-lock extra module: panel+gate wired to settings/home behind feature flag; flash mitigated; tsc exit 0; vitest 16 files/89 passed; Critic PASS with home-only/local-only limitation noted)**

**[21 | 2026-12-27] DONE_VERIFIED -> mother (D21) - mother (games extra module wired to home ScreenFrame behind feature flag; tsc exit 0; vitest 17 files/92 passed; Critic PASS)**

**[22 | 2026-12-27] DONE_VERIFIED -> mother (D22) - mother (per-DS feature decisions + legacy migration + disabled nav hiding for mapped screens; minors remediated; tsc exit 0; vitest 17 files/94 passed; Critic PASS)**

**[23 | 2026-12-27] DONE_VERIFIED -> mother (D23) - mother (utility routes wrapped in ScreenFrame/useResolvedScreen with real gating; screen/feature defs + nav map; mounted gating test; critic FAIL remediated; tsc exit 0; vitest 18 files/97 passed)**

**[24 | 2026-12-27] DONE_VERIFIED -> mother (D24) - mother (ProfilePage wrapped in ScreenFrame settings; LibrariesTab catalog-search/dues gated + reload guarded; mounted gating harness test; tsc exit 0; vitest 18 files/98 passed; Critic FAIL noted real-LibrariesTab mount blocked by heavy deps)**

**[25 | 2026-12-27] DONE_VERIFIED -> mother (D25) - mother (shared navGating helper; sub-feature/route nav hiding in sidebar/drill-in/app-library/palette; OD gated; behavioral contract test; tsc exit 0; vitest 19 files/102 passed; Critic FAIL remediated)**

**[26 | 2026-12-27] DONE_VERIFIED -> mother (D26) - mother (normalize registry command IDs for gating; gate hardcoded OD/feedback-status commands; added ds-transport-reg/tool-feedback-status/acad-circulars/acad-timetable mappings; route fallback harness asserts ScreenFrame attrs; tsc exit 0; vitest 19 files/104 passed; council-chairman PASS ses_d480bd4ebffeHPFXASXbKcPKyc)**

**[27 | 2026-12-27] DONE_VERIFIED -> mother (D27) - mother (hostel-panel/overview/counselling + academics-schedule nav mappings; real exported GatedScreen wrapper; mounted fallback test; tsc exit 0; vitest 19 files/105 passed; council-chairman PASS ses_d4802b2cbffe6HaaNE535WgqeR)**

**[28 | 2026-12-27] DONE_VERIFIED -> mother (D28) - mother (academics-grades/tool-grades-modal -> exams mappings; real exported DashboardAboutRoute uses GatedScreen and wired; mounted disabled-fallback test; tsc exit 0; vitest 20 files/106 passed; critic FAIL remediated then PASS ses_d47f631efffeEA7N65xSF6ZRVB)**

**[29 | 2026-12-27] DONE_VERIFIED -> mother (D29) - mother (real exported DashboardFeedbackRoute uses GatedScreen+wired; mounted disabled-fallback test; registry-ID audit found no defensible remaining mappings; tsc exit 0; vitest 21 files/107 passed; council-chairman PASS ses_d47efec2bffeCgeWayDUZ8X9v7)**

**[30 | 2026-12-27] DONE_VERIFIED -> mother (D30) - mother (real exported DashboardStudentReportRoute uses GatedScreen more/more-hub+wired; mounted disabled-fallback test; tsc exit 0; vitest 22 files/108 passed; council-chairman PASS ses_d47ea30dbffephKAkwCWzFmEsC)**

**[31 | 2026-12-27] DONE_VERIFIED -> mother (D31) - mother (real exported DashboardMoreRoute uses GatedScreen more/more-hub+wired; mounted disabled-fallback test; tsc exit 0; vitest 23 files/109 passed; council-chairman PASS ses_d47e55604ffe5sTrkLOC9gzZpd)**

**[32 | 2026-12-27] DONE_VERIFIED -> mother (D32) - mother (real exported DashboardPaperScannerRoute uses GatedScreen+wired; mounted disabled-fallback test; tsc exit 0; vitest 24 files/110 passed; council-chairman PASS ses_d47e1637affer4837I9oqlHL62)**

**[33 | 2026-12-27] DONE_VERIFIED -> mother (D33) - mother (real exported DashboardFriendFinderRoute uses GatedScreen+wired; mounted disabled-fallback test; tsc exit 0; vitest 25 files/111 passed; council-chairman PASS ses_d47de4f64ffemYANH5sj6MgEAr)**

**[34 | 2026-12-27] DONE_VERIFIED -> mother (D34) - mother (real exported DashboardFreeClassroomsRoute uses GatedScreen+wired; mounted disabled-fallback test; tsc exit 0; vitest 26 files/112 passed; council-chairman PASS ses_d47da413fffeuCVFHuR9OstMRD)**

**[35 | 2026-12-27] DONE_VERIFIED -> mother (D35) - mother (real exported DashboardFacultyScheduleRoute uses GatedScreen+wired; mounted disabled-fallback test; tsc exit 0; vitest 27 files/113 passed; council-chairman PASS ses_d47d5a55cffe5ek6IQHv70kV28)**

**[36 | 2026-12-27] DONE_VERIFIED -> mother (D36) - mother (real exported DashboardCommunityRoute uses GatedScreen+wired; mounted disabled-fallback test; tsc exit 0; vitest 28 files/114 passed; council-chairman PASS ses_d47d02c51ffekpudXLLnljsCBh)**

**[37 | 2026-12-27] DONE_VERIFIED -> mother (D37) - mother (real exported DashboardCabShareRoute uses GatedScreen+wired; mounted disabled-fallback test; tsc exit 0; vitest 29 files/115 passed; council-chairman PASS ses_d47caef77ffeTVY9x5UAsbaSrn)**

**[38 | 2026-12-27] DONE_VERIFIED -> mother (D38) - mother (real exported DashboardPaymentsRoute uses GatedScreen+wired; mounted disabled-fallback test; tsc exit 0; vitest 30 files/116 passed; council-chairman PASS ses_d47c59657ffef93GOUMZtTsCrR)**

**[39 | 2026-12-27] DONE_VERIFIED -> mother (D39) - mother (real exported DashboardLibrariesRoute uses GatedScreen whole-screen + borrowed-books inner gate+wired; mounted disabled-fallback test; tsc exit 0; vitest 31 files/117 passed; council-chairman PASS ses_d47beec47ffe3D5h4N0n6nNvjD)**

**[40 | 2026-12-27] DONE_VERIFIED -> mother (D40) - mother (real exported DashboardBusFinderRoute uses GatedScreen transport/bus-finder and wired for dayscholar+transport; mounted disabled-fallback test; tsc exit 0; vitest 32 files/118 passed; council-chairman PASS ses_d47b80d2effefGrruaWQhB5HmP)**

**[41 | 2026-12-27] DONE_VERIFIED -> mother (D41) - mother (real exported DashboardEventsRoute uses GatedScreen events/event-list+wired; mounted disabled-fallback test; tsc exit 0; vitest 33 files/119 passed; council-chairman PASS ses_d47b18720ffeEWN1f2wNPH2oWN)**

**[42 | 2026-12-27] DONE_VERIFIED -> mother (D42) - mother (real exported DashboardClubsRoute uses GatedScreen clubs/club-hub+wired; last manual ScreenFrame+ternary removed from DashboardUtilityRoutes; mounted disabled-fallback test; tsc exit 0; vitest 34 files/120 passed; council-chairman PASS ses_d47ab74fbffeqnIfKKOAIib7Vl)**

**[43 | 2026-12-27] DONE_VERIFIED -> mother (D43) - mother (aligned nav gates clubs->club-hub, events->event-list to match real route gates; contract test updated; tsc exit 0; vitest 34 files/120 passed; council-chairman PASS ses_d47a24b7cffeNXuuhf7bvqxqgu)**

**[44 | 2026-12-27] DONE_VERIFIED -> mother (D44) - mother (gated real HomeShortcuts quick-actions surface via home feature decision; mounted real-component test; critic FAIL remediated for hook-order then PASS ses_d47982d6fffezKoyCVryM3Q95n; tsc exit 0; vitest 35 files/122 passed)**

**[45 | 2026-12-27] DONE_VERIFIED -> mother (D45) - mother (gated real DayDetailSheet day-detail surface via attendance feature decision; mounted real-component test; tsc exit 0; vitest 36 files/124 passed; council-chairman PASS ses_d478d3036ffeeUBJ9T6JbMs0Oq)**

**[46 | 2026-12-27] DONE_VERIFIED -> mother (D46) - worker impl + mother gates (real EventHubTab event-detail gated; DashboardEventsRoute threads feature; mounted real-component test; tsc exit 0; vitest 37 files/126 passed; council-chairman PASS ses_d478388cbffeBF1b1l30t6AEhw)**

**[47 | 2026-12-27] DONE_VERIFIED -> mother (D47) - worker impl + mother gates (real SimplifiedMobileHome attendance-summary tile gated; other insight tiles preserved; mounted real-component test; tsc exit 0; vitest 38 files/129 passed; council-chairman PASS ses_d477dcc53ffeW1nkOlkIa4r7p4)**

**[48 | 2026-12-27] DONE_VERIFIED -> mother (D48) - mother (defensible home nav gate mapping + contract test; tsc exit 0; focused 4 files/18 tests; council-chairman PASS ses_d477afa6affeGNfJhfJQGGkQsy)**

**[49 | 2026-12-27] DONE_VERIFIED -> mother (D49) - mother (real SimplifiedMobileHome upcoming-classes timetable section gated; Today's Tasks preserved; mounted real-component test; tsc exit 0; vitest 39 files/131 passed; council-chairman PASS ses_d47740eb1ffesIcuoEcVyPIhCw)**

**[50 | 2026-12-27] DONE_VERIFIED -> mother (D50) - mother (heavy mount of real DashboardHomeFeature without dynamic-child mock + gating assertion; tsc exit 0; 40 files/133 passed; council-chairman PASS ses_d476dc0d6ffecAe6gp3Bsd8CYY)**

**[51 | 2026-12-27] DONE_VERIFIED -> mother (D51) - mother (real DashboardAboutRoute injection seam + heavy mount with real AboutTab, no dynamic-child mock; tsc exit 0; vitest 41 files/135 passed; council-chairman PASS ses_d47675ce4ffeDNLSmPjvDcYWbf)**

**[52 | 2026-12-27] DONE_VERIFIED -> mother (D52) - mother (real DashboardMoreRoute injection seam + heavy mount with real MoreTab, no dynamic-child mock; tsc exit 0; vitest 42 files/137 passed; council-chairman PASS ses_d47625e81ffe9eXulSx5noDrQ7)**

**[53 | 2026-12-27] DONE_VERIFIED -> mother (D53) - mother (real DashboardFeedbackRoute injection seam + heavy mount with real FeedbackReportPage, no dynamic-child mock; tsc exit 0; vitest 43 files/139 passed; council-chairman PASS ses_d475c2315ffefy1q9iZsc8PX5A)**

**[54 | 2026-12-27] DONE_VERIFIED -> mother (D54) - mother (real DashboardFreeClassroomsRoute injection seam + heavy mount with real FreeClassroomsTab, no dynamic-child mock; tsc exit 0; vitest 44 files/141 passed; council-chairman PASS ses_d4756b5d8ffeU5mkHiWdiCL4XO)**

**[55 | 2026-12-27] DONE_VERIFIED -> mother (D55) - mother (real DashboardFacultyScheduleRoute injection seam + heavy mount with real FacultyScheduleTab, no dynamic-child mock; tsc exit 0; vitest 45 files/143 passed; council-chairman PASS ses_d475227b0ffegxrIlKHIsscjK1)**

**[56 | 2026-12-27] DONE_VERIFIED -> mother (D56) - mother (real DashboardPaymentsRoute injection seam + heavy mount with real PaymentsTab, no dynamic-child mock; tsc exit 0; vitest 46 files/145 passed; council-chairman PASS ses_d474d4dbdffesvFT1JWst9ZNUU)**

**[57 | 2026-12-27] DONE_VERIFIED -> mother (D57) - mother (real DashboardCabShareRoute injection seam + heavy mount with real CabShareTab, no dynamic-child mock; tsc exit 0; vitest 47 files/147 passed; council-chairman PASS ses_d47495c40ffeAwt1ibQ9MGd1Qn)**

**[58 | 2026-12-27] DONE_VERIFIED -> mother (D58) - mother (real DashboardStudentReportRoute injection seam + heavy mount with real StudentReportPage, no dynamic-child mock; tsc exit 0; vitest 48 files/149 passed; council-chairman PASS ses_d47434007ffe6nyJFStXzK9tbd)**

**[59 | 2026-12-27] DONE_VERIFIED -> mother (D59) - mother (real DashboardCommunityRoute injection seam + heavy mount with real CommunityFeed, no dynamic-child mock; tsc exit 0; vitest 49 files/151 passed; council-chairman PASS ses_d473efd11ffezlXuwVVl1U7olm)**

**[60 | 2026-12-28] DONE_VERIFIED -> mother (D60) - mother (real DashboardClubsRoute injection seam + heavy mount with real ClubHubTab, no dynamic-child mock; tsc exit 0; vitest 50 files/153 passed; council-chairman PASS ses_d473aa216ffefNljCscBVITQoJ)**

**[61 | 2026-12-28] DONE_VERIFIED -> mother (D61) - mother (real DashboardBusFinderRoute injection seam + heavy mount with real BusFinder, no dynamic-child mock; tsc exit 0; vitest 51 files/155 passed; council-chairman PASS ses_d47341468ffeUa67h3XVc76ANG)**

**[62 | 2026-12-28] DONE_VERIFIED -> mother (D62) - mother (real DashboardEventsRoute heavy mount with real EventHubTab, no dynamic-child mock; seam accidentally landed in D61 commit but D62 critic audited current state; tsc exit 0; vitest 52 files/157 passed; council-chairman PASS ses_d472f5cbfffeBgoGiRMpH7gEAQ)**

**[63 | 2026-12-28] DONE_VERIFIED -> mother (D63) - mother (real DashboardPaperScannerRoute injection seam + heavy mount with real PaperScannerPage, no dynamic-child mock; tsc exit 0; vitest 53 files/159 passed; council-chairman PASS ses_d472a7838ffe4uq7rWCaQS1qzU)**

**[64 | 2026-12-28] DONE_VERIFIED -> mother (D64) - mother (real DashboardLibrariesRoute injection seam + heavy mount with real LibrariesTab preserving borrowed-books logic, no dynamic-child mock; tsc exit 0; vitest 54 files/161 passed; council-chairman PASS ses_d47253481ffeviRq1uh3ZDHsdW)**

**[65 | 2026-12-28] DONE_VERIFIED -> mother (D65) - mother (real DashboardFriendFinderRoute injection seam + heavy mount with real FriendFinderTab, no dynamic-child mock; minimal next/navigation useRouter framework mock disclosed; tsc exit 0; vitest 55 files/163 passed; council-chairman PASS ses_d471f7acbffemMfJ5OTUM8fI27)**

**[66 | 2026-12-28] DONE_VERIFIED -> mother (D66 closure/no-fake-gate) - clubs events/registration declared but no defensible real surface in ClubHubTab (code evidence recorded); no fake gate added; needs product/UX surface before gating**

### 2026-12-28 10:09 D67-D69 (mother)

- D67: replaced plan/ with north-star multi-doc plan + PROGRESS.
- D68: added ui-engine core (contracts/config/resolver/registry) + legacy migration; wired DS/font persistence to uiEngine.config.v1; screen DS override support in useResolvedScreen.
- D69: added minimalist (UniCC) DS (tokens light/dark/midnight, variants, registry, per-DS decisions).
- Gates: tsc pass; vitest 4 files/25 tests (uiEngineResolver+designSystem suites).
- Commits: 3979c591, 62d52811.
- Risk: per-surface neobrutalism parity and provider/component override UI still pending.

### 2026-12-28 D68/P2-P6 partial audit (mother)

- Completed: plan north star; minimalist DS tokens/registry/decisions; engine config/resolver/registry/bootstrap/context; screen DS override; button/badge engine-aware resolution; per-screen component variant override controls; registry panel; mixed-provider resolver proof.
- Gates: pnpm exec tsc --noEmit PASS; vitest targeted suites PASS (resolver/registry/variants/features/engine/scoping/hooks/nav = 8 files/39 tests; mixed-provider proof 1/1). Smoke: https://localhost:3001 => 200.
- NOT DONE (DoD gaps): Anas per-surface parity across screens/subpages; Minimalist per-surface tuning; real pluggable Radix/Base UI adapters + rendered mixed-provider same-screen proof; full registry-driven override matrix; P4 UX pattern module system; full visual matrix audit (3 DS x light/dark/midnight) with screenshots; council-chairman formal audits for each D.
- Blocked on user decision: profile->settings nav/command mapping; clubs events/registration no defensible real surface.

### 2026-12-28 D69/P3 runtime mixed-provider proof (mother)

- Implemented real runtime adapter switching for button/badge (amazecc DS-variant vs plain native HTML adapter) via engine resolver + component slots; added plain provider/impls to bootstrap registry.
- Added Design & UX MixedProviderProof (apply/reset demo slots). Verified on localhost:3001 (browse CLI): same screen showed Slot A amazecc/neobrutalism.button and Slot B plain/plain.button after apply; reset restored amazecc.
- Gates: tsc PASS; vitest 4 files/17 tests PASS (uiEngineResolver/uiEngineRegistry/uiEngineMixedProvider/navHidingContract).
- Remaining: real Radix/Base-UI adapters, per-surface Anas/minimalist parity, full settings matrix, P4 UX pattern modules, full visual matrix + council audits.

### 2026-12-28 D70/P2 SimplifiedMobileHome header parity (mother)

- DS-tokenized/Anas-aligned SimplifiedMobileHome top app bar (avatar/greeting/actions) using semantic DS tokens (border-border-ink/bg-surface/text-text-heading/shadow-brutal-sm/font-display-label); preserved handlers/gating.
- Gates: tsc PASS; vitest 3 files/15 PASS; localhost:3001 HTTP 200.
- Remaining: full SimplifiedMobileHome section parity + other surfaces/nav/dashboard; P4/P5/P6 audits.

### 2026-12-29 D73/P3-P6 shell + engine extension port (mother)

- D73: three selectable shell experiences (Classic, Anas Neobrutalism, UniCC Minimalist) via persisted design-system ID + shell registry; accessible picker; DashboardRoute/GatedScreen/lazy loading preserved.
- D74-D80 batch: engine extension seam (register/unregister custom DS, registry-aware resolver compatibility/fallback), settings helpers (UX options, screen DS/UX/variant overrides, reset), route->canonical ScreenId resolver, midnight theme runtime wiring, brand-sidebar teal scoped to neobrutalism, dialog empty title/description placeholder removal, more/feedback exposed to App Library search, App Library midnight option.
- Gates (parent commits): tsc PASS; targeted vitest PASS (23 files/131 tests + themeMidnight/routeReachability/dialogA11y/shellRouteReachability suites); curl https://localhost:3001 => HTTP 200.
- Remaining: BottomSheet modal semantics/focus trap, FeedbackModal form labels/radiogroup, settings variant option derivation, full 3 DS x light/dark/midnight x mobile/desktop visual matrix, Base UI adapter/lazy provider loading, broad palette drift, clubs events/registration, nav/command mapping ambiguities.
