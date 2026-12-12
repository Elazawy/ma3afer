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

## Overview

**Creative North Star: "The Electric Duotone Broadsheet"**

Ma3afer's visual system translates Egyptian General Secondary study into a high-voltage Arabic editorial print sheet. Rather than softening education behind pale SaaS cards and pastel gradients, the interface behaves like a two-ink risograph broadsheet: saturated electric cyan paper cut by hard midnight-cyan rules, burnt flare-orange display slabs, and crisp architectural columns designed natively for right-to-left Arabic reading.

Every surface, border, and state change operates strictly within this duotone polarity. Depth comes from ink contrast, hard 2px geometric partitions, slight angular tension on display slabs, and diagonal stripe telemetry rather than ambient shadows or blurred glass.

**Key Characteristics:**
- High-contrast Mondo duotone palette pairing Electric Cyan (`#18ddf0`) with Flare Orange (`#f25824` / `#a82402`) and Cyan-Midnight Ink (`#052029`)
- Pure Arabic RTL-first spatial flow using logical CSS properties and zero-tracking Kufi/Naskh typography
- Sharp `0px` architectural corners framed by uniform `2px` solid ink borders and `//` technical delimiters
- Flat print elevation where interactive states trigger instant duotone channel swaps instead of drop shadows
- Zero-modal operational workflows pairing recessed Deep Electric Cyan (`#0cb8c9`) forms, Flare Orange inline confirmation strips, and Burnt Flare alert banners
- Lean, self-hosted static font and SVG primitives built for mobile-first PWA study under strict edge bundle limits

## Colors

The system operates as a strict two-channel duotone ink press—electric cyan versus flare orange, anchored by deep cyan-midnight ink with zero pure white or pure black anywhere on screen.

### Primary
- **Electric Cyan Canvas** (`#18ddf0`): Primary page ground, card and input fills, and inverted ink-panel text; establishes unmistakable brand saturation at rest.
- **Deep Electric Cyan** (`#0cb8c9`): Recessed tonal plane used for nested create/edit form containers, loading states, paired-track chips, and hover backgrounds on unselected onboarding role cards and workspace tabs.
- **High-Luminance Cyan Display** (`#22eafa`): Brightest cyan ink, reserved exclusively for foreground typography, SVG marks, inverted button borders, and hover text sitting directly on Burnt Flare Slab (`#a82402`) surfaces.

### Secondary
- **Flare Orange** (`#f25824`): Primary action fill for buttons, active definition drawers, selected onboarding role cards, active account highlight blocks, status/success notices (`role="status"`), inline confirmation strips, device slot counters, track tags, and healthy signal badges; always paired with Cyan-Midnight Ink (`#052029`) text.
- **Burnt Flare Slab** (`#a82402`): Deep burnt-orange display slab used for tilted hero headline blocks, flat workspace page title slabs, error broadsheet headers, active glossary and workspace tabs, alert and inline field validation banners (`role="alert"`), cooldown/degraded notices, `//` dividers, scrollbar thumbs, text selection backgrounds, and PWA theme metadata.
- **Hot Flare Orange** (`#ff5e2b`): High-energy flare step defined on `:root` and reserved for intense active highlights in the orange register.

### Neutral
- **Cyan-Midnight Ink** (`#052029`): Primary body and heading ink, universal `2px` architectural border color, keyboard focus outline color, and inverted header/footer/button ground.
- **Muted Midnight Ink** (`#093542`): Slightly lifted dark teal-ink step used for form input placeholder text (`placeholder:text-[var(--color-ink-soft)]`) and secondary dark-surface stratification.

### Named Rules
**The Zero-Achromatic Rule.** Never use pure white (`#ffffff`), pure black (`#000000`), or neutral gray anywhere in the interface; every light highlight is cyan and every dark ink is Cyan-Midnight (`#052029`).

**The Burnt-Slab Polarity Rule.** Foreground content on Burnt Flare Slab (`#a82402`) must always use High-Luminance Cyan Display (`#22eafa`), whereas Flare Orange (`#f25824`) always takes Cyan-Midnight Ink (`#052029`) foregrounds to guarantee legible contrast across both warm registers.

## Typography

**Display Font:** `'Noto Kufi Arabic', Tahoma, sans-serif` (self-hosted TTF weights `400`, `500`, `700`, `800`, `900`)
**Body Font:** `'Noto Naskh Arabic', 'Noto Kufi Arabic', Tahoma, sans-serif` (self-hosted TTF weights `400`, `700`)
**Mono/Telemetry Font:** System monospace stack (`font-mono font-bold tabular-telemetry`, isolated with `dir="ltr"` or `<bdi dir="ltr">`)

**Character:** Geometric Kufi headlines command authority with squared Arabic terminals and tight editorial cadence, while Naskh body copy slows the eye just enough for comfortable long-form Arabic reading across dense cyan and orange surfaces.

### Hierarchy
- **Display** (900, `1.85rem`–`2.75rem` / `44px` on desktop, `1.3` line-height): Hero broadsheet statements set inside tilted Burnt Flare Slab blocks.
- **Headline** (900, `1.25rem`–`1.875rem` / `20px`–`30px`, `1.375` line-height): Section titles, workspace page slabs, and error broadsheet headings preceded by the `//` editorial delimiter.
- **Title** (800–900, `1.125rem` / `18px`, `1.375` line-height): Card titles, grade headers, glossary tab labels, onboarding role titles, and structural feature headings.
- **Body** (700 bold default on cyan canvas; 400 regular inside dense glossary definitions, `0.875rem`–`1.125rem` / `14px`–`18px`, `1.625` line-height, `55ch`–`65ch` max width): Editorial descriptions, form input values, workspace subtitles, alerts, and curriculum summaries.
- **Label** (700–800, `0.75rem` / `12px`, `1.33` line-height, `0em` letter-spacing): Badges, track chips, form field labels, inline field error chips, navigation links (`0.75rem`–`0.875rem`), workspace tabs (`0.875rem`), and metadata keys.

### Named Rules
**The Zero-Tracking Arabic Rule.** Keep `letter-spacing` at `0em` (`tracking-normal`) on all Arabic display, body, and label styles; positive letter-spacing breaks cursive Arabic glyph connections.

**The Tabular Telemetry Rule.** Technical codes, endpoint paths (`GET /health`), emails, phone numbers, slugs, sort orders, slot ratios (`1 / 2`), HTTP status codes, and status timestamps must carry `tabular-nums` (`tabular-telemetry`) and explicit `dir="ltr"` (or `<bdi dir="ltr">`) isolation inside RTL layouts.

## Layout

Public landing content lives inside a centered `max-w-7xl` (`1280px`) broadsheet container with responsive inline padding (`16px` mobile, `24px` at `640px`, `32px` at `1024px`). On desktop (`1024px+`), the spread splits asymmetrically into a 12-column grid: a `7`-column primary editorial flow on the logical start (right in RTL) and a `5`-column utility/margin rail on the logical end (left in RTL), partitioned by a continuous `2px` logical start border (`border-s-2`) and `32px` start gutter stacking account session, glossary, and system health modules.

Authenticated workspaces (`WorkspaceFrame`) sit inside a tighter `max-w-5xl` (`1024px`) operational container using the same responsive inline padding (`16px` / `24px` / `32px`) and `32px` vertical rhythm (`py-8`). The student home screen reuses the `12`-column `7` / `5` split (`24px` gap), while onboarding, device settings, and admin catalog screens stack full-width `2px`-bordered bands (`24px`–`32px` vertical spacing) with `1`- to `4`-column responsive form grids. Standalone error routes (`ErrorBroadsheet`) center a single `max-w-2xl` (`672px`) module vertically in the viewport.

Spacing follows a crisp `4px`-based scale (`4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`, `48px`), favoring tight `12px`–`16px` internal cell padding inside bordered modules and generous `24px`–`48px` vertical separations between bands. Breakpoints follow `sm` (`640px`), `md` (`768px`), and `lg` (`1024px`).

### Named Rules
**The Logical-RTL Flow Rule.** All directional spacing, borders, alignment, and directional icons must use logical properties (`border-s-2`, `ps-8`, `text-start`, `border-inline-start`) and RTL-oriented transforms (`rtl:scale-x-[-1]` on directional icons like `LogOut`) so layout geometry flows naturally from right to left.

**The Asymmetric Column Split Rule.** Pair wide reading or profile bands (`7` columns) with dense, interactive margin tools (`5` columns) separated by a hard `2px` ink rule or crisp gutter rather than floating isolated cards in equal-width grids.

## Elevation & Depth

This system uses **zero drop shadows (`box-shadow: none`)** and **zero backdrop blur**. Visual hierarchy and layering are conveyed purely through saturated duotone plane contrast, continuous `2px` Cyan-Midnight Ink borders, `-1deg` rotational slab offsets on public hero display headers (with flush `0deg` slabs in operational workspaces and error sheets for dense task scanability), and tactile print textures (`.duotone-halftone` 8px dot matrix at 22% ink, plus `-55deg` diagonal stripe meters).

Within operational workspaces, surface depth steps strictly across four flat planes: Electric Cyan Canvas (`#18ddf0`) primary panels, Deep Electric Cyan (`#0cb8c9`) recessed inline create/edit forms and nested chips, Flare Orange (`#f25824`) active selections, notices, and inline confirmation strips, and Burnt Flare Slab (`#a82402`) page headers, active tabs, and blocking alerts. Interactive state transitions never lift elements with blurred shadows; hovering or selecting a control triggers an immediate duotone channel swap.

### Named Rules
**The Flat-Print Depth Rule.** Surfaces remain completely unshadowed at rest and in motion; communicate priority and state exclusively through border weight, color-channel inversion, and print pattern contrast.

**The Zero-Modal Inline Action Rule.** Never open floating modal dialogs, translucent backdrops, or toast overlays for destructive confirmations or form feedback; swap destructive controls inline into a `2px`-bordered Flare Orange (`#f25824`) confirmation strip (`inverted` confirm + `outline` cancel), surface success in Flare Orange status banners (`role="status"`), and render errors or cooldowns in Burnt Flare Slab (`#a82402`) alert banners (`role="alert"`).

## Shapes

Every interactive control, text input, select menu, tab, container, badge, meter, and custom scrollbar enforces strict `0px` corner radii (the sole rounded mark is the standalone OS-launcher PWA app icon asset in `src/app/icon.svg`). Structural separation relies on uniform `2px solid #052029` borders, with `1px solid #052029` reserved exclusively for compact inline track tags, mobile navigation top dividers, and compact inline field validation error chips.

Recurring visual signatures include the `//` double-slash editorial delimiter before headings and links, `-1deg` skewed hero display slabs, flush `0deg` workspace header slabs, and `-55deg` repeating diagonal stripes (`10px` stripe over a `20px` cycle) for live system telemetry meters.

## Components

Components are engineered as sharp, high-contrast architectural blocks with instantaneous color-channel states and explicit `2px` keyboard focus outlines.

### Buttons
Sharp rectangular action blocks (`src/components/ui/button.tsx`) with crisp `2px` ink borders and `150ms` color transitions.
- **Shape:** Zero-radius crisp rectangle (`0px` radius, `2px solid #052029` border).
- **Default (Primary):** Flare Orange (`#f25824`) ground with Cyan-Midnight Ink (`#052029`) bold label; `10px 24px` padding (`44px` min height) at default size, `6px 16px` (`36px` min height) for `sm`, `12px 32px` (`52px` min height) for `lg`.
- **Hover / Focus / Disabled:** Default shifts to Burnt Flare Slab (`#a82402`) with High-Luminance Cyan Display (`#22eafa`) text; focus displays a `2px solid #052029` outline with `2px` offset; disabled buttons drop to `50%` opacity with `pointer-events: none`.
- **Outline / Inverted:** `outline` sits transparent on cyan and fills with Cyan-Midnight Ink (`#052029`) + Electric Cyan (`#18ddf0`) text on hover; `inverted` pairs a Midnight Ink ground and High-Luminance Cyan (`#22eafa`) border, flipping to Flare Orange (`#f25824`) + Midnight Ink on hover.

### Chips
Compact status badges (`src/components/ui/badge.tsx`), inline curriculum track tags, and paired-track management pills that stay strictly rectangular.
- **Style:** `0px` radius, `2px` Cyan-Midnight Ink border (`1px` on compact inline track tags), `4px 12px` padding, `12px` bold Kufi typography (`0em` tracking).
- **Variants:** `default` (Electric Cyan canvas + Midnight Ink), `flare` (Flare Orange + Midnight Ink), `ink` (Midnight Ink + Electric Cyan), and `alert` (Burnt Flare Slab + High-Luminance Cyan Display).
- **Paired-Item Chips:** Admin grade-track associations wrap an item label, a `flare` system badge, and an `sm` `outline` unlink button inside a `2px`-bordered Deep Electric Cyan (`#0cb8c9`) container (`6px 12px` padding).

### Inputs & Form Controls
High-contrast flat rectangular fields (`src/components/onboarding/OnboardingFlow.tsx`, `src/components/admin/catalog-form-helpers.ts`) built for Arabic RTL entry and LTR tabular codes.
- **Shape & Colors:** `0px` radius, `2px solid #052029` border, Electric Cyan Canvas (`#18ddf0`) fill, Cyan-Midnight Ink (`#052029`) bold Naskh text, and Muted Midnight Ink (`#093542`) placeholders.
- **Sizing:** Standard onboarding inputs and `<select>` menus use `10px 12px` padding (`16px` bold Naskh); dense admin catalog inputs use `8px 12px` padding (`14px` bold Naskh). Phone, slug, and sort-order fields apply `dir="ltr"`, `tabular-telemetry`, and `text-start`.
- **States & Containers:** Keyboard focus renders a `2px solid #052029` outline (`2px` offset); dependent disabled `<select>` fields step down to `60%` opacity. Inline field validation errors render directly beneath the field as `1px`-bordered Burnt Flare Slab (`#a82402`) strips with High-Luminance Cyan (`#22eafa`) `12px` bold text (`4px 10px` padding). Admin create and inline-edit forms sit inside recessed `2px`-bordered Deep Electric Cyan (`#0cb8c9`) containers (`16px` or `12px` padding).

### Cards, Banners & Inline Confirmations
Unshadowed broadsheet cells, selectable choice tiles, and zero-modal operational feedback bands bound by shared `2px` ink rules.
- **Standard Cards:** Sharp `0px` corners, Electric Cyan Canvas (`#18ddf0`) ground, `2px solid #052029` perimeter with `divide-y-2` or `sm:border-s-2` partitions, and `20px`–`24px` internal padding (`16px` in compact rails and CRUD rows).
- **Selectable Choice Cards:** Two-column `aria-pressed` role tiles in onboarding rest on Electric Cyan (`#18ddf0`) with Deep Electric Cyan (`#0cb8c9`) hover and `flare` badge, locking to Flare Orange (`#f25824`) with an `ink` badge when selected.
- **Status & Alert Banners:** Non-blocking success/info notices (`role="status"`) fill with Flare Orange (`#f25824`) and Cyan-Midnight Ink text (`12px 16px` padding); errors and device-removal cooldowns (`role="alert"` / `role="status"`) fill with Burnt Flare Slab (`#a82402`) and High-Luminance Cyan (`#22eafa`) text, pairing with an `inverted` retry button when blocking.
- **Inline Destructive Confirmation Strip:** Triggering delete or device removal swaps the action inline into a `2px`-bordered Flare Orange (`#f25824`) strip (`6px 12px` compact in `src/components/admin/CatalogDeleteControl.tsx`, `12px` padded in `src/components/devices/DevicesSettingsView.tsx`) holding bold confirmation text, an `sm` `inverted` confirm button, and an `sm` `outline` cancel button.

### Navigation & Workspace Shell
Dual-mode RTL navigation bridging the public landing broadsheet and authenticated operational workspaces.
- **Public Masthead & Footer (`src/components/landing/LandingPageView.tsx`):** `max-w-7xl` bar anchored by a `2px` bottom ink rule, `36px × 36px` duotone geometric SVG brand emblem on Burnt Flare Slab (`#a82402`), `معافر //` lockup, centered `//`-separated links (`12px`–`14px` extrabold, `underline-offset-4` hover, `1px` top border when stacked on mobile), and an LTR `ink` badge (`RTL · PWA`), paired with a dark Midnight Ink (`#052029`) footer.
- **Authenticated Workspace Shell (`src/components/shell/WorkspaceFrame.tsx`):** `max-w-5xl` top bar with `معافر //` home link, role-gated `//`-delimited links, role `flare` badge, and `sm` `outline` sign-out button (`LogOut` icon flipped via `rtl:scale-x-[-1]`), followed by a flush `0deg` Burnt Flare Slab (`#a82402`) page header (`20px 28px` padding) carrying the `//` title, optional badge, and `font-body` subtitle.
- **Segmented Workspace Tabs (`src/components/admin/AdminCatalogWorkspace.tsx`):** Horizontal `role="tablist"` over a `2px` bottom rule (`gap-2`, `pb-4`); tabs use `2px solid #052029`, `10px 20px` padding, `14px` black Kufi, and `motion-reduce:transition-none`, resting on `canvas` with `canvas-deep` hover and locking to Burnt Flare Slab (`#a82402`) + High-Luminance Cyan (`#22eafa`) when selected.

### Interactive Glossary Rail
Signature two-channel tab module (`src/components/landing/GlossaryRail.tsx`) pairing an inverted Midnight Ink header (`// مسرد المنصة`) with stacked `2px`-divided term tabs and a live definition drawer.
- **States:** Inactive tabs rest on Electric Cyan Canvas (`#18ddf0`) and flash to Flare Orange (`#f25824`) on hover; the active tab locks onto Burnt Flare Slab (`#a82402`) with High-Luminance Cyan (`#22eafa`) text and a `45deg`-rotated `ArrowDownLeft` indicator (`150ms` transition, `motion-reduce:transition-none`).
- **Visited Memory & Motion:** Previously inspected inactive tabs retain a `2px` Burnt Flare Slab underline (`underline-offset-4`). Selecting a tab reveals the Flare Orange definition panel via `duotone-channel-swap` (`220ms cubic-bezier(0.16, 1, 0.3, 1)` vertical settle and opacity pulse), disabled cleanly under `prefers-reduced-motion: reduce`.

### Auth Session Panel
Rail-mounted session card (`src/components/auth/AuthSessionPanel.tsx`) surfacing Google OAuth entry and authenticated routing status on the landing spread.
- **Structure:** `2px`-bordered header pairing `ShieldCheck` / `UserCheck` icon and `//` heading with a dynamic state `Badge` (`default` loading, `ink` guest, `flare` active, `alert` error).
- **States:** Unauthenticated mode renders a full-width `default` Google sign-in CTA with monochrome `currentColor` mark; authenticated mode renders a `2px`-bordered Flare Orange (`#f25824`) identity block (`<bdi dir="ltr">` monospace email), a `divide-y-2` role/onboarding definition list, full-width primary workspace link, and `outline` sign-out button; errors render in a Burnt Flare Slab `role="alert"` callout with an `outline` retry button.

### Live Telemetry Health Panel
Accessible `aria-live="polite"` status card (`src/components/landing/SystemHealthPanel.tsx`) surfacing real backend connectivity without fabricated metrics.
- **Structure:** Header with `Activity` icon and status `Badge` (`flare` for `ok`, `alert` for `degraded`, `ink` for `unreachable`, `default` with `aria-busy="true"` while loading), `divide-y-2` endpoint/service rows with `dir="ltr" tabular-telemetry` formatting (promoting unreachable headlines into a Burnt Flare Slab callout), and a `12px`-tall (`h-3`) `2px`-bordered diagonal stripe meter (`duotone-stripe-meter` for healthy, `duotone-stripe-degraded` for degraded/unreachable).

### Error Broadsheet
Standalone full-viewport recovery sheet (`src/components/errors/ErrorBroadsheet.tsx`) used by `src/app/not-found.tsx` and `src/app/global-error.tsx`.
- **Structure:** Vertically centered `max-w-2xl` bordered container topped by a Burnt Flare Slab (`#a82402`) header displaying an LTR monospace `// <code>` (`20px` black `tabular-telemetry`) and an `ink` status badge, over an Electric Cyan (`#18ddf0`) body (`24px`–`32px` padding) with recovery copy and wrapped action buttons.

## Do's and Don'ts

### Do:
- **Do** enforce **The Zero-Achromatic Rule** by keeping all light surfaces in Electric Cyan (`#18ddf0` / `#22eafa`) and all dark ink and borders in Cyan-Midnight (`#052029`).
- **Do** pair Burnt Flare Slab (`#a82402`) backgrounds exclusively with High-Luminance Cyan Display (`#22eafa`) foregrounds per **The Burnt-Slab Polarity Rule**.
- **Do** keep every corner at `0px` radius, frame modules with `2px solid #052029` borders, and separate sibling rows or columns with shared `2px` ink rules.
- **Do** preserve `0em` letter-spacing on all Arabic typography and isolate LTR protocol tokens, emails, phone numbers, slugs, and counters with `dir="ltr"` (or `<bdi dir="ltr">`) and `tabular-nums`.
- **Do** use logical CSS directional properties (`border-s-2`, `ps-8`, `text-start`), RTL icon flips (`rtl:scale-x-[-1]`), and `prefers-reduced-motion: reduce` safeguards on all transitions and channel swaps.
- **Do** nest operational create/edit forms on recessed Deep Electric Cyan (`#0cb8c9`) planes and handle destructive confirmations and feedback inline per **The Zero-Modal Inline Action Rule**.

### Don't:
- **Don't** introduce pure white (`#ffffff`), pure black (`#000000`), neutral gray surfaces, or soft pastel SaaS backgrounds.
- **Don't** apply `box-shadow`, `backdrop-filter: blur(...)`, or rounded pill/card corners (`border-radius > 0`) to any component.
- **Don't** apply positive `letter-spacing` (`tracking-wide` / `tracking-wider`) to Arabic Kufi or Naskh text.
- **Don't** place dark Cyan-Midnight Ink (`#052029`) text directly on Burnt Flare Slab (`#a82402`) or pale cyan text on Flare Orange (`#f25824`).
- **Don't** fabricate placeholder metrics, student counts, or decorative charts inside telemetry panels when real backend data is absent.
- **Don't** introduce floating modal dialogs, translucent backdrop overlays, or toast popups for destructive confirmations or form validation; keep all feedback and confirmations inline within the bordered broadsheet flow.
