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

The [approved reference](mocks/decision/studio.png) shows the public opening at two sizes. The [surface brief](surfaces/src-app-page-tsx.md) records how the grade picker, session action and study preview fit together. Keep photography on the public introduction. Let the task and the person’s own information lead after sign-in.

## Colors

**The Red Rule.** Use `brand` for the wordmark and display highlights, `primary` with white text for the main action and `accent` for small red text and keyboard focus.

Use `ink` and `muted` on `canvas` or `subtle`. Separate rows with `line` and outline inputs with `field`. Pair `tint` with `accent` and `contrast` with `on-contrast`. The dark palette uses the same roles through `data-theme="dark"`.

### Theme behavior

In daylight, white panels sit against light gray workspace backgrounds. At night, the background is darker than the panels, the text is near white and the wordmark brightens. Keep the primary button label white in both themes. CSS variables in `src/app/globals.css` drive these changes. Use the semantic Tailwind utilities without a separate palette in each component.

The theme control reflects the active choice. `src/lib/theme.ts` reads a saved preference first, follows the device setting when none exists and synchronizes the browser theme color.

## Typography

Use the self-hosted Alexandria variable font throughout. Keep Arabic tracking natural. Set the wordmark in the heaviest weight, workspace headings at 24px rising to 36px from 640px, section titles at 18–20px, body text at 16px, navigation at 14px and badge labels at 12px.

Keep workspace descriptions within 65ch where space allows. Balance headings and let long names wrap. Use `bdi` for mixed-direction data, tabular figures for comparable values and monospace for technical identifiers. Isolate numeric error codes in left-to-right order.

## Layout

On wide screens, the library photograph fills the left side with a diagonal inner edge. The two-line heading, grade picker and Google sign-in align on the right. On phones, the photo comes first. Follow the controls with a study preview and explain the platform’s terms.

`WorkspaceFrame` centers a 1280px maximum container with 16px gutters, growing to 28px at 640px and 40px at 1024px. Student and teacher dashboards stack on phones and split into seven and five columns with a 24px gap at 1024px.

Workspace navigation wraps below the wordmark and controls on smaller screens. From 1024px it joins the main header row. Start the content 32px below the header, increasing to 48px at the same breakpoint. Leave 32px after the title block.

Use the full width for administration tabs, device lists and longer forms. Let row actions wrap or stack under the associated record. Error pages center a narrow column with a large red code, short explanation and recovery actions.

## Elevation & Depth

Keep panels flat. Use a change of surface tone and a 1px rule to separate the header, content and rows.

A tinted surface brings selected tabs and inline feedback forward. Keep supporting detail readable on the quieter background. Group related records in one panel with internal separators.

## Shapes

Use full rounding for actions and badges, 12px corners on standard fields and 16px corners on panels. Reserve the diagonal crop for the opening photograph.

The wordmark’s curved underline follows the width of the lettering. The `studio-title` stroke is straight, rounded at both ends and 1.6em wide. In RTL it starts at the right edge of the heading.

## Components

- **Navigation** pairs the linked wordmark with relevant destinations and a circular 44px theme control.
- **Buttons** use solid red for the main action, outline for secondary actions and inverted for contrast. Default and small buttons have a 44px minimum height, large buttons 52px.
- **Tabs** use the shared `studio-tab` style with a red outline and tint on the selected section.
- **Fields** use `studio-field` in forms. Show a visible label and place validation beside the input.
- **Badges and panels** group roles, account details and permissions. Keep loading, errors, retry and destructive confirmations close to the affected record.

### Actions and focus

The primary fill deepens to `pressed` on hover. Outline buttons shift their border and text to `accent`. Inverted buttons turn red with white text. Button colors transition over 150ms. Disable interaction and halve opacity while a button is disabled. Keep native keyboard access. The base focus outline is 3px with a 3px offset. Shared buttons use 2px for both.

### Forms and selection

Standard fields fill the available width. Use a 1px field border, muted placeholder and medium-weight 16px input text. Give the active administration tab accent text, a matching border, a tinted fill and `aria-selected`. Keep the other tabs on canvas with a light rule.

### Records and feedback

Use a neutral badge for ordinary metadata, tinted red for emphasized roles, inverted colors for contrast and solid red for alerts. Include the state in words. Standard panels use 16px padding, growing to 24px from 640px. Definition lists can use individual rows with 20px horizontal and 12px vertical padding.

For pending data, announce loading with `role="status"` and `aria-busy`. On failure, show an inline alert with a retry action when recovery is possible. Keep sign-out and device management available in context.

## Do's and Don'ts

### Do

- **Do** set Arabic pages to `lang="ar"` and `dir="rtl"` and source interface text from `src/i18n`.
- **Do** check long Arabic labels, keyboard focus and both themes at phone and desktop widths.

### Don't

- **Don't** invent teachers, courses, prices, enrollment numbers or testimonials.
- **Don't** use color alone to communicate selection or failure.
