---
version: alpha
name: OnStar
description: Dark-only, cinematic vertical short-drama app for Android, web and iOS, with one blue accent taken from the logo.
colors:
  background: "#0A0A10"
  surface: "#13131C"
  surface-selected: "#1D1D29"
  surface-raised: "#262634"
  border: "#2B2B3A"
  border-strong: "#3D3D52"
  text: "#F5F5FA"
  text-secondary: "#A9A9BC"
  text-tertiary: "#9494AB"
  input-border: "#6B6B85"
  primary: "#1F6FEB"
  accent-pressed: "#1A5FD0"
  accent-text: "#6CB0FF"
  on-accent: "#FFFFFF"
  vip-gold: "#F5B83D"
  success: "#3DDC97"
  danger: "#FF7A8A"
  danger-fill: "#C62A2F"
  like: "#FF5C8A"
typography:
  display:
    fontFamily: Plus Jakarta Sans
    fontSize: 34px
    lineHeight: 40px
    fontWeight: 800
  title-1:
    fontFamily: Plus Jakarta Sans
    fontSize: 26px
    lineHeight: 32px
    fontWeight: 700
  title-2:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    lineHeight: 26px
    fontWeight: 700
  title-3:
    fontFamily: Inter
    fontSize: 17px
    lineHeight: 22px
    fontWeight: 600
  body:
    fontFamily: Inter
    fontSize: 15px
    lineHeight: 22px
    fontWeight: 400
  caption:
    fontFamily: Inter
    fontSize: 13px
    lineHeight: 18px
    fontWeight: 500
  button:
    fontFamily: Inter
    fontSize: 16px
    lineHeight: 20px
    fontWeight: 600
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

OnStar is a vertical short-drama app: 1 to 3 minute episodes watched by swiping. The interface is a dark stage for artwork and video, with one blue accent taken from the logo. It is dark on every screen and platform (splash, status bar, Android navigation bar, keyboard, dialogs, web page background); there is no light theme.

## Colors

Layers run from `background` up through `surface`, `surface-selected` and `surface-raised`; use a lighter layer only to lift something above a darker one. `primary` (the blue accent, `Colors.dark.accent` in code) fills primary buttons, selected chips and active states, with `on-accent` text (AA at 4.6 : 1). Use `accent-text` for small blue text and icons on dark layers, since `primary` itself is too dim there. `vip-gold` and its gradient belong to VIP and Hot only, so gold never reads as the brand accent. Heart-liked uses `like` (pink), and red is reserved for errors and destructive actions. Screens take every colour from `src/constants/theme.ts`; no literals in screens.

## Typography

Plus Jakarta Sans for display and titles, Inter for everything else (both SIL OFL, bundled). React Native does not select weights inside a custom family on Android, so each weight is its own family name in `FontFamily`; use the `Type` presets, not `fontWeight`, on screens that have moved to the system. Indic-script titles fall back to the system font until Noto Sans per script is added.

## Layout

Home opens on a tall full-bleed hero under a transparent header that turns solid once the page scrolls past the hero (chosen 2026-12-07 from three variants).

Phone layout below 768px with bottom tabs; desktop layout from 1024px with a top navigation and no bottom tabs; 768 to 1023px uses the top navigation with a denser layout. Poster rails show about 3 cards on a phone so the next one peeks in. Touch targets are at least 44pt on iOS and 48dp on Android. Keyboard focus is always visible.

## Elevation & Depth

Depth comes from layer colour and a 1px `border`, not shadows. Text over artwork or video sits on a bottom scrim that fades into `background`.

## Shapes

Posters, cards and sheets use `md` to `xl` radii; buttons and chips are pills. A poster is always 2:3.

## Components

Primary action is one pill with the accent gradient; secondary is an outline pill. Rank numbers (one shared `RankBadge`, used in the Trending rail and the grid) sit bottom-left on the poster, small, white with a soft shadow over a bottom scrim; there is no blue rank gradient. Continue watching is a slim bar docked above the tabs with a muted, looping preview of the first episodes behind a scrim and a small play button; Home reserves its height so the last rail is never covered. Episodes open in a sheet over the video (about 60% height), a side panel on desktop. Loading uses skeletons that stop pulsing with reduced motion; empty and error states always say what happened and offer the next step.

## Decisions (2026-12-09 rework)

- **Tokens:** one palette from `src/constants/theme.ts`; Series, Player, Episodes sheet and Up next use accent / border tokens, never white fills. Behaviour numbers live in `src/constants/config.ts` (hero autoscroll 1000 ms, Up next 3 s).
- **Save:** one `SaveIcon` everywhere (Series, Player rail, My List); outline when off, filled accent bookmark when on, with a pop and a light haptic. Persisted.
- **Hero:** whole banner opens the Series page, Play keeps playing; autoscroll loops through clones and pauses while a finger is down.
- **My List:** three tabs, Saved / Liked / History (supersedes R20's Saved-and-Liked-only). A sliding accent pill marks the active tab. Cards are posters with a status chip (Not started / New EPs / Finished) or "EP n / N" under the title and a thin progress bar on the poster edge. All tabs share one empty state (accent icon circle, one line, Go to Home) and the grid has a skeleton.
- **Player:** the tab bar stays visible; controls sit above it.
- **Spacing:** grid gap 10 between posters, 20 between rows; screen gutter `Spacing.three`.
