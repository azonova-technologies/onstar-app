---
version: alpha
name: OnStar
description: Dark-only, cinematic vertical short-drama app. Charcoal stage, Harbor/Glacier blues from the logo, Quicksand UI + Noto Serif Display titles. Brand package in brand/.
colors:
  background: "#16181A"
  surface: "#1A1C1E"
  surface-selected: "#222528"
  surface-raised: "#2A2E32"
  border: "#2A2E32"
  border-strong: "#3368A0"
  text: "#F2EFE7"
  text-secondary: "#C8DFDB"
  text-tertiary: "#5B6B7A"
  input-border: "#66A3BF"
  primary: "#3368A0"
  accent-pressed: "#1E4370"
  accent-text: "#66A3BF"
  on-accent: "#F2EFE7"
  seafoam: "#C8DFDB"
  teal: "#4A9E9F"
  vip-gold: "#D9A76A"
  success: "#4EA682"
  danger: "#C76257"
  danger-fill: "#6B342E"
  like: "#C75785"
typography:
  display:
    fontFamily: Noto Serif Display
    fontSize: 34px
    lineHeight: 40px
    fontWeight: 800
  title-1:
    fontFamily: Noto Serif Display
    fontSize: 26px
    lineHeight: 32px
    fontWeight: 700
  title-2:
    fontFamily: Noto Serif Display
    fontSize: 20px
    lineHeight: 26px
    fontWeight: 700
  title-3:
    fontFamily: Quicksand
    fontSize: 17px
    lineHeight: 22px
    fontWeight: 600
  body:
    fontFamily: Quicksand
    fontSize: 15px
    lineHeight: 22px
    fontWeight: 400
  caption:
    fontFamily: Quicksand
    fontSize: 13px
    lineHeight: 18px
    fontWeight: 500
  button:
    fontFamily: Quicksand
    fontSize: 16px
    lineHeight: 20px
    fontWeight: 600
  marketing:
    fontFamily: Castoro
    fontStyle: italic
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  pill: 999px
spacing:
  half: 2px
  one: 4px
  two: 8px
  three: 16px
  four: 24px
  five: 32px
  six: 64px
---

## Overview

OnStar is a vertical short-drama app: 1 to 3 minute episodes watched by swiping. The interface is a **Charcoal** stage (`#16181A`) for artwork and video, with **Harbor** / **Glacier** blues from the logo star and a warm **Paper** cream for text. It is dark on every screen and platform; there is no light theme.

Full brand book: `brand/guidelines.md`. Identity brief: `brand/identity.md`. Agents must read `brand/` before changing visuals or copy.

## Colors

Primary (mandatory): Charcoal `#16181A`, Harbor `#3368A0`, Glacier `#66A3BF`, Seafoam `#C8DFDB`, Paper `#F2EFE7`.

Product chrome surfaces are charcoal greys (`#1A1C1E` / `#222528` / `#2A2E32`) — not navy page fills. Harbor/Glacier stay for accents. Teals `#4A9E9F` / `#93C7C3`, slate `#5B6B7A`, VIP honey `#D9A76A`.

`primary` (Harbor → `Colors.dark.accent`) fills primary buttons and active states, with `on-accent` Paper text. Use `accent-text` (Glacier) for small blue text and icons on dark. `vip-gold` and its gradient belong to VIP and Hot only. Heart-liked uses rose `like`; coral is for errors. Genre chips use `TagColors` triads (coral, terracotta, honey, sage, lavender, rose). Lavender is tag-only — never page chrome.

Screens take every colour from `src/constants/theme.ts`; no literals in screens.

## Typography

**Quicksand only** for product UI (nav, wordmark type, rail titles, body, buttons, captions). **Noto Serif** / **Castoro** remain for legal / long marketing essays outside the shell. All SIL OFL via `@expo-google-fonts/*`. Use `Type` presets, not raw `fontWeight`.

## Layout

Home opens on a tall full-bleed hero under a transparent header that turns solid once the page scrolls past the hero.

Phone layout below 768px with bottom tabs; desktop layout from 1024px with a top navigation and no bottom tabs; 768 to 1023px uses the top navigation with a denser layout. Poster rails show about 3 cards on a phone so the next one peeks in. Touch targets are at least 44pt on iOS and 48dp on Android. Keyboard focus is always visible (Glacier ring on web).

## Elevation & Depth

Functional chrome (tab bar, top nav, sheets, continue bar, overlay panels) uses **liquid glass**: `GlassSurface` → `expo-blur` on iOS/web, translucent Charcoal fill on Android, `expo-glass-effect` when Liquid Glass is available (iOS 26+). Tokens live in `Glass` inside `theme.ts`. Content (posters, episode grids, video) stays opaque — glass is chrome-only (Apple HIG Materials). Text over artwork or video sits on a bottom scrim that fades into Charcoal.

## Shapes

Posters, cards and sheets use `md` to `xl` / `glass` radii; buttons, chips, tab capsule, search field and action discs are pills. A poster is always 2:3. Episode keys use a soft 14px radius.

## Icons

Product icons: **`lucide-react-native` only** (see `.cursor/rules/icons-lucide.mdc`). Active tabs and liked/saved states use Lucide fill. Brand mark remains PNG via `Wordmark` / `assets/brand/`.

## Components

Primary action is one pill with the Harbor accent gradient; secondary is an outline pill. Rank numbers sit bottom-left on the poster. Continue watching is a slim bar docked above the tabs. Episodes open in a sheet over the video (about 60% height), a side panel on desktop. Loading uses skeletons that stop pulsing with reduced motion; empty and error states always say what happened and offer the next step.

## Logo

Full 3D play-star: `brand/assets/onstar-logo.png` / `assets/brand/onstar-logo.png` (source also in `public/OnStarTV/`). App lockup: `Wordmark logo` uses the full 3D logo + “On” Paper / “Star” Glacier. Compact square mark: `assets/brand/onstar-mark-96.png` via `WordmarkMark`.

## Decisions (2026-12-14 brand lock)

- **Brand package** in `brand/` via Brand Skills (context, identity, voice, guidelines).
- **Tokens** retuned to Charcoal / Harbor / Glacier / Seafoam / Paper; VIP → honey `#D9A76A`.
- **Type** → Quicksand + Noto Serif Display (+ Castoro / Noto Serif for marketing & legal).
- Prior product behaviour decisions (2026-12-09 rework) still apply: Save icon, hero autoscroll, My List tabs, player chrome.
