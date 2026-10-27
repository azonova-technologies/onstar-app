# Feature 3.2 — Player: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-27
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/player`, cut from `main` at `b5cdfa9`. 2.5 and 3.1 were both already on `main` (squashed together in #7; the tree matched `feat/series-page`), so no rebase is needed. Pushed; pull request still to open (§9)
**Status:** Built and verified on web: tests (3 runs), lint, typecheck, static export, and a browser check at 375 px and 1440 px in light and dark, plus 768 px. Runs over **sample data** and the **local reference videos** (`D:\Azonova\Resources\Reference videos` through the local server on 8090) until the catalogue API and Cloudflare R2 exist. Unlocking, coins and VIP are drawn but not functional (production-only). Not run on iOS / Android devices (§7).

Decision letters restart at **A for 3.2**. Earlier decisions are written "3.1-C", "2.2-F" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **3.2 Player** (PDF page 3) | Dark stage; top bar `‹ [Series title] · EP 12 ⋯`; full-screen 9:16 video with a large centre ▶; right rail heart + `[N]`, Save, Episodes, Share; `EP 12 / 60 · Next: EP 13 (locked)`; scrubber; `0:42 / 1:58`; **1.0×**, **CC**, **Auto**. Notes: "Swipe up → next episode, down → previous. Tap → pause." · "Auto-plays the next episode; a locked one opens the Unlock sheet." · "Saves progress every 5 s so 'Continue watching' resumes exactly." |
| Wireframes 3.3 / 3.5 (page 3, context only) | The Episodes sheet's look (a white bottom sheet, which the Unlock sheet follows) and its "Auto-unlock" box (left for 3.3); Up next's countdown and "You finished it" (left for 3.5, with a seam) |
| Desktop Series page (**PDF page 8**) | The inline player built in 3.1; the "EP 13 is locked" card and its two buttons stay |
| `docs/feature-3.1-series-page-report.md` | Shared `SeriesPlayer`, `player-controls`, `use-player-keyboard`, `ComingSoonToast` / `useToast`, the lock rule (3.1-C), `video-source.ts`, `/player/[id]?ep=N`, decisions 3.1-A…AE, follow-ups §10 |
| `docs/feature-2.2-for-you-report.md` | Snapping vertical `FlatList` pager, preload window, tap vs double tap (`useTapGesture`), likes store, share helper, expo-video mock, the unhandled web `play()` promise |
| 2.5 / 2.3 / 2.1 / 1.5 reports | URL state via `router.setParams`, live region + iOS announce, `pressableOpacity`, `useTheme()`, 44 px targets, `src/test-utils/` factories, hydration loading shell, route folders hold routes only |
| Expo v57 docs + installed `expo-video` 57.0.5 source | `useVideoPlayer` recreates the player when the source changes; a player buffers from its source even without a view (preload); `currentTime` set before playback is where it begins on iOS / Android, but on web it does nothing until a `<video>` is mounted (so resume also seeks on `readyToPlay`); `timeUpdate` needs `timeUpdateEventInterval`; `playToEnd` comes from the `<video>` `ended` event on web |
| react-native-web 0.21 `Modal` source | `role="dialog"`, `aria-modal`, focus trap, focus back to the trigger and Escape (`keyup`) come for free, and `aria-label` is forwarded — but only once the modal is "active" (§6) |
| Your answers to Q1–Q8 | All eight recommendations approved (§4, marked) |

## 2. What was built

### Behaviour (phones, < 768 px)

| Action | Result |
| --- | --- |
| Open `/player/[id]?ep=N` | That episode, full screen. At the saved second when it's the saved episode, else from 0 |
| Open `/player/[id]` (no `?ep=`; Home's Continue watching) | The saved episode at the saved second (sample viewers: their sample episode) |
| **Swipe up / down** | Next / previous released episode, one per swipe; the old one pauses, the new one plays (from its start point). `?ep=` follows with `router.setParams` (no new Back step); the live region says "Episode 13 of 60" |
| Swipe past EP 1 / past the last released episode | Stays put |
| Swipe onto a **locked** episode | No player: a locked page (lock, "EP 13 is locked", **Unlock**) and the **Unlock sheet** opens; "Episode 13 is locked" is announced. Swipe down returns to the open episode, which plays |
| **Tap** the video | Pause / play after the 250 ms double-tap window. Paused shows the big centre ▶ |
| **Double tap** | Like (never unlikes), same store as For You (3.2-A) |
| Rail: **Like** (count), **Save**, **Episodes**, **Share** | 2.2's `ActionRail` as is: likes store, 3.1's saves store, "Episodes list is coming soon" (3.2-D), share sheet / Web Share / "Link copied". Rail taps never toggle playback |
| Bottom: `EP 12 / 60 · Next: EP 13 (locked)` | Or `Next: EP 4`, or `Last episode` / `Latest episode` (3.2-K). Read as "Episode 12 of 60. Next: episode 13, locked" |
| Scrubber, `0:42 / 1:58`, ▶/❚❚, **1.0×**, **CC**, **Auto** | Drag / tap to seek; speed cycles 1.0 → 1.25 → 1.5 → 2 → 0.75 and carries to the next episode; CC → "Captions are coming soon", Auto → "Quality options are coming soon" |
| **⋯** | Menu: **Go to series page** (works), **Autoplay settings** / **Report a problem** ("… coming soon"), **Close menu** (3.2-I) |
| Episode ends, next is open | Pages to it and plays from 0 |
| Episode ends, next is locked | Stays on the ended episode, stops, opens the Unlock sheet |
| Episode ends, last released / autoplay setting off | Stops |
| **Back** | Previous screen; opened by URL → `/series/[id]` (3.2-B) |
| Leave the screen / app to background / browser tab hidden | Pauses (and saves). Comes back paused unless it was playing |
| Locked `?ep=` by URL | Locked page + Unlock sheet (extends 3.1-AD) |
| Invalid `?ep=` (not a number, past the released episodes) | The saved episode (3.2-M) |
| Unknown id / load error / video error / loading | 3.1's states: "Series not found" + Go to Home; "Couldn't load this series" + Try again; "Couldn't play this episode" + Try again; named spinner |
| Web keyboard (phone width too) | Space play / pause · ← / → seek 5 s · ↑ / ↓ previous / next episode (also from a locked page) |

### Behaviour (desktop web, ≥ 768 px, page 8 — extended, not rebuilt)

| Action | Result |
| --- | --- |
| Open `/series/[id]` | Now-playing episode = saved episode, **at the saved second**, still paused (3.1-AA) |
| Episode ends, next open | Next one loads and plays (3.1-H) |
| Episode ends, next locked | Stops and opens the **Unlock dialog**; closing it moves focus to the locked card (the card and its buttons stay, 3.2-C) |
| **EP 13 ›**, ↓, a locked key | Unlock dialog (replaces 3.1's toast); closing returns focus to what was pressed |
| `/player/[id]?ep=N` at ≥ 768 px | Redirects to `/series/[id]?ep=N` (or `/series/[id]` without `?ep=`). Resizing across 768 px on the Player does the same |
| Escape | Closes the dialog; keyboard shortcuts are off while it's open |

### Unlock sheet (shared placeholder)

One `UnlockSheet`: a bottom sheet on phones, a centred dialog (max 440 px) on desktop. Lock, **EP 13 is locked**, `60 coins · your balance 120 coins` (3.1-AC constants), **Get coins & unlock**, **Go VIP**, ×. Both buttons → "Subscription feature is coming soon" (3 s). Nothing is unlocked and no coins change. It is a `role="dialog"` with `aria-modal`, named by its heading; focus goes to the heading on open and back to the trigger on close (or to a given target, §above); focus is trapped on web; Escape, backdrop tap, × and Android back close it; swipe-down (> 80 px) closes it on phones. The video is paused while it's open. 3.3's "Auto-unlock next episodes with coins" is not included.

### Progress model (§1.4)

- **Record (one per series):** `{ episodeNumber, positionSeconds, durationSeconds, updatedAt, furthestEpisodeNumber }`. `furthestEpisodeNumber` is the one field beyond the brief (3.2-F).
- **When it saves:** every 5 s while playing (an interval that only runs while playing), and on pause, seek end, episode change, episode end, screen blur / unmount, app background (`AppState`), and on web `visibilitychange` (hidden) and `pagehide`.
- **Skipped writes:** nothing moved since the last save (< 0.5 s on the same episode).
- **Quick-swipe guard (3.2-E):** an episode other than the saved one replaces it only after it has played 2 s (or once it's finished). The player also doesn't report anything until its resume seek is done, so the 0:00 before a seek can't overwrite 0:42.
- **Completion rule (3.2-E):** finished = ≥ 95 % watched or within the last 2 s. A finished episode moves progress to the next **open** episode at 0; if the next is locked, or it was the last, progress stays on the finished episode at its end.
- **Resume clamp (3.2-E):** a saved second within the last 2 s, or past the real length, starts the episode over; an unknown length uses the saved second as is.
- **Refetching (3.2-P):** a 5 s save only marks the Series / Home / See all queries stale (`refetchType: 'none'`), so the player doesn't re-render every 5 s. An episode change, episode end or leaving the screen refetches open screens.

### Data plumbing

- **One entry point** (`src/features/progress/watch-progress.ts`): `saveWatchProgress({ seriesId, episodeNumber, positionSeconds, durationSeconds })`, `getWatchProgress(seriesId)`, `getAllWatchProgress()`. Each waits for the store to finish reading AsyncStorage, so a fetch never sees an empty store by accident. Supabase replaces only these bodies.
- **Store:** Zustand + AsyncStorage under `onstar.watchProgress` (`storage-keys.ts`), shaped like the likes and saves stores. Only `watch-progress.ts` touches it.
- **Pure rules** (`watch-progress-rules.ts`): `isEpisodeFinished`, `progressToStore`, `shouldSaveProgress`, `resumePosition`, `mergeContinueWatching`, `continueWatchingFraction`, `nextRecord`. All unit-tested without timers.
- **Saver hook** (`use-watch-progress-saver.ts`): `report` / `setPlaying` / `flush`; positions live in refs. Tested with Jest fake timers.
- **Consumers:**
  - `fetchSeriesDetail` merges saved progress over the sample Continue watching (saved wins). "Continue EP N", the now-playing key, the default range chip and the lock rule's unlocked-through follow it. Unlocked-through is now the **furthest** episode reached (3.2-F).
  - `fetchHomeFeed` does the same, so Home's Continue watching and `/collection/continue-watching` show saved progress: bar = position / duration, `EP 12 / 60`, newest `updatedAt` first; a series watched for the first time appears once saved. Tapping resumes in the Player (3.2-H).
- **End-of-episode seam (3.2-H):** `afterEpisodeEnd(episodes, ended, autoplayNext)` returns `advance` / `locked` / `stop`. Phone and desktop both call it; 3.5 Up next replaces only the `advance` handling with its countdown. `useAutoplayNextSetting()` returns `true` until Settings 6.2.
- **Video source:** unchanged `src/lib/video-source.ts` + `EXPO_PUBLIC_VIDEO_BASE_URL` over the two 9:16 reference clips (3.1-Y). Real lengths: `101627-video-720.mp4` 13.5 s; `12618444_1080_1920_60fps.mp4` **9.6 s** (32 MB). No videos committed.
- No component imports mock data.

### File map

| File | Purpose |
| --- | --- |
| `src/app/player/[id].tsx` | Route (unchanged; 3.2 lives behind it) |
| `src/features/player/PlayerScreen.tsx` (+ test) | States, desktop redirect, then the phone Player |
| `src/features/player/PhonePlayer.tsx` | **New.** Pager, episode changes, autoplay, sheet, saver, announcements, top bar, toast |
| `src/features/player/PlayerPage.tsx` | **New.** One episode: stage player with rail and Next line, or the locked page |
| `src/features/player/PlayerTopBar.tsx` | **New.** ‹ Back, h1, ⋯ menu |
| `src/features/player/UnlockSheet.tsx` (+ test) | **New.** Shared sheet / dialog |
| `src/features/player/episode-end.ts` (+ test), `use-autoplay-next-setting.ts` | **New.** The 3.5 seam; the setting hook |
| `src/features/player/phone-player.ts` | **New.** Player window, clamp, opening episode, Next line (tested in `episode-end.test.ts`) |
| `src/features/player/SeriesPlayer.tsx` (+ test) | **Shared, extended:** `stage` variant; `isActive`, `startAt`, `mediaKey`, `onProgress`, `onPlayingChange`, `onSeeked`, controlled `speed`, `onDoubleTap`, `caption`, `overlay`, `episodeActions`; scrubber keeps its drag; video clip box (§6) |
| `src/features/progress/*` | **New.** Store, entry points, rules, saver (+ 2 tests) |
| `src/features/series/SeriesDesktop.tsx`, `SeriesScreen.tsx` (+ test) | **Shared:** resume, saver, Unlock dialog, quiet page toast while it's open |
| `src/features/series/series-detail.ts` (+ test), `use-series-navigation.ts` | **Shared:** merge saved progress, furthest-episode lock rule, `startSecondsFor`, `backToSeries` |
| `src/features/home/home-feed.ts` (+ 2 tests), `HomeScreen.tsx`; `src/features/genre/genre-catalogue.ts`, `CollectionScreen.tsx`, `use-grid-navigation.ts` | **Shared:** Continue watching from saved progress; Continue watching taps resume in the Player |
| `src/features/for-you/ForYouFeedList.tsx` (+ new test) | **Shared:** opens on any page (`initialScrollIndex`); finishes a smooth move that never ran (§6) |
| `src/components/ComingSoonToast.tsx` (+ test), `src/hooks/use-toast.ts` | **Shared:** `announce()` (screen readers only) and `announce={false}` (one live region at a time) |
| `src/types/progress.ts`, `src/types/home.ts`, `src/types/series.ts` | New progress types; `ContinueWatchingItem` position / duration / updatedAt / furthest; `SeriesProgress` position fields |
| `src/constants/player.ts`, `progress.ts`, `routes.ts` (`resumeHref`), `storage-keys.ts` | Copy, layout, timings, thresholds |
| `src/data/mock-home.ts` | Sample positions for Continue watching (3.2-G) |
| `src/test-support/expo-video-mock.tsx` | `currentTime` setter that records `seeks` |
| `src/features/taste-picker/TastePickerScreen.test.tsx` | Flaky 1.5 test fixed (separate commit, §6) |

No new packages.

## 3. Layout and accessibility

- **Phones (< 768 px):** the whole screen is the dark stage (`#0B0B0C` in both themes); `cover` video. Top bar on a translucent bar; rail on the right above the bottom bar; Next line, scrubber, ▶/❚❚, time, 1.0× · CC · Auto at the bottom. Checked at 375 px light and dark: matches 3.2, no horizontal scroll (375 / 375). The Unlock sheet follows the theme (white in light, dark in dark), like wireframe 3.3's sheet.
- **Desktop:** unchanged from 3.1; the dialog is centred with a dimmed backdrop. Checked at 1440 px dark (no horizontal scroll) and 768 px (see §5 for the known top-bar overflow).
- **Static web render:** `dist/player/<id>.html` and `dist/series/<id>.html` (16 + 16) hold only the "Loading series" spinner and no `<video>`.
- **Headings:** level 1 `[Series title] · EP 12`; the sheet's heading and the locked page's title are level 2.
- **Names:**
  - Player group: "[Title], episode 12 player".
  - Slider "Playback position", `aria-valuetext` "0:42 of 1:58", increment / decrement actions.
  - Next line: "Episode 12 of 60. Next: episode 13, locked".
  - Speed / CC / Auto / rail names as in 3.1 and 2.2.
  - ⋯ "More options" (`aria-haspopup`, `aria-expanded`); menu `role="menu"` with `menuitem`s.
  - Locked page button "Unlock episode 13".
- **Swipe alternatives:**
  - iOS / Android: the video is one element with actions **activate** (Play / Pause), **magic tap**, **Next episode** and **Previous episode**.
  - Web: Space, ← / →, ↑ / ↓ at every width.
  - A visible ▶/❚❚ button stays in the bar (3.2-U).
  - Off-screen pages are hidden from screen readers and hold no controls (no stray Tab stops).
- **Announcements:**
  - Episode changes, autoplay to the next episode and "Episode 13 is locked" go through the live region (`toast.announce`, no bubble), plus iOS `announceForAccessibility`.
  - While the sheet is open, only its own live region speaks (3.2-O).
- **Reduce Motion:** moves between episodes cut instead of sliding (programmatic scrolls aren't animated); the sheet has no slide. Preloaded neighbours never play.
- **Targets:** every control ≥ 44 × 44; hover 0.85 / press 0.7 via `pressableOpacity`. Controls are white on the dark stage in both themes.
- **Gestures:** the scrubber refuses to hand its touch to the pager (`onResponderTerminationRequest → false`; `touch-action: none` on web), so dragging it never turns into a swipe. Screen-reader users don't need the swipe (actions above).

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| **A** | Double tap | **You chose:** double tap likes, as For You (2.2-N); a single tap pauses after the 250 ms window |
| **B** | Back opened by URL | **You chose:** `/series/[id]` (3.1 used `/home`) |
| **C** | Desktop end with next locked | **You chose:** the Unlock dialog; the locked card and its buttons stay; closing moves focus to the card |
| **D** | Rail Episodes | **You chose:** "Episodes list is coming soon" (3.3 builds the sheet) |
| **E** | Thresholds | **You chose:** finished at ≥ 95 % or the last 2 s; another episode replaces the saved one after 2 s; resume within the last 2 s or past the end → from 0 |
| **F** | Going back re-locks episodes (3.1-C used the progress episode) | **You chose:** store `furthestEpisodeNumber`; unlocked-through = furthest reached. It never unlocks anything new (progress only moves to open episodes) |
| **G** | Sample Continue watching has no positions | **You chose:** sample positions in the mock (0:42 of 1:58 and similar). Resuming one on the 13.5 s / 9.6 s clips starts at 0 (clamp) |
| **H** | Continue watching tap | **You chose:** `/player/[id]` with no `?ep=` → resumes exactly (desktop redirects to the Series page, paused). The See all page does the same |
| I | ⋯ menu | Go to series page (works), Autoplay settings and Report a problem ("coming soon"), Close menu. A small menu in a transparent modal |
| J | Swipe technique | 2.2's `ForYouFeedList` reused as is (snapping `FlatList`); no gesture library. Pages: released episodes (3.1-W), locked ones included |
| K | Next line on the last released episode | `Last episode` for completed series, `Latest episode` for ongoing ones (Monsoon Hearts: 20 of 50 released) |
| L | Reduce Motion | No slide between episodes, no sheet slide, preloaded neighbours stay still. The episode the viewer opened or swiped to still plays, and autoplay-next still advances (it's the feature, and has its own setting) |
| M | Invalid `?ep=` | Not a released episode → the saved episode (as 3.1). A locked one → the locked page + sheet |
| N | Sheet animation on web | None on web (native: slide / fade, off with Reduce Motion). react-native-web's animated modal only becomes a dialog after a CSS `animationend` (§6) |
| O | Toast while the sheet is open | Drawn inside the modal so it isn't hidden; the page's own live region goes quiet meanwhile so it's read once |
| P | Query updates | 5 s / pause / seek / background saves mark Series, Home and See all stale; episode change, end and leave refetch open screens |
| Q | Desktop redirect | `<Redirect>` to `/series/[id]?ep=N` (no `?ep=` → `/series/[id]`) |
| R | Players alive | Previous, active, next (≤ 3); locked pages have none. On web the previous page's player appears after the list's first scroll (FlatList draws the initial window forward from the start page) |
| S | Next locked with autoplay off | The sheet still opens (it's the paywall, not autoplay) |
| T | Speed across episodes | Kept: the pager holds one speed for every page |
| U | Bar ▶/❚❚ button | Kept beside the time (not drawn in the wireframe): keyboard and web screen-reader users need a visible control (WCAG 2.2.2), as 2.2 did |
| V | Shared player key | Players are keyed by `seriesId:episode` (`mediaKey`), not the URL (§6) |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **76 suites, 599 tests passed** (520 before; 79 new). Run 3 times after the last change: all green each time. Remaining `act()` warnings are the pre-existing SignIn / TastePicker / VirtualizedList ones (§6) |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors |
| `npx expo export -p web` | `dist/player/` and `dist/series/`: 16 pages each (+ `[id].html`), only the "Loading series" shell, no `<video>`. The only MP4s in `dist/` are 2.2's bundled clips |

Browser check (built-in browser; dev server on **8082** because another session held 8081, + video server on 8090):

| Check | Result |
| --- | --- |
| 375 px light | Matches 3.2. `/player/ceo-secret-bride` opened EP 12 (saved), sample 0:42 clamped to 0 on the 13.5 s clip. Autoplay with sound was refused before any click → centre ▶ (3.1-AE); a tap played it. No horizontal scroll |
| Tap vs rail | Tap on the video played / paused; Like and Save taps did not pause (Like saved) |
| Episode ends | EP 11 ended → `?ep=12`, h1 EP 12, "Episode 12 of 60" announced, playing, history length unchanged. EP 12 ended → stayed on `?ep=12`, stopped, Unlock sheet, focus on its heading, progress EP 12 at its end. After the pager fix: EP 6 ended → list landed exactly on EP 7 and played |
| Locked `?ep=13` | Locked page, no `<video>`, sheet with `role="dialog"`, `aria-modal`, name "EP 13 is locked", focus on the heading. Escape closed it; **Unlock** reopened it; × closed it and focus returned to **Unlock** |
| Swipes | ↑ from EP 13 → EP 12 playing. Scroll swipes 12 → 14 (locked → sheet, announced) → 12 (playing). History length unchanged |
| Progress | 5 s save seen (EP 3 at 4.6 s, furthest 12 kept); reload saved EP 3 at 3.93 s on `pagehide`; reopening `/player/ceo-secret-bride` resumed EP 3 there; a later visit resumed EP 4 at 4.8 s |
| Home | Continue watching led with "The CEO's Secret Bride, EP 4 / 60", bar 36 % (4.8 / 13.5 s); sample rows 64 % and 17 %, newest first. Home → Series ("Continue EP 4") → Player resumed |
| 1440 px dark | Page 8 as in 3.1; resumed EP 4 at exactly 6.42 s, paused. **EP 13 ›** → dialog, Escape, focus back to the button. Locked key EP 14 → dialog, Go VIP → toast, focus stays inside, × → focus back to the key. EP 12 end → dialog → close → focus on the locked card. EP 10 end → EP 11 plays from 0. No horizontal scroll |
| Scrubber with a real mouse | Dragging along the bar (built-in browser, real mouse events) seeked to 84 % (11.3 of 13.5 s); the seek-end save wrote 11.14 s. **3.1 follow-up closed for dragging** (not checked in a separate Chrome window) |
| 768 px | `/player/...?ep=5` redirected to `/series/...?ep=5`, player 202 px. Page scrolls sideways by 72 px: the shared top bar (3.1 §10 item 2, unchanged, out of scope) |
| 375 px dark | Monsoon Hearts EP 4 end → sheet for EP 5 (dark sheet, readable); no horizontal scroll |
| Console | No errors |
| **Not checked** | iOS / Android devices, Expo Go / dev builds (expo-video native, `textureView`, swipe feel, memory with the 32 MB clip, safe areas, Android back on the sheet, swipe-down on the sheet); VoiceOver / TalkBack (actions, magic tap, live regions, `accessibilityViewIsModal`); app-background saving on a device; Safari / Firefox; **full screen** in a normal Chrome window (the built-in pane still never grants it, as in 3.1); a phone reaching the video server over the LAN; real touch swipes (the pane gives mouse only; swipes were driven by scrolling the list) |

**Note on the browser check:** the pane was hidden part of the time. A hidden pane pauses CSS animations and smooth scrolling, doesn't send scroll events, and reports the app as "background" (which correctly pauses the video and turns shortcuts off). It also looked as if someone else was clicking in the pane at times (speed changed, ‹ EP 11, CC). Each desktop check was therefore re-run as one self-contained step.

**Tests cover:**
- **Swipe:** next, previous, past EP 1, onto a locked episode (locked page, no player, sheet, announcement), back again; at most 3 players; preloaded next stays paused; speed carries over.
- **Taps:** video tap pauses after the window; Like / Save don't; double tap likes without pausing.
- **Autoplay:** next open (pages and plays), next locked (sheet, stays), last episode (stops), setting off (stops).
- **Progress:**
  - Rules: completion, thresholds, quick-swipe guard, resume clamp, merge (saved wins, first-time series, newest first, sample unlocks kept), bar.
  - Saver (fake timers): 5 s interval, skip when unchanged, no timer while paused, pause / seek / background / blur / unmount saves, episode change saves the old one, end → next open / stays before locked, stale vs refetch.
  - Screens: resume exact second (phone, `?ep=` of the saved episode, desktop paused), no save before the resume seek, save on pause and swipe, Home order and bars.
- **Unlock sheet:** content, named modal, both buttons toast, toast inside, × / backdrop / Android back, swipe-down rule, focus in and back to a target, dialog presentation.
- **Desktop:** locked key / ‹ › / ↓ / end → dialog; keyboard off while open; card kept; resume; save on pause.
- **Routes and states:** `/player` redirect at desktop width, `?ep=` locked / invalid, not found, load error, video error, Back (history vs Series page).
- **Accessibility:** stage actions (next / previous / magic tap), off-screen pages hidden, Reduce Motion (cut vs slide).
- **Shared:** stage variant, preload → active, `startAt` + clamp, `mediaKey`, seek end, controlled speed; pager initial page and fallback; toast `announce` / silent.

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| **Web: the stage scrolled sideways when a rail button got focus.** A `cover` `<video>` keeps its natural width (720 px), so the stage became scrollable, and focusing Like scrolled it 152 px (found in the browser) | The video sits in its own clipping box and is sized `width / height: 100%` (a replaced element ignores `left/right: 0`). This also fixes `contain` on desktop |
| **Web: the Unlock sheet could stay off screen and inactive.** react-native-web marks an animated modal active (role, Escape, focus trap) only after the CSS `animationend`; with animations paused (a hidden or background tab) it never came | No animation on web (decision N) |
| **Pager could move back an episode.** If autoplay's smooth scroll never ran (paused page), the list stayed at the old offset and the next scroll event moved the Player back | `ForYouFeedList` finishes a programmatic move without animation after its 1 s safety timer, but only when no scroll event arrived at all (a moving list or a swipe is left alone). Tested |
| **Same clip, same player (latent in 3.1).** The reference clips repeat every other episode, so EP 10 → EP 12 kept the old player (no restart, no seek) | Players are keyed by `seriesId:episode` (`mediaKey`) |
| iOS: `accessibilityViewIsModal` on the sheet panel hid its sibling toast live region | The flag moved to the wrapper holding both |
| The toast was in two live regions while the sheet was open (read twice) | The page's live region goes quiet while a sheet / dialog is open (decision O) |
| A swipe-through could overwrite real progress; a quick back-out could save 0:00 over 0:42 | Quick-swipe guard; no reports until the resume seek is done |
| `act()` warnings from the save → refetch landing after a test step | Tests let those refetches land (`settle()`, `endEpisode()`) |
| **1.5 test flaky:** "starts only one save on a double tap" failed about 1 run in 4 (also alone) | Cause: TanStack's batched "pending" update could land between the two presses and rename the button "Saving…", so the second `getByRole('Continue')` failed. The test now presses the same element twice (a real double tap). **Separate commit.** Test-only |
| Pre-existing `act()` warnings (SignIn 1.3, TastePicker 1.5, VirtualizedList in For You / Search) | **Not fixed:** they also appear on an untouched `main` checkout (TastePicker: 3 of 6 runs). Same as 3.1 §6 |
| React Compiler lint: refs read during render (sheet drag value, pan responder) | `useState` / `useMemo` instead |

## 7. Deviations from this brief (and why)

- **`furthestEpisodeNumber`** added to the progress record (decision F, your choice).
- **Invalid `?ep=`** resumes the saved episode instead of showing a locked state: there's no episode to show as locked (decision M). Locked `?ep=` does show it.
- **Bar ▶/❚❚ button** kept on phones (decision U); **no full screen** button on phones (the page already is full screen).
- **Web sheet without animation** (decision N).
- **Previous-page preload on web** starts after the first scroll (decision R).
- **Reduce Motion** doesn't stop the chosen episode or autoplay-next (decision L).
- **Shared changes** (all listed in §2's file map): `SeriesPlayer`, `ForYouFeedList`, `ComingSoonToast` / `useToast`, `series-detail`, `home-feed`, `genre-catalogue`, Home / See all taps, `SeriesDesktop` / `SeriesScreen`, types, the expo-video mock, one 1.5 test. Home, For You, Search, Genre and Series tests are green.
- **Extra files:** `PhonePlayer`, `PlayerPage`, `PlayerTopBar`, `phone-player.ts`, `constants/player.ts`, `constants/progress.ts`, `types/progress.ts`, `ForYouFeedList.test.tsx`.
- **Two commits:** the feature, plus the separate flaky-test fix.
- **Dev server port 8082** for the browser check (8081 was taken by another session).
- **Native devices:** not run by Claude (§5).

## 8. Supabase steps (manual)

Nothing to run for 3.2: progress is stored on the device. When accounts own progress:

1. **Table and RLS:**

```sql
create table public.watch_progress (
  user_id uuid not null references auth.users on delete cascade,
  series_id uuid not null references public.series on delete cascade,
  episode_number int not null check (episode_number >= 1),
  position_seconds numeric(8,2) not null default 0 check (position_seconds >= 0),
  duration_seconds numeric(8,2) not null default 0 check (duration_seconds >= 0),
  furthest_episode_number int not null check (furthest_episode_number >= 1),
  updated_at timestamptz not null default now(),
  primary key (user_id, series_id)
);
create index watch_progress_recent on public.watch_progress (user_id, updated_at desc);

alter table public.watch_progress enable row level security;
create policy "read own progress" on public.watch_progress
  for select using (auth.uid() = user_id);
-- No insert / update / delete policies: writes go through the function below only.
```

2. **Upsert RPC** (the body of `saveWatchProgress`). `furthest` only grows, and the client can't jump it past an open episode:

```sql
create or replace function public.upsert_watch_progress(
  p_series_id uuid, p_episode int, p_position numeric, p_duration numeric
) returns public.watch_progress
language plpgsql security definer set search_path = public as $$
declare result public.watch_progress;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  -- Later (payments): reject p_episode when it is locked for this user (free_episodes / episode_unlocks / VIP).
  insert into public.watch_progress as w
    (user_id, series_id, episode_number, position_seconds, duration_seconds, furthest_episode_number, updated_at)
  values (auth.uid(), p_series_id, p_episode, greatest(p_position, 0), greatest(p_duration, 0), p_episode, now())
  on conflict (user_id, series_id) do update set
    episode_number = excluded.episode_number,
    position_seconds = excluded.position_seconds,
    duration_seconds = excluded.duration_seconds,
    furthest_episode_number = greatest(w.furthest_episode_number, excluded.episode_number),
    updated_at = now()
  returning * into result;
  return result;
end $$;
revoke all on function public.upsert_watch_progress(uuid, int, numeric, numeric) from public, anon;
grant execute on function public.upsert_watch_progress(uuid, int, numeric, numeric) to authenticated;
```

3. **Reads:** `getWatchProgress` / `getAllWatchProgress` become `select … from watch_progress where user_id = auth.uid()` (RLS does the filter). Continue watching = that list joined to `series`, newest `updated_at` first; the completion rule stays in the client (or moves into the RPC).
4. **What 3.3 / payments need:**
   - `episode_unlocks` (3.1 §8 step 3), written only by a server-side function after a coin spend or a VIP check.
   - `series_detail` should compute `is_locked` from `free_episodes`, unlocks and VIP. **Not** from `furthest_episode_number` once real unlocks exist: until then, furthest stands in for the sample viewer's unlocks.
   - An "auto-unlock next episodes with coins" preference column (3.3).
   - Guest accounts (1.3 anonymous sign-in) get rows too, and they carry over when the account is upgraded to Google.
5. Still open from 1.5: **run `supabase/migrations/20261021000000_profile_taste_preferences.sql`**.

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `main` at `b5cdfa9` (#7 = 2.5 + 3.1, squashed). `git switch main` → `git pull` → `git switch -c feat/player` |
| This branch | Two commits: `test(taste-picker): …` (the flaky test) and `feat(player): …` (3.2). **Pushed** to `origin/feat/player`. Nothing from the videos folder committed |
| Pull request | https://github.com/azonova-technologies/onstar-app/compare/main...feat/player → **Create pull request** → **Squash and merge** |
| Rebase | Not needed (base is `main`) |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/player` |
| Still open | 1.5 docs PR: https://github.com/azonova-technologies/onstar-app/compare/main...docs/taste-picker-report. Remote branches `feat/genre-page` and `feat/series-page` are merged (#7) and can be deleted |

## 10. Follow-up tasks

1. **3.3 Episodes sheet:** replace "Episodes list is coming soon" on the rail; reuse `EpisodeGrid` and the `UnlockSheet` for locked keys; "Auto-unlock next episodes with coins".
2. **3.5 Up next:** a 5 s countdown in `afterEpisodeEnd`'s `advance` branch (one place, both layouts); "You finished it" + 3 similar series in the `stop` branch for the last episode.
3. **Settings 6.2:** an "Autoplay next episode" toggle behind `useAutoplayNextSetting()`; the ⋯ menu's "Autoplay settings" then opens it.
4. **Payments / Unlock:** real coin spend and VIP behind both buttons; `episode_unlocks`; the lock rule moves server-side (§8).
5. **Supabase `watch_progress`** (§8): replace the bodies in `watch-progress.ts`.
6. **R2 / HLS:** real episode URLs and lengths in `src/lib/video-source.ts`; with real 1–2 min episodes the sample 0:42 resumes properly (today it clamps to 0 on the short clips).
7. **Device checks:** iOS / Android (swipe feel, memory with 3 players and the 32 MB clip, `textureView`, Android back and swipe-down on the sheet, app-background saving), VoiceOver / TalkBack (stage actions, magic tap, announcements, modal focus), Safari / Firefox, full screen in a normal Chrome window, real touch swipes, LAN video server.
8. **Top bar at 768–870 px** (3.1 §10 item 2, still open; 72 px sideways scroll at 768).
9. **Test noise:** the pre-existing `act()` warnings in SignIn, TastePicker ("saves genres … then replaces with Home") and `VirtualizedList`.
10. Carry-overs: 3.1 (catalogue API, real posters), 2.5, 2.2 (feed API, likes table, Tab-order re-check), 1.5 (migration, docs PR).

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions |
| `npm run videos` | **Local video server** for the temporary episode videos on port 8090. `npm start` / `npm run web` now start it automatically; `VIDEO_DIR` changes the folder |
| `.env.local` | `EXPO_PUBLIC_VIDEO_BASE_URL=http://<PC LAN IP>:8090` (`ipconfig`) works on web and phones. Left empty, phones in development use the PC address Expo Go connects to, and web uses `http://localhost:8090`. Windows Firewall must allow Node.js on Private networks |
| `npm start` / `npm run web` | Expo Go / web at `http://localhost:8081` |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach the screen:** Home → Continue watching (resumes); any Series page → Play / Continue; or open `/player/ceo-secret-bride` (sample viewer at EP 12, 13+ locked) or `/player/monsoon-hearts?ep=4` (EP 5 locked).

**Check manually:**
- Phone width: swipe (or ↑ / ↓), tap, double tap, rail; let EP 11 and EP 12 of The CEO's Secret Bride finish; open `?ep=13`.
- Watch > 5 s, go Back, reload, reopen `/player/ceo-secret-bride`, then look at Home.
- Desktop: reload a Series page (resumes paused); **EP 13 ›**, a locked key, Escape; let EP 12 finish.

---

## Summary

✅ **What was built**
- Phone Player (3.2): a vertical pager of released episodes. Swipe up / down for next / previous, tap to pause, double tap to like; the For You rail (Like, Save, Episodes, Share); Next line, scrubber, time, speed, CC / Auto; the ⋯ menu.
- Autoplay into the next open episode. A locked one (by swipe, end of episode or URL) shows the locked page and the Unlock sheet; one seam (`afterEpisodeEnd`) for 3.5 Up next; an autoplay setting hook.
- Watch progress:
  - saves every 5 s and on pause, seek, episode change, end, leave, background and page hide;
  - pure, tested rules for completion, the quick-swipe guard, the resume clamp and the merge;
  - exact resume on phones and desktop;
  - Home's Continue watching from saved progress (bar, order, first-time series) and resuming on tap.
- A shared, accessible Unlock sheet / dialog (placeholder: both buttons only toast).
- Desktop page 8: resume at the saved second, dialog for locked targets and the end of an episode, `/player` redirect at desktop width.
- Four bugs found in the browser and fixed (stage sideways scroll, inactive web modal, pager stuck after autoplay, same-clip player reuse); one flaky 1.5 test fixed (separate commit).
- 79 new tests (599 total); lint, typecheck and web export clean; browser-checked at 375 / 768 / 1440 px in light and dark.

⚠️ **Assumptions made**
- Thresholds: finished at ≥ 95 % or the last 2 s; a new episode counts after 2 s; resuming in the last 2 s or past the end starts over.
- Unlocked-through is the furthest episode reached, so going back never re-locks.
- Sample Continue watching has sample positions; on the short reference clips they resume from 0.
- Invalid `?ep=` resumes the saved episode; the last released episode says "Last episode" (completed) or "Latest episode" (ongoing).
- Reduce Motion cuts between episodes but still plays the chosen episode and autoplays the next.
- On web the sheet appears without animation; the previous episode preloads after the first scroll.
- A ▶/❚❚ button stays in the phone bar for keyboard and screen-reader users.

🔲 **Follow-up tasks**
- Open and squash-merge the 3.2 PR; merge the 1.5 docs PR; run the 1.5 migration.
- 3.3 Episodes sheet, 3.5 Up next, Settings autoplay toggle, payments / Unlock.
- Supabase `watch_progress` (+ RPC), R2 / HLS videos.
- Device checks (iOS / Android, VoiceOver / TalkBack, Safari / Firefox, full screen, touch swipes, LAN).
- Shared top bar at 768–870 px; pre-existing test warnings.
