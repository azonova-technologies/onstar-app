# UI/UX redesign rework — per-item report (2026-12-09)

Scope: the A1–D4 rework brief plus the follow-ups (continue bar, Android pass, review skills, left-alone items).
Rules held: no palette changes (shared theme tokens only), behaviour numbers in `src/constants/config.ts`, parity across Android / iOS / web, ≥ 4.5:1 contrast, ≥ 44pt touch targets.

Verification at the end: `tsc` clean, lint clean, Jest 132 suites / 1480 tests passing. Manual runs on web (:8081), iOS (iPhone 17 simulator) and Android (`onstar_large` emulator).

## Items

| Area | What changed | Main files | Verified |
|---|---|---|---|
| Brand / splash | New mark, wordmark and tagline entrance. Native-driver-safe animation (sampled stops instead of `easing` on `interpolate`, which Android and iOS reject). Splash length in config. | `features/splash/*`, `constants/splash.ts`, `assets/brand/*` | iOS, Android, web, Jest |
| App icons / favicons | Regenerated from `onstar-logo-source.png`; adaptive icon layers; PWA icons and manifest. Unused template images and the old logo removed. | `scripts/make-icons.mjs`, `assets/images/*`, `public/*`, `app.json`, `+html.tsx` | Android launcher, web tab |
| Home hero | Autoscroll interval in config (`HERO_AUTOSCROLL_MS`); pauses on drag, focus and (web) hover; wraps last → first. | `ui/HeroBanner.tsx`, `constants/config.ts` | web (held while hovered), iOS and Android (wrap), Jest |
| Rank badges | Bottom-left rank badge replaces `RankCard`. | `ui/RankBadge.tsx`, `ui/PosterCard.tsx` | all three platforms, Jest |
| Save on cards | Bookmark (`SaveIcon`) on Home cards; same store as Series and Player; 44pt hit area; `aria-pressed` with a constant label. | `ui/PosterCard.tsx`, `icons/SaveIcon.tsx`, `HomeScreen.tsx` | all three platforms, Jest |
| Continue bar | Plain surface bar as before; only the portrait thumb behind the play button plays the free episodes (muted, `CONTINUE_PREVIEW_EPISODES`, `CONTINUE_PREVIEW_CLIP_MS`). Poster fallback; poster only under reduced motion, data saver, background or unfocus. | `ui/ContinueBar.tsx`, `home/ContinuePreview.tsx`, `home/use-continue-preview-sources.ts` | web, iOS, Android |
| My List | Saved / Liked / History kept as three tabs with a sliding pill; shared empty state; skeleton; status chip or "EP n / N"; in-poster progress; History list with Clear and undo. | `features/my-list/*`, `features/history/*`, `types/my-list.ts` | all three platforms, Jest |
| Player | Tab bar kept visible, controls above it; up-next countdown in config (`UP_NEXT_COUNTDOWN_S`). | `features/player/*` | Android, web, Jest |
| Series | Save, episode grid and locked-episode cards aligned to tokens. | `features/series/*` | all three platforms, Jest |
| Tokens / docs | Unused `continueScrim` removed. `DESIGN.md` has a "Decisions (2026-12-09 rework)" section; older docs updated ("Coming soon", R20 superseded). | `constants/theme.ts`, `DESIGN.md`, `docs/*` | review |
| Tooling | `tsconfig` excludes `data` and `skills`. | `tsconfig.json` | `tsc` |

## Review-skill pass (improve-ui, fixing-accessibility, fixing-motion-performance)
The skills live in the untracked `skills/` folder, so their rules were applied by hand rather than through the skill runner.
- Accessibility: continue-bar autoplay now respects reduced motion (WCAG 2.2.2); Save label made constant with `aria-pressed`; contrast on touched pairs 4.63–18.16:1; targets ≥ 44pt.
- Motion: only transform and opacity, native driver where possible, one video decoder.

## Found but left alone / open
- No on-screen pause button for the hero on touch (drag, focus and hover do pause). Decision pending.
- Android dev-client red boxes on a cold relaunch (`expo-router` `useLinking`, `ExpoNavigationBar.setHidden`) are library-internal.
- Onboarding "Hindi" chip renders teal on Android; probably pre-existing, not investigated.
- Home header overlaps the hero Play button mid-scroll (pre-existing).
- Not visually checked: History swipe-to-remove, My List skeleton, continue-bar pause rules and poster fallback on device, Android Up next.
