---
name: 'Ma3afer (معافر)'
description: 'Student Studio for the Arabic learning site and its student, teacher and admin workspaces.'
colors:
  canvas: '#fff'
  subtle: '#f7f7f9'
  ink: '#191a20'
  muted: '#555760'
  line: '#e2e2e7'
  field: '#91929a'
  brand: '#ed2026'
  primary: '#dc2028'
  pressed: '#b11720'
  tint: '#fff1f0'
  accent: '#be1720'
  contrast: '#22232a'
  on-contrast: '#fff'
  dark-canvas: '#18191e'
  dark-subtle: '#101115'
  dark-ink: '#fcfafb'
  dark-muted: '#c1bfc8'
  dark-line: '#393a44'
  dark-field: '#82838e'
  dark-brand: '#ff686b'
  dark-primary: '#d7212b'
  dark-pressed: '#b11720'
  dark-tint: '#412126'
  dark-accent: '#ff9799'
  dark-contrast: '#f3f3f7'
  dark-on-contrast: '#16171c'
typography:
  wordmark:
    fontFamily: 'Alexandria, Tahoma, sans-serif'
    fontSize: 'clamp(2rem, 3.65vw, 3.5rem)'
    fontWeight: 900
    lineHeight: 1.25
  headline:
    fontFamily: 'Alexandria, Tahoma, sans-serif'
    fontSize: '1.5rem'
    fontWeight: 800
    lineHeight: 1.375
  title:
    fontFamily: 'Alexandria, Tahoma, sans-serif'
    fontSize: '1.125rem'
    fontWeight: 800
  body:
    fontFamily: 'Alexandria, Tahoma, sans-serif'
    fontSize: '1rem'
    lineHeight: 1.5
  action:
    fontFamily: 'Alexandria, Tahoma, sans-serif'
    fontSize: '1rem'
    fontWeight: 700
    lineHeight: 1.5
  label:
    fontFamily: 'Alexandria, Tahoma, sans-serif'
    fontSize: '0.75rem'
    fontWeight: 700
rounded:
  xl: '12px'
  2xl: '16px'
  full: '9999px'
spacing:
  '1': '4px'
  '2': '8px'
  '3': '12px'
  '4': '16px'
  '5': '20px'
  '6': '24px'
  '8': '32px'
  '10': '40px'
  '12': '48px'
components:
  button-primary:
    backgroundColor: '{colors.primary}'
    textColor: '#fff'
    typography: '{typography.action}'
    rounded: '{rounded.full}'
    padding: '10px 24px'
  button-primary-hover:
    backgroundColor: '{colors.pressed}'
  button-outline:
    backgroundColor: '{colors.canvas}'
    textColor: '{colors.ink}'
    typography: '{typography.action}'
    rounded: '{rounded.full}'
    padding: '10px 24px'
  button-inverted:
    backgroundColor: '{colors.contrast}'
    textColor: '{colors.on-contrast}'
    typography: '{typography.action}'
    rounded: '{rounded.full}'
    padding: '10px 24px'
  tab-selected:
    backgroundColor: '{colors.tint}'
    textColor: '{colors.accent}'
    rounded: '{rounded.full}'
    padding: '8px 16px'
  badge-accent:
    backgroundColor: '{colors.tint}'
    textColor: '{colors.accent}'
    rounded: '{rounded.full}'
    typography: '{typography.label}'
    padding: '4px 12px'
  field:
    backgroundColor: '{colors.canvas}'
    textColor: '{colors.ink}'
    rounded: '{rounded.xl}'
    padding: '10px 16px'
  panel:
    backgroundColor: '{colors.canvas}'
    textColor: '{colors.ink}'
    rounded: '{rounded.2xl}'
    padding: '16px'
  navigation:
    backgroundColor: '{colors.canvas}'
    textColor: '{colors.ink}'
  wordmark:
    textColor: '{colors.brand}'
    typography: '{typography.wordmark}'
---

# Design System: Ma3afer (معافر)

## Overview

**Student Studio**

Warm daylight on a library desk sets the scene for studying with معافر. A red Arabic wordmark, chalk white surfaces and charcoal type carry that identity from the public homepage into onboarding, device settings and every workspace.

**Key Characteristics**

- Arabic first, with a clear reading order from the right.
- A curved stroke under the wordmark and a short red line under section titles.
- Soft corners and fine dividers around forms and study records.

## Colors

**The Red Rule.** Use `brand` for the wordmark and display highlights, `primary` with white text for the main action and `accent` for small red text and keyboard focus.

Use `ink` and `muted` on `canvas` or `subtle`. Separate rows with `line` and outline inputs with `field`. Pair `tint` with `accent` and `contrast` with `on-contrast`. The dark palette uses the same roles through `data-theme="dark"`.

## Typography

Use the self-hosted Alexandria variable font throughout. Keep Arabic tracking natural. Set the wordmark in the heaviest weight, workspace headings at 24px rising to 36px from 640px, section titles at 18–20px, body text at 16px, navigation at 14px and badge labels at 12px.

## Layout

On wide screens, the library photograph fills the left side with a diagonal inner edge. The two-line heading, grade picker and Google sign-in align on the right. On phones, the photo comes first. Follow the controls with a study preview and explain the platform’s terms.

`WorkspaceFrame` centers a 1280px maximum container with 16px gutters, growing to 28px at 640px and 40px at 1024px. Student and teacher dashboards stack on phones and split into seven and five columns with a 24px gap at 1024px.

## Elevation & Depth

Keep panels flat. Use a change of surface tone and a 1px rule to separate the header, content and rows.

## Shapes

Use full rounding for actions and badges, 12px corners on standard fields and 16px corners on panels. Reserve the diagonal crop for the opening photograph.

## Components

- **Navigation** pairs the linked wordmark with relevant destinations and a circular 44px theme control.
- **Buttons** use solid red for the main action, outline for secondary actions and inverted for contrast. Default and small buttons have a 44px minimum height, large buttons 52px.
- **Tabs** use the shared `studio-tab` style with a red outline and tint on the selected section.
- **Fields** use `studio-field` in forms. Show a visible label and place validation beside the input.
- **Badges and panels** group roles, account details and permissions. Keep loading, errors, retry and destructive confirmations close to the affected record.

## Do's and Don'ts

### Do

- **Do** set Arabic pages to `lang="ar"` and `dir="rtl"` and source interface text from `src/i18n`.
- **Do** check long Arabic labels, keyboard focus and both themes at phone and desktop widths.

### Don't

- **Don't** invent teachers, courses, prices, enrollment numbers or testimonials.
- **Don't** use color alone to communicate selection or failure.
