---
name: Editorial Warm Paper & Forest-Obsidian
description: "Project Tandem design system: tactile Australian editorial financial clarity in Warm Paper light mode and Forest-Obsidian dark mode."
colors:
  light:
    bg-main: "#F6F4EF"
    bg-sidebar: "#EFECE5"
    bg-card: "#FFFFFF"
    bg-card-subtle: "#F9F7F3"
    bg-card-hover: "#F2EFE9"
    bg-input: "#FFFFFF"
    bg-track: "#E8E4DA"
    primary: "#165B46"
    primary-hover: "#104736"
    primary-light: "rgba(22, 91, 70, 0.08)"
    on-primary: "#FFFFFF"
    teal-bright: "#1D7359"
    amber: "#B45A2D"
    amber-light: "#9A4720"
    amber-soft: "rgba(180, 90, 45, 0.09)"
    deficit: "#B42338"
    deficit-soft: "rgba(180, 35, 56, 0.08)"
    slate-dim: "#9AA39D"
    text-main: "#151A17"
    text-slate: "#2E3732"
    text-secondary: "#57615B"
    text-muted: "#636D67"
    text-dim: "#747E78"
    border-color: "rgba(20, 25, 22, 0.08)"
    border-subtle: "rgba(20, 25, 22, 0.06)"
    border-input: "rgba(20, 25, 22, 0.16)"
  dark:
    bg-main: "#111614"
    bg-sidebar: "#161C19"
    bg-card: "#1A211E"
    bg-card-subtle: "#151B18"
    bg-card-hover: "#212A26"
    bg-input: "#141A17"
    bg-track: "#26302B"
    primary: "#38B48B"
    primary-hover: "#4CC89F"
    primary-light: "rgba(56, 180, 139, 0.14)"
    btn-primary-bg: "#1D7359"
    btn-primary-hover: "#217E61"
    on-primary: "#FFFFFF"
    mint: "#46C399"
    teal-bright: "#52CFA5"
    amber: "#E29268"
    amber-light: "#EA9F78"
    amber-soft: "rgba(226, 146, 104, 0.14)"
    deficit: "#F26B7A"
    deficit-soft: "rgba(242, 107, 122, 0.15)"
    slate-dim: "#7F8C85"
    text-main: "#F2F0EA"
    text-slate: "#D6D9D4"
    text-secondary: "#A5B0AA"
    text-muted: "#939F98"
    text-dim: "#84918A"
    border-color: "rgba(242, 240, 234, 0.11)"
    border-subtle: "rgba(242, 240, 234, 0.07)"
    border-input: "rgba(242, 240, 234, 0.22)"
typography:
  display-hero:
    fontFamily: Newsreader
    fontSize: 2.5rem
    fontWeight: 500
    lineHeight: 1.12
    letterSpacing: -0.025em
  display-section:
    fontFamily: Newsreader
    fontSize: 2rem
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: -0.025em
  heading-card:
    fontFamily: Newsreader
    fontSize: 1.0625rem
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: -0.015em
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.9375rem
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: -0.01em
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.84375rem
    fontWeight: 500
    lineHeight: 1.45
  label-ui:
    fontFamily: IBM Plex Mono
    fontSize: 0.71875rem
    fontWeight: 500
    letterSpacing: 0.08em
  mono-currency:
    fontFamily: IBM Plex Mono
    fontSize: 0.9375rem
    fontWeight: 500
    fontFeature: tnum
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  pill: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
motion:
  fast:
    duration: 150ms
    timingFunction: ease
  normal:
    duration: 200ms
    timingFunction: ease
  ring:
    duration: 900ms
    timingFunction: cubic-bezier(0.32, 0.72, 0, 1)
components:
  button-primary:
    backgroundColor: "{colors.light.primary}"
    textColor: "{colors.light.on-primary}"
    rounded: "{rounded.sm}"
    padding: 10px
  button-primary-hover:
    backgroundColor: "{colors.light.primary-hover}"
    textColor: "{colors.light.on-primary}"
  button-primary-dark:
    backgroundColor: "{colors.dark.btn-primary-bg}"
    textColor: "{colors.dark.on-primary}"
    rounded: "{rounded.sm}"
    padding: 10px
  button-primary-dark-hover:
    backgroundColor: "{colors.dark.btn-primary-hover}"
    textColor: "{colors.dark.on-primary}"
  card-surface:
    backgroundColor: "{colors.light.bg-card}"
    textColor: "{colors.light.text-main}"
    rounded: "{rounded.md}"
    padding: 20px
  card-surface-dark:
    backgroundColor: "{colors.dark.bg-card}"
    textColor: "{colors.dark.text-main}"
    rounded: "{rounded.md}"
    padding: 20px
  sidebar-rail:
    backgroundColor: "{colors.light.bg-sidebar}"
    textColor: "{colors.light.text-secondary}"
    width: 220px
  sidebar-rail-dark:
    backgroundColor: "{colors.dark.bg-sidebar}"
    textColor: "{colors.dark.text-secondary}"
    width: 220px
---

## Overview

Project Tandem's visual language is **Editorial Warm Paper** (Light) paired with **Editorial Forest-Obsidian** (Dark): Mercury x Monarch Money x Financial Times Wealth. It favors calm, bookcloth-tactile clarity over flashy fintech chrome so dual-income Australian couples can review post-tax cashflow, superannuation, and property scenarios without stress.

## Colors

Light mode anchors on warm linen paper (`#F6F4EF`) and crisp white card stock (`#FFFFFF`) with Deep Forest Ink (`#165B46`) as the sole primary interaction accent, warm terracotta amber (`#B45A2D`) for cautionary or secondary tax signals, and crimson (`#B42338`) strictly for deficits.

Dark mode preserves the exact same hue temperature in Forest-Obsidian (`#111614` base, `#1A211E` cards), shifting interactive text accents up to `#38B48B` and solid button fills to `#1D7359` / `#217E61` (`>= 4.97:1` WCAG AA contrast against white text). Every surface, ink, border, and semantic color must come from `src/styles/tokens.css` variables rather than hardcoded literals.

## Typography

- **Display (`Newsreader`)**: High-craft editorial serif for brand titles, section headers, and card titles. Negative tracking (`-0.015em` to `-0.025em`) keeps headlines composed and authoritative.
- **Body & UI (`Plus Jakarta Sans`)**: Neutral, highly legible geometric-humanist sans for prose, navigation, labels, and tabular numeric UI readouts.
- **Figures & Metadata (`IBM Plex Mono`)**: Used selectively for statutory labels, chart axes, and fixed-width codes. All dollar figures, percentages, and scenario deltas must enforce `font-variant-numeric: tabular-nums` so columns never jitter during live slider drags.

## Layout & Spacing

- **Desktop App Shell (`>= 768px`)**: Fixed-proportion `220px` sticky linen left rail (`--bg-sidebar`) paired with a calm, capped main content region on `--bg-main`.
- **Mobile Shell (`< 768px`)**: Full-width single-column stack with sticky bottom navigation bar and `env(safe-area-inset-*)` padding for Android 15/16 edge-to-edge and notched iOS screens.
- **Hard Responsive Floor**: Zero horizontal overflow at `390×844` mobile and `1280×800` desktop. Data-dense tables (such as `ScenarioComparisonTable`) scroll inside their own `overflow-x: auto` container.

## Elevation & Depth

Surfaces stay flat and architectural. Depth comes from tonal separation (`--bg-sidebar` vs `--bg-main` vs `--bg-card`) and hairline borders (`--border-color`), reserving elevated drop shadows (`--shadow-elevated`) strictly for floating tooltips, popovers, and modal dialogs.

## Shapes

Architectural, restrained rounding keeps cards calm and cohesive: `8px` (`sm`) for inputs, chips, and buttons; `12px` (`md`) for data cards and charts; `16px` (`lg`) for modals; and `999px` (`pill`) strictly for avatars, status badges, and toggle switches.

## Motion & Micro-interactions

- Transitions must list explicit properties (`background`, `color`, `border-color`, `box-shadow`, `transform`, `opacity`). Never use `transition: all`.
- Hero view fades gently (`0.3s ease-out`); progress rings animate `stroke-dashoffset` (`0.9s cubic-bezier(0.32, 0.72, 0, 1)`).
- Respect `@media (prefers-reduced-motion: reduce)` by collapsing non-essential transitions and entrance animations.

## Voice & Content Strategy

- **Brand Name**: Always write `"Project Tandem"` publicly (never standalone `"Tandem"`).
- **Neutral Non-Advice Posture**: State FY 2026-27 ATO, Medicare, HECS/HELP, Super, and stamp duty outputs as illustrative estimates for general information only.
- **Australian English (`en-AU`)**: Use local financial terms (super, fortnightly, offset, stamp duty, LVR, LMI, HECS/HELP).
- **Punctuation Discipline**: Avoid em dashes (`—`), exclamation marks (`!`), and emojis in UI body copy and headings. Use commas, colons, or concise periods.

## Components

- **Tokens & Themes** -> `@src/styles/tokens.css` — Light, Dark, and System `color-scheme` CSS custom properties.
- **Shell & Navigation** -> `@src/styles/layout.css` — `sidebar-rail`, `sidebar-rail-dark`, mobile bottom bar, safe-area insets.
- **Shared Primitives** -> `@src/styles/primitives.css` — `button-primary`, `button-primary-hover`, inputs, modals, tooltips, print reset.
- **Overview & Hero** -> `@src/styles/overview.css` — freedom ring, surplus readout, calm setup reveal.
- **Expenses & Charts** -> `@src/styles/expenses.css` — category chips, expense rows, Recharts containers.

## Do's and Don'ts

### Do
- Bind every color, font family, radius, and shadow to tokens in `src/styles/tokens.css`.
- Apply `font-variant-numeric: tabular-nums` to all currency, tax, super, and delta values.
- Provide visible `:focus-visible` outlines on every interactive element and explicit `id`/`name` or accessible labels on all form controls.
- Maintain WCAG AA contrast (`>= 4.5:1` for body text, `>= 3:1` for large text/UI boundaries) in both Light and Dark themes.
- Keep `public/privacy.html` and `public/terms.html` zero-script and dark-mode aware.

### Don't
- Do not introduce purple-to-blue gradients, neon glow accents, or generic SaaS hero clutter.
- Do not use emojis as UI icons; use `lucide-react` icons at consistent strokes and sizes.
- Do not animate layout properties (`width`, `height`, `top`, `left`) or write `transition: all`.
- Do not add client-side analytics trackers, external scripts, or unapproved third-party fonts (CSP enforces `script-src 'self'`).
- Do not nest cards inside cards unnecessarily when whitespace and subtle dividers communicate hierarchy better.
