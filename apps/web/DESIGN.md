---
name: "Ma3afer (معافر)"
description: "Electric cyan and flare-orange RTL editorial learning system for Egyptian General Secondary students."
colors:
  canvas: "#18ddf0"
  canvas-deep: "#0cb8c9"
  cyan-display: "#22eafa"
  ink: "#052029"
  ink-soft: "#093542"
  flare-slab: "#a82402"
  flare-action: "#f25824"
  flare-active: "#ff5e2b"
typography:
  display:
    fontFamily: "'Noto Kufi Arabic', Tahoma, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 900
    lineHeight: 1.3
    letterSpacing: "0em"
  headline:
    fontFamily: "'Noto Kufi Arabic', Tahoma, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 900
    lineHeight: 1.375
    letterSpacing: "0em"
  title:
    fontFamily: "'Noto Kufi Arabic', Tahoma, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.375
    letterSpacing: "0em"
  body:
    fontFamily: "'Noto Naskh Arabic', 'Noto Kufi Arabic', Tahoma, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.625
    letterSpacing: "0em"
  label:
    fontFamily: "'Noto Kufi Arabic', Tahoma, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.33
    letterSpacing: "0em"
rounded:
  none: "0px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  base: "16px"
  lg: "20px"
  xl: "24px"
  2xl: "32px"
  3xl: "48px"
components:
  button-default:
    backgroundColor: "{colors.flare-action}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "10px 24px"
    height: "44px"
  button-default-hover:
    backgroundColor: "{colors.flare-slab}"
    textColor: "{colors.cyan-display}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "10px 24px"
    height: "44px"
  button-outline-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.canvas}"
  button-inverted:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.canvas}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "10px 24px"
    height: "44px"
  button-inverted-hover:
    backgroundColor: "{colors.flare-action}"
    textColor: "{colors.ink}"
  badge-default:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "4px 12px"
  badge-flare:
    backgroundColor: "{colors.flare-action}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "4px 12px"
  badge-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.canvas}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "4px 12px"
  badge-alert:
    backgroundColor: "{colors.flare-slab}"
    textColor: "{colors.cyan-display}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "4px 12px"
  input-field:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "10px 12px"
  input-field-compact:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "8px 12px"
  card:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "20px"
  card-recessed:
    backgroundColor: "{colors.canvas-deep}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "16px"
  banner-status:
    backgroundColor: "{colors.flare-action}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
  banner-alert:
    backgroundColor: "{colors.flare-slab}"
    textColor: "{colors.cyan-display}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
  confirm-strip:
    backgroundColor: "{colors.flare-action}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "6px 12px"
  nav-bar:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "16px 32px"
  workspace-slab:
    backgroundColor: "{colors.flare-slab}"
    textColor: "{colors.cyan-display}"
    typography: "{typography.headline}"
    rounded: "{rounded.none}"
    padding: "20px 28px"
  workspace-tab:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "10px 20px"
  workspace-tab-hover:
    backgroundColor: "{colors.canvas-deep}"
    textColor: "{colors.ink}"
  workspace-tab-active:
    backgroundColor: "{colors.flare-slab}"
    textColor: "{colors.cyan-display}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "10px 20px"
  glossary-tab:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.title}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
  glossary-tab-active:
    backgroundColor: "{colors.flare-slab}"
    textColor: "{colors.cyan-display}"
    typography: "{typography.title}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
  glossary-panel:
    backgroundColor: "{colors.flare-action}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "16px"
  health-panel:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
---

# Design System: Ma3afer (معافر)

<!-- impeccable:design-map -->
Name: Ma3afer (معافر)
Colors: primary: canvas #18ddf0; secondary: flare-slab #a82402; neutral: ink #052029; primary: canvas-deep #0cb8c9; primary: cyan-display #22eafa; secondary: flare-action #f25824 (+2 more in the sidecar)
Fonts: Noto Kufi Arabic (display, headline, title, label); Noto Naskh Arabic (body)
Type sizes: display 2.75rem, headline 1.875rem, title 1.125rem, body 1rem, label 0.75rem
Spacing: xs 4px, sm 8px, md 12px, base 16px, lg 20px, xl 24px, 2xl 32px, 3xl 48px
Radius: none 0px
North Star: "The Electric Duotone Broadsheet"
Rules:
- The Zero-Achromatic Rule. Never use pure white (`#ffffff`), pure black (`#000000`), or neutral gray anywhere in the interface; every light highlight is cyan and every dark ink is Cyan-Midnight (`#052029`).
- The Burnt-Slab Polarity Rule. Foreground content on Burnt Flare Slab (`#a82402`) must always use High-Luminance Cyan Display (`#22eafa`), whereas Flare Orange (`#f25824`) always takes Cyan-Midnight Ink (`#052029`) foregrounds to guarantee legible contrast across both warm re...
- The Zero-Tracking Arabic Rule. Keep `letter-spacing` at `0em` (`tracking-normal`) on all Arabic display, body, and label styles; positive letter-spacing breaks cursive Arabic glyph connections.
- (+5 more)
Don't:
- Don't introduce pure white (`#ffffff`), pure black (`#000000`), neutral gray surfaces, or soft pastel SaaS backgrounds.
- Don't apply `box-shadow`, `backdrop-filter: blur(...)`, or rounded pill/card corners (`border-radius > 0`) to any component.
- Don't apply positive `letter-spacing` (`tracking-wide` / `tracking-wider`) to Arabic Kufi or Naskh text.
- Don't place dark Cyan-Midnight Ink (`#052029`) text directly on Burnt Flare Slab (`#a82402`) or pale cyan text on Flare Orange (`#f25824`).
- Don't fabricate placeholder metrics, student counts, or decorative charts inside telemetry panels when real backend data is absent.
- Don't introduce floating modal dialogs, translucent backdrop overlays, or toast popups for destructive confirmations or form validation; keep all feedback and confirmations inline within the bordered broadsheet flow.
Components (11): Buttons, Chips, Interactive Glossary Rail, Auth Session Panel, Error Broadsheet, Primary Button, Outline Button, Inverted Button, Status Badges, Editorial Card, RTL Masthead Navigation
Map: src/app/icon.svg
Map: src/components/ui/button.tsx
Map: src/components/ui/badge.tsx
Map: src/components/onboarding/OnboardingFlow.tsx
Map: src/components/admin/catalog-form-helpers.ts
Map: src/components/admin/CatalogDeleteControl.tsx
Map: src/components/devices/DevicesSettingsView.tsx
Map: src/components/landing/LandingPageView.tsx
Full: .impeccable/design-full.md (read a section when you need its detail)
