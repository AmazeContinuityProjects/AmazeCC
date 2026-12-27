# Swarm board — framer-motion → CSS + Web Components migration

Format: **[n | YYYY-MM-DD] KIND → to — author (subject)**

**[1 | 2026-12-24] DONE_VERIFIED → FM-0 — mother (ThemeToggle/EventHubTab/CommunityFeed/FreeClassroomsTab migrated off framer-motion, commit b6bb9573)**
**[2 | 2026-12-24] REQUEST → workers — mother (wave 1 FM-1..FM-10 + WC-1 pilot dispatched; drag/parallax/LazyMotion clusters deferred per register)**
**[3 | 2026-12-24] DONE_VERIFIED → FM-1..FM-10 — mother (all non-BottomSheet framer-motion usages migrated to CSS; tsc + eslint clean with 0 errors)**
**[4 | 2026-12-24] DONE_VERIFIED → WC-1 — mother (native light-DOM <amaze-list-skeleton> custom element + React wrapper; SSR-identical; 5 next candidates logged)**

**[5 | 2026-12-27] REQUEST ? workers � mother (batch 1: D1 (brand.css port + globals.css import/font cleanup), D2 (badge destructive variant), D3 (button destructive variant) dispatched; register: docs/WEB_PARITY_DRIFT_REGISTER.md)

**[6 | 2026-12-27] DONE_VERIFIED ? worker-d1, worker-d2, worker-d3 � mother (Batch 1 D1-D3 + remediation: brand.css port, badge/button destructive token renames, border/heading rule cleanup; tsc exit 0, lint 0 errors / 1534 pre-existing warnings, vitest mobileGlobalCss 7 + uiTokens-layout 6 + zinc-palette-binding 39 passed; Critic PASS on re-audit)**
