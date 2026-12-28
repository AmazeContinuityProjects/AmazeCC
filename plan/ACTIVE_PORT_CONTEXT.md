# Active shell-port context

## User goal

Port the complete UniCC shell from `C:\Users\sugee\Github\AmazeContinuityProjects\UniCC` and the current Anas redesign shell from `C:\Users\sugee\Github\AnasAfreen123\amazecc` into AmazeCC. Offer Classic (current), UniCC Minimalist/Nostalgic, and Anas Neobrutalism as real selectable UI/UX experiences. Keep application screens/data behavior shared and compose locally from registered shell/primitives so switching is seamless and does not require server-side UI generation. Preserve Classic. Work in cohesive batches; do not pause for approval at every tiny edit.

## Live checkout facts (2026-12-28)

- Target: `C:\Users\sugee\Github\AmazeContinuityProjects\AmaenCC-ui-ux`, branch `ui-ux-composables`, HEAD `037a0dd5` (`D70/P2: tokenized KanbanView and FocusPage neutrals to DS tokens`), clean at inspection.
- Original `AmazeCC` checkout is on `fix/codeql-vault-explicit-api` with many unrelated dirty files; do not touch or reset it.
- UniCC source: branch `main`, HEAD `b187bcd`, clean.
- Anas source: branch `entry-polish`, HEAD `d596818b`, clean.
- Target already declares `classic`, `neobrutalism`, and `minimalist` in `src/lib/designSystem/variants.ts`; root design-system selection persists via `src/lib/designSystem/registry.ts`; `Dashboard` lazy-loads feature screens; `NavigationTabs` contains existing rounded/modern nav modes and is the current high-coupling shell integration point.
- The current `plan/` remains the architectural source of truth; `plan/06-execution-plan.md` requires gates/council/register for substantive work.

## Execution constraint

Use multiple subagents for non-overlapping source audits/implementation units, then integrate and run mother-owned typecheck, targeted tests, and visual smoke. For UniCC, map the three primary tabs to target attendance/academics/hostel, settings to target Profile→Settings, and reload to the existing sync action; keep all other target routes reachable through the existing Modules/App Library and search. This context was written from live checkout inspection; older conversation summaries are historical, not authoritative.
