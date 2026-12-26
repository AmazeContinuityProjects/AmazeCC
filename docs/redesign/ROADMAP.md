# AmazeCC redesign — roadmap

What is left, in the order to do it. Each item has a **Done when** list: do
not call an item finished until every box is true and you have looked at
the screenshots. Rules and how-to: `HANDOFF.md`. Design rules: `design/`.

Status: ✅ done · 🟡 partly · ⬜ not started. Last updated 2026-11-19 (late).

**Current priority:** [audit findings and page-by-page review](AUDIT_2026-11-19.md).
Per-category privacy has confirmed functional defects and is not complete.
Older status rows and unchecked criteria below need reconciliation; they are
historical context, not proof of current completion.

| #   | Item                                 | Status                                                      | Size |
| --- | ------------------------------------ | ----------------------------------------------------------- | ---- |
| R1  | Landing page                         | ✅                                                          | M    |
| R2  | FFCS planner bugs                    | ✅ (planner polish 🟡)                                      | L    |
| R3  | Attendance screens                   | 🟡 (calendar, side card, count predictor)                                    | M    |
| R4  | Onboarding steps                     | ✅                                                          | S    |
| R5  | Demo data lost on reload             | ✅                                                          | S    |
| R6  | Remaining screens (codemod + polish) | 🟡 (all files codemodded)                                   | XL   |
| R7  | "Night" pitch-black theme            | ✅                                                          | S    |
| R8  | Uppercase display titles on cards    | ✅ decided: no                                              | S    |
| R9  | Move brand layer into AmazeUI        | ⬜ (needs user OK)                                          | M    |
| R10 | Remove bridges, final lint           | ⬜                                                          | M    |
| R11 | Accessibility pass                   | 🟡 (keyboard/zoom core checked; specialised dialogs remain) | S    |
| R12 | Screenshot script polish             | ✅                                                          | S    |

Done so far (see `HANDOFF.md` §3 for commits): tokens, logos, primitives,
app shell, Home, course side card, Modules sheet, spotlight search, sync
pill, first-sync + welcome, Fresher hub, dropdowns, shared Button, theme
switch, motion.

---

See **[NEXT_STEPS.md](NEXT_STEPS.md)** for the prioritised to-do list (2026-11-19).

## R1 · Landing page (user priority)

Files: `components/custom/app/GuestExperience.tsx` (hero + top nav),
`components/custom/landing/LandingSections.tsx` (`sec-problem`,
`sec-features` with `Tilt3DCard`, `sec-timeline`, `sec-roadmap`, `sec-faq`).
Today: purple gradient headline, indigo buttons, hero fills a third of the
screen, generic stats row. Before shots: `screens/live-before-*`.

Plan: logo lockup + "Your campus companion"; Space Mono uppercase headline;
one sentence; primary **Try the demo**, secondary **Sign in with VTOP**;
trust line ("Your password never leaves this device"). Real phone + desktop
screenshots of Home in ink-edged frames. Features as a grid of brutal cards
that each show a real mini UI (attendance with the 75% line, a timetable
day, OD hours, FFCS). Drop the 3D tilt cards and fake stats. Shorter
problem/timeline/roadmap; FAQ as 44px accordion rows. Top nav: logo, 3–4
anchors, theme, Try demo, Get started; phone = menu sheet. Footer with
links, privacy, terms.

Done when:

- [ ] No gradient, glass, blur, indigo or emoji anywhere on `/`
- [ ] Hero shows the product (real screenshot), not abstract art
- [ ] "Try the demo" works from hero and nav; "Get started" opens sign-in
- [ ] Looks right at 360 / 768 / 1440 px, light and dark, no horizontal scroll
- [ ] Lighthouse accessibility ≥ 95; all images have alt text
- [ ] Before/after screenshots added to `screens/`

**v2 ("masterpiece" pass, 2026-11-19).** Colour-flooded sections (coral,
ochre, sage, mint, teal, orange), ticker bands, a cycling colour word in the
hero, floating stickers + mouse parallax, scroll reveals, count-ups, a bento of
live mini UIs, a closing ochre CTA. Motion is CSS in `brand.css` ("Landing page
motion") + `landing/LandingMotion.tsx`, off under reduced motion. Extra fixed
colours: `coral`, `orange`, `mint`, `obsidian` (ink text ≥ 5:1 on all).

**Campus art.** The user's illustrations: `public/landing/campus-day.webp`
(light) and `public/landing/campus-night.webp` (dark, lit windows and stars),
now the **hero background** (picked by CSS), under a flat page-colour wash
(`bg-background/60`, dark `/45`) with the headline on a solid brand card. Replace
them in place to update; keep ~1670×940, WebP quality ~80.

## R2 · FFCS planner bugs ("bugging so much", demo and real)

A debugging project first, styling second. Files:
`exams/FFCSTimetableTab.tsx` (4.7k lines),
`exams/FFCS/components/FFCSGuidedSelector.tsx` (5.4k lines), `exams/FFCS/*`,
standalone route `app/ffcs/`.

1. Ask the user for exact repro steps (what they click, what goes wrong).
2. Make the three FFCS tests in the baseline pass: `ffcsTab.render`,
   `ffcsClassmates.render`, `ffcsClassmates` (they probably show real breakage).
3. Reproduce in demo and with `LOGIN=1`; record console errors (`shot.mjs`
   prints `EXC` / `CERR`).
4. Check the fixed `.ffcs-bottom-bar` (z-240) against the new teal bottom bar
   and `BrandSheet` (see `.dashboard-shell:has(.ffcs-bottom-bar)` in `globals.css`).
5. Before changing behaviour in `FFCSGuidedSelector`, group its state
   (reducer or context); cards read 13–38 pieces of state each.
6. Then restyle with `brandify.py --status` and hand polish.

Progress (2026-11-19):

- Typing lag fixed: search fields use `shared/DebouncedSearchInput`
  (typing "BCSE" ~460ms -> ~32ms; results capped at 40 with a count note).
- Header simplified: Share, theme, and one "More" menu (`Planner options`).
- Course colours: `lib/courseColors.ts` maps the stored legacy keys to a
  brand palette (keys unchanged, so saved plans keep their colours).
- Opens in a new tab from the app (`navigateToFFCSPlanner`, same tab when
  pop-ups are blocked or in an installed PWA); sidebar and Modules entries
  carry a "New tab" marker.
- Standalone `/ffcs` page: sticky teal brand top bar ("FFCS planner" tag,
  Open AmazeCC / Sign in, theme), content max 1440px with 16/32px margins,
  brand footer. Works signed out.
- Still to do: ~139 off-spec classes inside the planner; the guided
  selector; the baseline FFCS tests below.

Done when:

- [ ] Every repro the user gave is fixed and has a test
- [x] The FFCS baseline tests pass (2026-11-19: ffcsClassmates expected the
      old `auth: "vtop"` contract; 3a078cc0 moved it to Amaze ID. Baseline now 15:
      oauth2, social-* x6 files, syncNotificationRedesign — a teammate's Social /
      Amaze ID work, not redesign)
- [ ] No console errors through a full plan → generate → save flow, demo and real
- [x] Bottom bars do not overlap on phones (no app bottom bar on /ffcs; checked 390)
- [ ] Planner restyled; screenshots at three widths, both themes

## R3 · Attendance

Files: `components/custom/attendance/*` (~530 off-spec classes). The course
side card (`DesktopCourseDetail.tsx`) is done and is the pattern to follow.
Fix R5 first so the demo shows data after reload.

Done when:

- [ ] Course list: %, bar with the 75% line, "Can skip N" / "Attend next N" in words
- [ ] Course detail: big %, a plain sentence, what-if tiles, Present/Absent badges
- [ ] Calendar/heatmap and OD screens follow the reference mock
- [ ] Faculty names via `facultyDisplayName()`
- [ ] Checked with the real account and the demo, three widths, both themes

## R4 · Onboarding steps

File: `components/custom/onboarding/AmazeOnboardingFlow.tsx`.

Done when:

- [x] Desktop left column is not empty (step list 01–05 with Now/Done)
- [x] Step progress is a clear bar and "STEP 2 OF 5", not tiny dots
- [x] Selected tiles use sage fill + ink edge + small shadow; toggles use `Switch`
- [x] One primary button per step; no icon wells in step headers
- [ ] Walked through end to end in light and dark

## R5 · Demo data lost after reload

Enter demo, reload: Home shows "0 of 0 attended" and Attendance is blank
(also on amazecc.com). Likely the restored semester id (current term from
`config.json`) does not match the demo data's `CH20252605`.

Done when:

- [ ] Demo survives a reload with the same numbers
- [ ] A test covers it
- [ ] `shot.mjs` no longer needs `NO_RELOAD=1` for demo

## R6 · Remaining screens

**Status 2026-11-19 (late):** mechanical pass done on every file
(287 old classes left, from 9,805). Left: always-dark overlays (scanner
camera, tooltips, image viewers) and classes built in JS; hand layout
work (icon wells, one hero per card) per screen is still open. The
`summary-row` hero is on ~16 pages. Hand-checked so far: Home,
Attendance calendar, Academics list, Exam schedule, Grade history,
Curriculum, Payments, Libraries, Bus routes, Free classrooms, Mess menu,
Student report, grades sheet, onboarding, sign-in.

9,805 old-style classes in 216 files on 2026-11-19 (recount command in
`HANDOFF.md` §5). Biggest: `exams/` 3,463 · `header/` 750 (ProfilePage 572) · `hostel/` 628 · `attendance/` 531 · `social/` 490 · `tasks/` 479 ·
`app/` 427 (`useAppCommands` 344) · `shared/` 417 · friend finder ~490 ·
`feedback/` 286 · timetable, libraries, tools, clubs, profile, events,
qbank, legal pages ~1,300.

Per screen:

1. `python3 scripts/redesign/brandify.py <files> --status` (add `--forced-dark` for always-dark screens).
2. Hand fixes: remove icon wells and emoji, pills → badges/buttons, one hero per card, words for status, drop noise.
3. Update tests that pinned old classes (keep intent).
4. Screenshots three widths × two themes; commit per screen or area.

Done when (per screen): lint gate in `design/AI_CONTRIBUTOR_GUIDE.md` prints
`clean` for its files, and it has been looked at in both themes.

## R7 · "Super dark" theme (user request)

An extra option next to Light and Dark, not a replacement. Near-black page
(`#000`–`#050606`), cards `#0D1010`, bright teal or ochre edges, same fills,
shadows in a visible colour (black vanishes on black). Implement as a
`.black` class on `<html>` that also gets `dark:` variants, and a third
choice in the theme switches (sidebar footer, Modules sheet, settings).

Done when:

- [x] `contrast.py` extended with a `.black` block and passing
- [x] Theme choice persists; system "dark" still maps to the obsidian dark
- [x] Sidebar/bottom bar still read as the brand teal panel

Done 2026-11-19: next-themes `night` maps to the `dark` class (all dark:
styles apply) and `NightThemeSync` + an inline head script add `night`,
which swaps page/card/edge/shadow tokens (`.dark.night` in brand.css).
Choices in the sidebar footer (`theme/SidebarThemeSwitch`, compact cycle
button on the rail), Modules sheet, Profile > Appearance, command palette.
`shot.mjs` accepts `night` as the theme argument.

## R8 · Uppercase display titles

**Decided 2026-11-19: no.** Card titles are course names; on a 390px phone
they already truncate in mixed case ("Database Syste…") and caps are wider
still. Uppercase stays for page titles, section headings and short labels.

The reference mock uppercases card titles (course names, section titles).
Try it on Home class cards and section headers; check phone line lengths
(long course names) before rolling out.

## R9 · Move the brand layer into AmazeUI (needs the user's go-ahead)

`brand.css` tokens → `ui/src/tailwind.css`; `BrandBackButton` → AmazeUI
`BackButton`; `BrandSheet` → `AppLibrary`; Sidebar item classes; shared
`Button`. Only after the user allows publishing `@amazecontinuityprojects/amazeui`.

## R10 · Remove bridges

Once R6 is done: delete the zinc/gray/slate/indigo bridges in `brand.css` /
`globals.css`, the `.card-surface`/`.surface-card` aliases, the deprecated
settings keys, and stale `frontend/docs/*` design notes. Run the lint gate on
the whole `src/`.

## R11 · Accessibility pass

**Status 2026-11-19:** `shot.mjs A11Y=1` probe (unnamed controls, unlabeled
fields, images without alt, aria-current) is clean on Home (desktop +
phone), Academics, Attendance, Payments, Libraries, Free classrooms,
Faculty schedule, Hostel, Find classmates, Paper scanner, Transport.
Sheets/dialogs (BottomSheet, BrandSheet) trap focus and restore it
(`lib/useFocusTrap.ts`, tested). Reduced motion covers Tailwind keyframes
(brand.css) as well as Framer. Still to do: keyboard walk of the sidebar
and spotlight by hand; 200% zoom check; the other role="dialog" panels
(OptionPicker, CommandPalette, FFCS settings) use their own focus code.

**Manual core check, 2026-11-19:** Home sidebar tab order reaches the sidebar
controls, account settings, theme, then page controls in a sensible order.
The command palette starts on its Close control and tabs only through palette
options. The 200% equivalent (720px CSS viewport from a 1440px desktop) has no
overlap or clipped controls on Home. `shot.mjs` now supports `KEY_WALK=N` and
`ONLY_ZOOM=1` so this can be repeated. The specialised dialog follow-up remains.

**Dialog audit, 2026-11-22:** OptionPicker, CommandPalette and FFCS settings
trap focus and close on Esc. BrandSheet (the Modules sheet) trapped focus
but had no Esc; it now closes on Esc while focus is inside it. The
credential editor sits inside a trapping sheet. Bottom bar fits at 320px.

Keyboard order in sidebar, sheets and spotlight; focus trapped in dialogs;
`aria-current` on all nav; reduced motion on every animated screen; 200%
zoom without overlap; screen-reader labels for all icon buttons.

## R12 · Screenshot script polish

**Done 2026-11-19:** `ROUTE=/path/` opens a URL after demo sign-in;
`CONSOLE_OUT=file.log` appends every exception/console.error; `A11Y=1`
probe; `CLICK_TEXTS="A|B"` click sequence (`DEBUG_CLICK=1`); theme
argument accepts `night`. `fullpage.mjs FIND_OVERFLOW=1`.

Done: `navLabel` now prefers `[data-sidebar-nav]` and bottom-nav buttons
(use `PRE_W=1440` so the sidebar shows labels when clicking). Left: a
`--route` option and saving console errors to a file (`console.mjs` prints them).

## Owner review 2026-11-28 (done)

All on `redesign`, pushed to `fork/redesign` and `fork/main`:

- [x] Font roles (Bricolage titles, Caveat accents, DM Sans sentence-case labels)
- [x] Hostel Hub rebuilt; fabricated contacts removed; no emojis in UI
- [x] Exam Schedule folds finished papers; Home "Lowest …" fits
- [x] Desktop Home: page + "Your day" panel; course opens in the panel
- [x] Editable shortcuts; "Week" button; Search + Sync beside the greeting
- [x] "Updated …" on Libraries and Hostel; skeletons for FFCS and peer timetable
- [x] FFCS empty plan "Start your plan"
- [x] Pull to sync, iOS edge swipe back, haptics, page fade
- [x] Onboarding backdrop, honest "Soon" labels, theme choice
- [x] Calendar export (.ics) and timetable image sharing
- [x] Encrypted reminders client + API (API deploy pending, see HANDOFF §7)
- [x] Test suite green; `npm run check:demo`
- [x] Demo: current dates, full marks, exams match calendar, sample tasks

Still open: per-page code splitting (Lighthouse), real-device check of pull
to sync / haptics / swipe back / share target, API deploy for reminders.
