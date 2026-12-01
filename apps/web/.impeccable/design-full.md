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
  card:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "20px"
  nav-bar:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "16px 32px"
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
- Lean, self-hosted static font and SVG primitives built for mobile-first PWA study under strict edge bundle limits

## Colors

The system operates as a strict two-channel duotone ink press—electric cyan versus flare orange, anchored by deep cyan-midnight ink with zero pure white or pure black anywhere on screen.

### Primary
- **Electric Cyan Canvas** (`#18ddf0`): Primary page ground, card fills, and inverted ink-panel text; establishes unmistakable brand saturation at rest.
- **Deep Electric Cyan** (`#0cb8c9`): Deeper tonal step reserved for pressed or recessed cyan planes within the primary canvas family.
- **High-Luminance Cyan Display** (`#22eafa`): Brightest cyan ink, reserved exclusively for foreground typography, SVG marks, and hover text sitting directly on Burnt Flare Slab (`#a82402`) surfaces.

### Secondary
- **Flare Orange** (`#f25824`): Primary action fill for buttons, active definition panels, track tags, hover states, and healthy signal badges; always paired with Cyan-Midnight Ink (`#052029`) text.
- **Burnt Flare Slab** (`#a82402`): Deep burnt-orange display slab used for primary headline blocks, active glossary tabs, degraded/alert badges, `//` dividers, scrollbar thumbs, text selection backgrounds, and PWA theme metadata.
- **Hot Flare Orange** (`#ff5e2b`): High-energy flare step reserved for intense active highlights in the orange register.

### Neutral
- **Cyan-Midnight Ink** (`#052029`): Primary body and heading ink, universal `2px` architectural border color, and inverted header/footer slab ground.
- **Muted Midnight Ink** (`#093542`): Slightly lifted dark teal-ink step reserved for secondary dark-surface stratification.

### Named Rules
**The Zero-Achromatic Rule.** Never use pure white (`#ffffff`), pure black (`#000000`), or neutral gray anywhere in the interface; every light highlight is cyan and every dark ink is Cyan-Midnight (`#052029`).

**The Burnt-Slab Polarity Rule.** Foreground content on Burnt Flare Slab (`#a82402`) must always use High-Luminance Cyan Display (`#22eafa`), whereas Flare Orange (`#f25824`) always takes Cyan-Midnight Ink (`#052029`) foregrounds to guarantee legible contrast across both warm registers.

## Typography

**Display Font:** `'Noto Kufi Arabic', Tahoma, sans-serif` (self-hosted TTF weights `400`, `500`, `700`, `900`, plus `800` UI utility weight)
**Body Font:** `'Noto Naskh Arabic', 'Noto Kufi Arabic', Tahoma, sans-serif` (self-hosted TTF weights `400`, `700`)
**Mono/Telemetry Font:** System monospace stack (`font-mono font-bold tabular-telemetry`, rendered `dir="ltr"`)

**Character:** Geometric Kufi headlines command authority with squared Arabic terminals and tight editorial cadence, while Naskh body copy slows the eye just enough for comfortable long-form Arabic reading across dense cyan and orange surfaces.

### Hierarchy
- **Display** (900, `1.85rem`–`2.75rem` / `44px` on desktop, `1.3` line-height): Hero broadsheet statements set inside tilted Burnt Flare Slab blocks.
- **Headline** (900, `1.25rem`–`1.875rem` / `20px`–`30px`, `1.375` line-height): Section titles preceded by the `//` editorial delimiter.
- **Title** (800–900, `1.125rem` / `18px`, `1.375` line-height): Card titles, grade headers, glossary tab labels, and structural feature headings.
- **Body** (700 bold default on cyan canvas; 400 regular inside dense glossary definitions, `0.875rem`–`1.125rem` / `14px`–`18px`, `1.625` line-height, `55ch`–`65ch` max width): Editorial descriptions, subheadlines, and curriculum summaries.
- **Label** (700–800, `0.75rem` / `12px`, `1.33` line-height, `0em` letter-spacing): Badges, track chips, navigation links (`0.75rem`–`0.875rem`), and metadata keys.

### Named Rules
**The Zero-Tracking Arabic Rule.** Keep `letter-spacing` at `0em` (`tracking-normal`) on all Arabic display, body, and label styles; positive letter-spacing breaks cursive Arabic glyph connections.

**The Tabular Telemetry Rule.** Technical codes, endpoint paths (`GET /health`), and status timestamps must carry `tabular-nums` (`tabular-telemetry`) and explicit `dir="ltr"` isolation when displaying ASCII protocol identifiers inside RTL layouts.

## Layout

Content lives inside a centered `max-w-7xl` (`1280px`) broadsheet container with responsive inline padding (`16px` mobile, `24px` at `640px`, `32px` at `1024px`). On desktop (`1024px+`), the spread splits asymmetrically into a 12-column grid: a `7`-column primary editorial flow on the logical start (right in RTL) and a `5`-column utility/margin rail on the logical end (left in RTL), partitioned by a continuous `2px` logical start border (`border-s-2`) and `32px` start gutter.

Spacing follows a crisp `4px`-based scale (`4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`, `48px`), favoring tight `12px`–`16px` internal cell padding inside bordered modules and generous `32px`–`48px` vertical separations between editorial bands. Breakpoints follow `sm` (`640px`), `md` (`768px`), and `lg` (`1024px`).

### Named Rules
**The Logical-RTL Flow Rule.** All directional spacing, borders, and alignment must use logical properties (`border-s-2`, `ps-8`, `text-start`, `border-inline-start`) and RTL-oriented directional icons so layout geometry flows naturally from right to left.

**The Asymmetric Column Split Rule.** Pair wide reading bands (`7` columns) with dense, interactive margin tools (`5` columns) separated by a hard `2px` ink rule rather than floating isolated cards in equal-width grids.

## Elevation & Depth

This system uses **zero drop shadows (`box-shadow: none`)** and **zero backdrop blur**. Visual hierarchy and layering are conveyed purely through saturated duotone plane contrast, continuous `2px` Cyan-Midnight Ink borders, `-1deg` rotational slab offsets on primary display headers, and tactile print textures (`.duotone-halftone` 8px dot matrix at 22% ink, plus `-55deg` diagonal stripe meters).

Interactive state transitions never lift elements with blurred shadows; instead, hovering or selecting a control triggers an immediate duotone channel inversion between Canvas, Flare Orange, Burnt Flare Slab, and Midnight Ink.

### Named Rules
**The Flat-Print Depth Rule.** Surfaces remain completely unshadowed at rest and in motion; communicate priority and state exclusively through border weight, color-channel inversion, and print pattern contrast.

## Shapes

Every interactive control, container, badge, meter, and custom scrollbar enforces strict `0px` corner radii. Structural separation relies on uniform `2px solid #052029` borders (`1px` reserved exclusively for compact inline track tags and mobile navigation dividers).

Recurring visual signatures include the `//` double-slash editorial delimiter before headings and links, `-1deg` skewed hero display slabs, and `-55deg` repeating diagonal stripes (`10px` stripe over a `20px` cycle) for live system telemetry meters.

## Components

Components are engineered as sharp, high-contrast architectural blocks with instantaneous color-channel states and explicit `2px` keyboard focus outlines.

### Buttons
Sharp rectangular action blocks with crisp `2px` ink borders and `150ms` color transitions.
- **Shape:** Zero-radius crisp rectangle (`0px` radius, `2px solid #052029` border).
- **Default (Primary):** Flare Orange (`#f25824`) ground with Cyan-Midnight Ink (`#052029`) bold label; `10px 24px` padding (`44px` min height) at default size, `6px 16px` (`36px` min height) for `sm`, `12px 32px` (`52px` min height) for `lg`.
- **Hover / Focus:** Default shifts to Burnt Flare Slab (`#a82402`) with High-Luminance Cyan Display (`#22eafa`) text; focus displays a `2px solid #052029` outline with `2px` offset.
- **Outline / Inverted:** `outline` sits transparent on cyan and fills with Cyan-Midnight Ink (`#052029`) + Electric Cyan (`#18ddf0`) text on hover; `inverted` pairs a Midnight Ink ground and High-Luminance Cyan border, flipping to Flare Orange (`#f25824`) + Midnight Ink on hover.

### Chips
Compact status badges and inline curriculum track tags that stay strictly rectangular.
- **Style:** `0px` radius, `2px` Cyan-Midnight Ink border (`1px` on compact inline track tags), `4px 12px` padding, `12px` bold Kufi typography.
- **Variants:** `default` (Electric Cyan canvas + Midnight Ink), `flare` (Flare Orange + Midnight Ink), `ink` (Midnight Ink + Electric Cyan), and `alert` (Burnt Flare Slab + High-Luminance Cyan Display).

### Cards / Containers
Unshadowed broadsheet cells bound by shared `2px` ink dividers rather than soft margins.
- **Corner Style:** Sharp `0px` corners.
- **Background:** Electric Cyan Canvas (`#18ddf0`) with Cyan-Midnight Ink (`#052029`) text; featured editorial callouts invert to Burnt Flare Slab (`#a82402`) with High-Luminance Cyan (`#22eafa`).
- **Shadow Strategy:** Completely flat (`box-shadow: none`).
- **Border:** `2px solid #052029` perimeter with internal `2px` horizontal (`divide-y-2`) or logical-start (`sm:border-s-2`) partition rules.
- **Internal Padding:** `20px` (`p-5`) standard card content, `16px 20px` (`px-5 py-4`) headers, and `16px` (`p-4`) compact rail cells.

### Navigation
Full-bleed masthead header anchored by a `2px` bottom ink rule and paired with a dark Midnight Ink footer.
- **Masthead:** `36px × 36px` duotone geometric SVG brand emblem on a Burnt Flare Slab (`#a82402`) tile, brand lockup with `//` accent, centered `//`-separated navigation links (`12px`–`14px` extrabold with `underline-offset-4` hover), and an LTR `ink` status badge (`RTL · PWA`).
- **Mobile Treatment:** Stacks cleanly into two rows with a `1px` top border separating the wrap-friendly nav links from the brand lockup and badge.

### Interactive Glossary Rail
Signature two-channel tab module pairing an inverted Midnight Ink header (`// مسرد المنصة`) with stacked `2px`-divided term tabs and a live definition drawer.
- **States:** Inactive tabs rest on Electric Cyan Canvas (`#18ddf0`) and flash to Flare Orange (`#f25824`) on hover; the active tab locks onto Burnt Flare Slab (`#a82402`) with High-Luminance Cyan (`#22eafa`) text and a `45deg`-rotated `ArrowDownLeft` indicator (`150ms` transition).
- **Visited Memory & Motion:** Previously inspected inactive tabs retain a `2px` Burnt Flare Slab underline (`underline-offset-4`). Selecting a tab reveals the Flare Orange definition panel via `duotone-channel-swap` (`220ms cubic-bezier(0.16, 1, 0.3, 1)` vertical settle and opacity pulse), disabled cleanly under `prefers-reduced-motion: reduce`.

### Live Telemetry Health Panel
Accessible `aria-live="polite"` status card surfacing real backend connectivity without fabricated metrics.
- **Structure:** Header with `Activity` icon and status `Badge` (`flare` for `ok`, `alert` for `degraded`, `ink` for `unreachable`), `divide-y-2` endpoint/definition rows with `dir="ltr" tabular-telemetry` formatting, and a `12px`-tall (`h-3`) `2px`-bordered diagonal stripe meter (`duotone-stripe-meter` for healthy, `duotone-stripe-degraded` for degraded/unreachable).

## Do's and Don'ts

### Do:
- **Do** enforce **The Zero-Achromatic Rule** by keeping all light surfaces in Electric Cyan (`#18ddf0` / `#22eafa`) and all dark ink and borders in Cyan-Midnight (`#052029`).
- **Do** pair Burnt Flare Slab (`#a82402`) backgrounds exclusively with High-Luminance Cyan Display (`#22eafa`) foregrounds per **The Burnt-Slab Polarity Rule**.
- **Do** keep every corner at `0px` radius, frame modules with `2px solid #052029` borders, and separate sibling rows or columns with shared `2px` ink rules.
- **Do** preserve `0em` letter-spacing on all Arabic typography and isolate LTR protocol tokens (`GET /health`, `RTL · PWA`) with `dir="ltr"` and `tabular-nums`.
- **Do** use logical CSS directional properties (`border-s-2`, `ps-8`, `text-start`) and respect `prefers-reduced-motion: reduce` on all animated channel swaps.

### Don't:
- **Don't** introduce pure white (`#ffffff`), pure black (`#000000`), neutral gray surfaces, or soft pastel SaaS backgrounds.
- **Don't** apply `box-shadow`, `backdrop-filter: blur(...)`, or rounded pill/card corners (`border-radius > 0`) to any component.
- **Don't** apply positive `letter-spacing` (`tracking-wide` / `tracking-wider`) to Arabic Kufi or Naskh text.
- **Don't** place dark Cyan-Midnight Ink (`#052029`) text directly on Burnt Flare Slab (`#a82402`) or pale cyan text on Flare Orange (`#f25824`).
- **Don't** fabricate placeholder metrics, student counts, or decorative charts inside telemetry panels when real backend data is absent.
