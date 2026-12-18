---
name: AmazeCC
description: A calm, mobile-first student operating system that turns scattered university portals into one fast command center.
colors:
  background: "oklch(0.982 0.004 247)"
  surface: "oklch(1 0 0)"
  surface-secondary: "oklch(0.965 0.005 247)"
  surface-tertiary: "oklch(0.935 0.008 247)"
  surface-raised: "oklch(1 0 0)"
  border-muted: "oklch(0.88 0.008 247)"
  border-strong: "oklch(0.78 0.011 247)"
  text-heading: "oklch(0.18 0.026 255)"
  text-primary: "oklch(0.25 0.024 255)"
  text-secondary: "oklch(0.42 0.023 255)"
  text-muted: "oklch(0.52 0.02 255)"
  theme-accent: "#0ea5e9"
  theme-accent-deep: "#0284c7"
  neon-pink: "#ff2bd6"
  forest: "#059669"
  rose: "#e11d48"
  amber: "#d97706"
  success: "oklch(0.47 0.135 152)"
  warning: "oklch(0.58 0.142 72)"
  danger: "oklch(0.52 0.2 27)"
  info: "oklch(0.52 0.16 255)"
typography:
  display:
    fontFamily: "DM Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 900
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "DM Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 900
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "DM Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    letterSpacing: "0.08em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  sheet: "28px"
  panel: "32px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  3xl: "48px"
  4xl: "64px"
components:
  button-primary:
    backgroundColor: "{colors.theme-accent}"
    textColor: "#ffffff"
    rounded: "{rounded.sm}"
    height: "40px"
    padding: "0 24px"
  button-primary-hover:
    backgroundColor: "{colors.theme-accent-deep}"
    textColor: "#ffffff"
    rounded: "{rounded.sm}"
    height: "40px"
    padding: "0 24px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.sm}"
    height: "40px"
    padding: "0 16px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "#ffffff"
    rounded: "{rounded.sm}"
    height: "40px"
    padding: "0 16px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.lg}"
    padding: "24px"
  badge:
    backgroundColor: "{colors.surface-secondary}"
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.sm}"
    padding: "4px 8px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "0 12px"
  page-header:
    backgroundColor: "{colors.surface-secondary}"
    textColor: "{colors.text-heading}"
    rounded: "{rounded.lg}"
    padding: "18px 24px"
---

# Design System: AmazeCC

<!-- impeccable:design-map -->

Name: AmazeCC
Colors: primary: theme-accent #0ea5e9; neutral: background oklch(0.982 0.004 247); success: success oklch(0.47 0.135 152); warning: warning oklch(0.58 0.142 72); danger: danger oklch(0.52 0.2 27) (+6 more in the sidecar)
Fonts: DM Sans (display, headline, title); Geist (body, label)
Type sizes: display 2rem, headline 1.5rem, title 1.25rem, body 1rem, label 0.75rem
Spacing: xs 4px, sm 8px, md 12px, lg 16px, xl 24px, 2xl 32px, 3xl 48px, 4xl 64px
Radius: sm 8px, md 12px, lg 16px, xl 24px, sheet 28px, panel 32px
North Star: "The Calm Command Center"
Rules:

- The Token-Only Rule. No hardcoded color in a component.
- The One-Accent Rule. One accent per screen.
- The Meaning Rule. Green / amber / red are attendance and status language (safe / watch / critical) first.
- The Six-Sizes Rule. Display 32 / Heading 24 / Subheading 20 / Body 16 / Caption 14 / Label 12 — nothing between, nothing beyond.
- The Heavy-Heading Rule. Headings are `font-black` in DM Sans with tight tracking (`tracking-tight`); body copy never borrows that weight.
- The Flat-At-Rest Rule. Surfaces are flat at rest; a shadow is a response to state (hover, focus, elevation) or a genuine overlay.
  Elevation:
- Resting card / row / input: shadow-2xs
- Interactive tile / raised surface: shadow-xs
- Floating control: shadow-sm
- Overlay: shadow-2xl
- Card interior: .card-surface
  Don't:
- Don't introduce a new color, hardcoded hex, new card style, new button style, new spacing scale, or new shadow system.
- Don't use `rounded-3xl`, `rounded-[18px]`, `rounded-[22px]`, custom `shadow-[…]` values, or off-scale spacing.
- Don't use leaf/plant icons, botanical illustrations, random blobs, or irregular navigation — "organic" affects atmosphere only.
- Don't make the interface feel corporate, enterprise, futuristic, gaming-oriented, or social-media-like.
- Don't add a seventh font size, use decorative illustration over comprehension, or let a design choice win over usability or consistency.
  Do:
- Do reuse an existing component, token, spacing step, shadow, or type role before adding anything new.
- Do keep the mobile viewport at 85% initial scale, respect `env(safe-area-inset-*)`, and give small icon buttons a 44px hit area (`.hit-expand`).
- Do use the six radius steps (8 / 12 / 16 / 24 / 28 / 32px) and the eight spacing steps (4–64px) exactly.
- (+3 more)
  Components (11): Buttons, Chips & Badges, Navigation, Primary Button, Secondary Button, Ghost Button, Danger Button, Surface Card, Semantic Badge, Text Input, Page Header
  Map: src/components/custom/shared/BottomSheet.tsx
  Map: src/lib/uiTokens.ts
  Map: src/components/ui/
  Full: .impeccable/design-full.md (read a section when you need its detail)
