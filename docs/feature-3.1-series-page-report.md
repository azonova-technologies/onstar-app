# Feature 3.1 — Series page: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-26
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/series-page`, cut from `feat/genre-page` at `c3846b9` (2.5 is not merged into `main` yet, and 3.1 needs its breadcrumb and not-found state). Pushed to GitHub; pull request still to open (§9)
**Status:** Built and verified on web: tests, lint, typecheck, static export, and a browser check at 375 px and 1440 px in light and dark (plus 768 px). Runs over **sample data** and **local reference videos** until the catalogue API and Cloudflare R2 exist. Coins, VIP and unlocking are drawn but not functional (production-only). Not run on iOS / Android devices (§7).

Decision letters restart at **A for 3.1**. Earlier decisions are written "2.5-D", "2.2-F" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **3.1 Series page** (PDF page 3) | Cover "or silent trailer loop" with Back (top-left) and Share (top-right) circles. `[Series title]`, `60 episodes · Romance · Hindi · Completed`, synopsis clamped to 2 lines with **More**. **▶ Play EP 1** + bookmark. **Episodes** with `EP 1–4 free` on the right; chips **1–30 · 31–60**; 6-column keys, 5+ greyed with a lock. **You may also like**: 9:16 posters. Notes: "Returning viewer: main button reads 'Continue EP 12'" · "Free-episode count is set per series in Admin" |
| Desktop Series page (**PDF page 8**) | Top bar; 9:16 player (≈340 px) with progress, `II 0:42 / 1:58`, **1.0×**, **CC**, **Auto**, full screen; **‹ EP 11** / **EP 13 ›**; keyboard hint. Right: breadcrumb `Home › Romance › [Series title]`, title, `Now playing EP 12 of 60 · Romance · Hindi · Completed`, **Like · My List · Share**, full synopsis, the **EP 13 is locked** card (60 coins · your balance 20 coins · **Get coins & unlock** · **Go VIP**), Episodes with 10 keys per row (12 filled). **More like this**: 6 posters with genre · eps |
| Wireframe 3.2 (page 3, context only) | Player look (dark stage, EP n / total, speed / CC / Auto), "auto-plays the next episode; a locked one opens the Unlock sheet", "saves progress every 5 s" → kept for 3.2 |
| `docs/feature-2.5-genre-page-report.md` and the 2.3 / 2.2 / 2.1 / 1.5 reports | One fetch over a pure body, TanStack queries, URL state via `router.setParams`, chips as radios, live region + iOS announce, hydration loading shell, `src/test-utils/` factories, `pressableOpacity`, `useTheme()`, 44 px targets; 2.2's likes store, share helper and expo-video mock |
| `D:\Azonova\Resources\Reference videos` | 5 MP4 files + 1 PDF (licence notes). Only two are 9:16 (§4 Y). Never committed |
| Expo v57 docs and `expo-video` 57.0.5 source | `useVideoPlayer` recreates the player when the source changes; web player supports `playbackRate`, `currentTime`, `seekBy`, `playToEnd`, and `VideoView.enterFullscreen()`; its `play()` doesn't catch a blocked autoplay (as 2.2 found) |
| Plan decisions A–T | Given in the brief. Three conflicts were asked about in chat and answered (§4 U, X, Y) |

## 2. What was built

### Behaviour

| Action | Result |
| --- | --- |
| Open `/series/[id]` (any poster, For You's Episodes, Search, or by URL) | Series page. Phones get 3.1, desktop (≥ 768 px) page 8 |
| **Phone cover** | Muted, looping trailer of EP 1 with Back and Share over it. A still cover instead when Reduce Motion is on (or not known yet) or the video fails. Pauses while another screen covers the page |
| **Play EP 1** / **Continue EP 12** | `/player/[id]?ep=N`: full-screen player with Back, title `[Title] · EP 12`, play / pause, scrubber and time. Plays with sound |
| Bookmark (phone) / **My List** (desktop) | Saves the series on this device. Same state as For You's **Save** (now working), so they stay in sync |
| **Like** (desktop) | Same like as For You's heart |
| **Share** | 2.2 share helper: share sheet / Web Share / copy. "Link copied" or "Couldn't share this series." in the toast |
| Synopsis | Phone: 2 lines, **More** / **Less** (`aria-expanded`). Desktop: in full |
| Range chip | Shows that range's keys. Defaults to the range of the current episode |
| Open key | Phone: Player at that episode. Desktop: that episode loads in the inline player (`?ep=N`, no new Back step) |
| Locked key, the locked card, **Get coins & unlock**, **Go VIP** | Toast **"Subscription feature is coming soon"** for 3 s. Nothing else happens |
| Desktop player | Play / pause, tap-to-pause on the video, scrubbable bar (click or drag), `0:42 / 1:58`, speed 1.0× → 1.25× → 1.5× → 2× → 0.75×, full screen. **CC** → "Captions are coming soon", **Auto** → "Quality options are coming soon" |
| **‹ EP 11** / **EP 13 ›** | Previous / next episode. A locked target shows the toast |
| Episode ends (desktop) | Next one loads and plays if it's open. Otherwise playback stops and focus moves to the locked card |
| Keyboard (desktop web) | Space play / pause · ← / → seek 5 s · ↑ / ↓ previous / next episode. Only while focus is on the page body or inside the player |
| Related poster | That series as a new pushed screen; Back returns |
| Breadcrumb | **Home** → `/home`, **Romance** → `/genre/romance`, title is the current item |
| Back (phone cover, Player) | Previous screen, or `/home` when opened by URL |
| Unknown id (`/series/nope`, `/player/nope`) | "Series not found" + **Go to Home** (2.5's `GridNotFound`) |
| Load fails | "Couldn't load this series" + "Check your connection and try again." (`role="alert"`) + **Try again** |
| Video fails | "Couldn't play this episode" (`role="alert"`) + **Try again** (fresh player) |
| Loading | Named spinner "Loading series". The static web pages hold only this |
| Old `/watch/[seriesId]?episode=N` links | Redirect to `/player/[id]?ep=N` |

### Lock rule (decision C)

An episode is **locked** when its number is greater than the series' `freeEpisodes` **and** greater than the viewer's sample unlocked-through. Continue-watching series count as unlocked up to their progress episode.

| Viewer | Result |
| --- | --- |
| New (e.g. Monsoon Hearts) | EP 1–4 open, 5+ locked (matches 3.1) |
| Returning at EP 12 (The CEO's Secret Bride) | EP 1–12 open, 13+ locked; locked card says **EP 13 is locked** (matches page 8) |
| The Reborn Queen (`freeEpisodes: 10`, viewer at EP 3) | EP 1–10 open, 11+ locked |

`isEpisodeLocked(n, free, unlocked)` is a pure, tested function. The fetch returns each episode with `isLocked` already worked out, so the API can own the rule later.

### Data plumbing

- **One entry point:** `fetchSeriesDetail({ seriesId })` returns `{ series, episodes, progress, related }` (`SeriesDetail`). Its pure body `seriesDetailFrom(catalogue, continueWatching, { seriesId })` takes the catalogue and progress as arguments, so tests pass large or odd catalogues. Lives in `src/features/series/series-detail.ts`.
- **Query:** `useSeriesDetail(id)` is a TanStack `useQuery` keyed `['series', { id }]`. Idle (no request) for an unknown id.
- **Episodes:** released episodes only (1…`releasedEpisodeCount`), decision W.
- **Progress:** read from Home's Continue watching. Nothing is saved (decision R).
- **Related** (`relatedSeries`, pure and tested): same primary genre first, then series sharing a tag (case-insensitive), then the rest; inside each group most liked, then A–Z; never the series itself; up to 10. Desktop shows 6.
- **Ranges** (`episodeRanges`, `rangeIndexFor`): chips of 30. 45 → `1–30 · 31–45`; 60 → two; 80 → three; exactly 30 → one; 31 → `1–30 · 31`.
- **Types extended, not duplicated:** `Series.synopsis` and `Series.freeEpisodes` (all 16 sample series and all 4 test factories). New `src/types/series.ts` for the page's own shapes.
- **Video source:** `src/lib/video-source.ts`. `episodeVideoUrl(seriesId, episodeNumber)` builds `<EXPO_PUBLIC_VIDEO_BASE_URL>/<file>` and cycles the two 9:16 clips (a per-series offset, then one clip per episode, so neighbours always differ). Missing or blank env → `http://localhost:8090`. Cloudflare R2 replaces only this file and the env value.
- **Saves:** `useSeriesSave(id)` over a Zustand store saved to AsyncStorage (`onstar.savedSeries`), shaped like 2.2's likes store.
- **Static export:** `generateStaticParams()` in `src/app/series/[id].tsx` and `src/app/player/[id].tsx` → 16 + 16 pages.
- No component imports mock data (only `series-detail.ts` does, as `genre-catalogue.ts` does).

### File map

| File | Purpose |
| --- | --- |
| `src/app/series/[id].tsx` | Route (was the placeholder) + `generateStaticParams` |
| `src/app/player/[id].tsx` | **New** phone Player route + `generateStaticParams` |
| `src/app/watch/[seriesId].tsx` | Now a redirect to `/player/[id]?ep=N` (decision U) |
| `src/features/series/SeriesScreen.tsx` (+ test) | States, toast, share, layout switch. Also `SeriesLoadError`, `SeriesLoadingShell`, `desktopEpisode()` |
| `src/features/series/SeriesPhone.tsx` | 3.1 layout |
| `src/features/series/SeriesDesktop.tsx` | Page 8 layout + `desktopColumns()` (player / details / key widths) |
| `src/features/series/EpisodeGrid.tsx` | Heading + free label, range radios, keys |
| `src/features/series/LockedEpisodeCard.tsx` | "EP N is locked" card |
| `src/features/series/SeriesSynopsis.tsx`, `RelatedSeries.tsx`, `SeriesButton.tsx` | Synopsis with More / Less; related rail / row; shared button |
| `src/features/series/series-detail.ts` (+ test) | Fetch, pure body, lock rule, ranges, related, labels, `?ep=` parsing, query key, sample ids |
| `src/features/series/use-series-detail.ts` (+ test), `use-series-navigation.ts` | Query; navigation actions |
| `src/features/player/SeriesPlayer.tsx` (+ test) | **Shared** expo-video player: `full` (desktop), `minimal` (phone Player), `background` (cover). For 3.2 to build on |
| `src/features/player/PlayerScreen.tsx` (+ test), `StageBackButton.tsx` | Minimal phone Player; white Back for the dark stage |
| `src/features/player/player-controls.ts` (+ test), `use-player-keyboard.ts` (+ test) | Speed cycle, time format, seek clamp, scrub fraction, key mapping; web shortcut listener with the focus rule |
| `src/features/player/watch-redirect.test.tsx` | Old link redirect |
| `src/components/ComingSoonToast.tsx` (+ test), `src/hooks/use-toast.ts` | **Shared** 3 s toast with live region + iOS announce |
| `src/components/icons/LockIcon.tsx`, `FullscreenIcon.tsx` | Drawn with Views (2.1-C) |
| `src/features/for-you/use-series-saves.ts` (+ test) | Saves store |
| `src/lib/video-source.ts` (+ test) | Temporary video URLs |
| `src/types/series.ts`, `src/constants/series.ts` | Types; copy, sizes, timings, speeds, player colours |
| `src/types/home.ts`, `src/data/mock-home.ts`, `src/test-utils/series.ts` + 3 test factories | **Shared:** `synopsis`, `freeEpisodes` |
| `src/features/for-you/ActionRail.tsx`, `src/constants/for-you.ts` (+ For You test) | **Shared:** Save works (decision X) |
| `src/features/genre/Breadcrumb.tsx`, `GridNotFound.tsx`, `src/components/AppTopNav.tsx` (+ test) | **Shared:** breadcrumb trail; no current nav item allowed |
| `src/constants/routes.ts`, `storage-keys.ts`, `pending-features.ts` | `playerHref` → `/player/[id]?ep=`, `seriesEpisodeHref`; saves key; Series and Player placeholder copy removed |
| `src/test-support/expo-video-mock.tsx` | `playbackRate`, `enterFullscreen` |
| `src/features/genre/use-genre-series.test.tsx` | One racy 2.5 test made deterministic (§6) |
| `.env.example`, `.claude/launch.json` | `EXPO_PUBLIC_VIDEO_BASE_URL` with the LAN-IP note; a `videos` launch entry for the local server |
| `TASKS.md` | 3.1 entry |

No new packages: `expo-video` was already installed (2.2).

## 3. Layout and accessibility

- **Phones (< 768 px):** full-width scroll, no tab bar (pushed screen). Cover = width × 0.68 + safe-area top. 16 px gutters. Keys: 6 per row, 8 px gaps (≈ 50 × 44 px at 375). Related rail: 3 posters visible. Checked at 375 px: no horizontal scroll; matches 3.1.
- **Desktop (≥ 768 px):** `AppTopNav` with **no** item current. 960 px column, 24 px gutters, no footer. Two columns: a 9:16 player of 340 px beside the details. Between 768 and 1024 px the player narrows first (202 px at 768) so 10 keys of ≥ 44 px still fit (6 px gaps). At the narrowest width the player's right-hand buttons move to a second row. "More like this": 6 posters in one row. Checked at 1440 px: no horizontal scroll; matches page 8.
- **Static web render:** `dist/series/<id>.html` and `dist/player/<id>.html` contain only the "Loading series" spinner (no `<video>`).
- **Themes:** page follows `useTheme()`; the player stage and its controls are dark in both themes (as For You). Checked light and dark at 375 and 1440.
- **Headings:** level 1 is the series title (or "Series not found" / the error title / `[Title] · EP 12` on the Player). **Episodes**, **You may also like** and **More like this** are level 2.
- **Names:**
  - Keys: "Episode 3", "Episode 5, locked", "Episode 12, now playing" (desktop; `aria-current` on web).
  - Range chips: `radio`s in a `radiogroup` named "Episode range".
  - Free label read as "Episodes 1 to 4 are free".
  - Player: a `group` named "Title, episode 12 player"; slider "Playback position" with `aria-valuetext` "0:42 of 1:58" and increment / decrement actions on phones; time read as "0:42 of 1:58"; "Playback speed 1.25×"; "Captions, coming soon"; "Quality, coming soon"; "Full screen"; "Previous episode, EP 11"; "Next episode, EP 13, locked".
  - Like / My List / Save: `aria-pressed`. Save: "Save [Title] to My List". Share: "Share [Title]".
  - Locked card: a `group` named "EP 13 is locked. 60 coins · your balance 120 coins". It is focusable by script only (`tabIndex=-1`), for the end-of-episode focus move.
  - Related posters: links named "Monsoon Hearts, Romance, 50 episodes".
- **Cover video:** `aria-hidden` + `importantForAccessibility="no-hide-descendants"`, no pointer events.
- **Announcements:** `ComingSoonToast` keeps a polite live region mounted; each message re-mounts its text so a repeat is read again; iOS also gets `announceForAccessibility`. The visible bubble is hidden from screen readers so it isn't read twice.
- **Targets:** every key and control at least 44 × 44 (keys measured 44–52 px wide, 44 px tall in the browser). Hover 0.85 / press 0.7 via `pressableOpacity`.
- **Keyboard order (desktop web):** top bar → player (slider, Play, speed, CC, Auto, Full screen) → ‹ EP / EP › → breadcrumb Home, Romance → Like, My List, Share → Get coins & unlock, Go VIP → range chips → keys → related posters. The video's tap surface isn't a Tab stop.
- **Motion:** the trailer only plays when Reduce Motion is known to be off.

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| A | Data | `fetchSeriesDetail` over the pure `seriesDetailFrom`; `useSeriesDetail` keyed `['series', { id }]`, idle for unknown ids; in `src/features/series/` (brief) |
| B | Types | `synopsis` and `freeEpisodes` added; `language` **already existed** (2.1), so it was reused (brief) |
| C | Lock rule | Locked when > free AND > unlocked-through; Continue watching = unlocked through progress; pure and tested (brief) |
| D | Locked behaviour | Grey + lock; key, card, Get coins & unlock, Go VIP → toast (brief) |
| E | Toast | New shared `ComingSoonToast` + `useToast` (no toast existed; For You's is inline), 3 s, live region + iOS announce (brief) |
| F | Video source | `src/lib/video-source.ts`, `EXPO_PUBLIC_VIDEO_BASE_URL`, cyclic mapping (brief) |
| G | Player | `expo-video` in one shared `SeriesPlayer` in `src/features/player/` (brief) |
| H | Desktop player | All listed controls; CC / Auto toasts; ‹ / › with locked toast; autoplay next only if open, else stop + focus the card; hint under the player (brief) |
| I | Keyboard | Body or inside the player only; scroll prevented only for handled keys (brief). Space on a focused player button is left to that button |
| J | Phone Play | Play EP 1 / Continue EP N → minimal Player; placeholder copy removed (brief) |
| K | Phone cover | Muted looping EP 1 trailer; static on Reduce Motion or error; hidden from AT (brief) |
| L | Episodes grid | Chips of 30 as radios; default = current range; 6 / 10 columns; free label right; desktop fills now-playing; names as specified; ≥ 44 × 44 (brief) |
| M | Synopsis | Phone 2 lines + More / Less (`aria-expanded`); desktop full (brief) |
| N | Like / My List / Share | 2.2 like store and share helper reused; save store added (X). Phone: bookmark + cover Share. Desktop: Like · My List · Share (brief) |
| O | Related | Genre, then tags, likes, A–Z, excluding itself; pure and tested; phone rail / desktop 6 (brief) |
| P | Desktop chrome | Top bar with nothing current, 3-part breadcrumb, 960 px column, 340 px player narrowing below 1024, no footer (brief) |
| Q | States | Named spinner; not found via `GridNotFound`; load error + retry; in-player error + retry (brief) |
| R | Progress | Read only (brief) |
| S | Static export | Both dynamic routes export all 16 series (brief) |
| T | Back / headings | 2.5 pattern; h1 title, h2 sections (brief) |
| **U** | Player URL | **You chose:** build the Player at `/player/[id]?ep=N`, point `playerHref` (For You, Search) there, and redirect the old `/watch/[seriesId]?episode=N` |
| **V** | Related rail too short | With 16 series, genre + tags give 1–3 matches, so the rest of the catalogue follows in the same order (likes, A–Z), up to 10. Rails and the 6-poster row are always full |
| **W** | Ongoing series | The grid lists **released** episodes only (Monsoon Hearts: 20 of 50, one chip `1–20`). The meta line keeps the planned total and says "Ongoing" |
| **X** | Save state | **You chose:** a device-local saves store (like likes); For You's Save, the phone bookmark and desktop My List share it. The My List tab stays a placeholder |
| **Y** | Reference videos | **You chose:** the two 9:16 clips only: `101627-video-720.mp4` (720×1280, 13.5 s, 4.9 MB) and `12618444_1080_1920_60fps.mp4` (1080×1920, 60 fps, 32 MB, fragmented MP4). Left out: `101411-video-720.mp4` (1280×720), the two 960×540 `watermarked_preview` files (paid-stock previews) |
| **Z** | Desktop now-playing episode | In the URL as `?ep=N` via `router.setParams` (no new Back step); refresh keeps it. A locked, missing or invalid `?ep=` falls back to the viewer's progress (or EP 1) |
| **AA** | Desktop autoplay on load | No: the page opens paused on the now-playing episode (sound + browser autoplay rules). Once playing, the next open episode autoplays after the end |
| **AB** | "Coming soon" controls and `aria-disabled` | Not set: React Native's `Pressable` treats `aria-disabled` as disabled on iOS / Android, which would block the toast. The names and the toast say what happens |
| **AC** | Locked card numbers | Price is a sample constant (60 coins); the balance is the top bar's sample balance (120), so the two match. The wireframe shows 20 |
| **AD** | Phone Player opened on a locked episode (by URL) | Shows the locked card (toast on tap) instead of playing |
| **AE** | Web playback start | The player calls `<video>.play()` itself on web and catches a refusal (falls back to the Play button). expo-video's own `play()` leaves the promise unhandled (2.2 §6) |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **71 suites, 520 tests passed** (416 before; 104 new). Run 3 more times: all green each time (§6 for an intermittent warning that predates 3.1) |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors (after the dev server regenerated typed routes for `/player/[id]`) |
| `npx expo export -p web` | `dist/series/` and `dist/player/`: 16 sample pages each (+ `[id].html`), each holding only the "Loading series" shell and no `<video>`. No video files in `dist/` from the reference folder |

Browser checks (web, dev server on 8081 + local video server on 8090, built-in browser):

| Check | Result |
| --- | --- |
| 1440 px light / dark | Matches page 8: top bar with nothing selected, breadcrumb (`aria-current="page"` on the title), 340 px player, locked card, keys with 12 filled (`aria-current="true"`), 6 related posters. No horizontal scroll (1440 / 1440) |
| 375 px light / dark | Matches 3.1. New viewer (Monsoon Hearts): Play EP 1, 1–4 open, one chip `1–20`. Returning (The CEO's Secret Bride): Continue EP 12, 1–12 open. Trailer playing, muted, inside `aria-hidden`. No horizontal scroll (375 / 375) |
| Video | Plays from `http://localhost:8090/…mp4` (`readyState` 4, 13.5 s). Seek by clicking the bar → 6.78 s (50%). Speed 1.0× → 1.25× → 1.5× (`playbackRate` 1.5). Episodes alternate between the two clips |
| Full screen | The button calls `requestFullscreen()` on the `<video>` from a real click, but the built-in browser pane never grants full screen (the promise stays pending). **Needs a check in a normal Chrome window** |
| Locked key → toast | Desktop EP 14 and phone EP 13: "Subscription feature is coming soon" in the live region and the bubble; clears after 3 s. **Get coins & unlock** too |
| EP 12 → EP 13 (locked) | ↓ and **EP 13 ›** show the toast; URL stays `?ep=12` |
| End of episode | EP 11 ends → `?ep=12` loads and plays. EP 12 ends → stops, focus on "EP 13 is locked…" |
| Keyboard | On the body: → 3 s → 8 s; Space plays / pauses without scrolling; ↑ → `?ep=11`; ↓ → `?ep=12`. With the `31–60` chip focused: ↓ does nothing to the player. History length unchanged by episode changes |
| Refresh / Back | Refresh on `?ep=12` keeps EP 12. Breadcrumb Romance → `/genre/romance` (series video paused) → Back. Poster → `/series/monsoon-hearts` (new screen) → Back → same episode. Phone Continue → `/player/ceo-secret-bride?ep=12` playing with sound, cover paused → Back → cover resumes |
| `/series/nope` | "Series not found", **Go to Home** |
| 768 px | Player 202 px, 10 keys per row at 44 px, buttons on a second row in the player. The page still scrolls sideways by ~70 px because of the **shared top bar** (also on `/genre/romance`, so it predates 3.1; §10) |
| Tab order | As in §3 |
| Console | No errors after a fresh load (earlier entries were from the dev-server restart) |
| **Not checked** | iOS / Android devices and Expo Go / dev builds (expo-video native, the share sheet, safe areas); VoiceOver / TalkBack; Safari and Firefox; full screen in a real browser window; dragging the scrubber with a real mouse (clicks only); a static host serving `dist/` (only the files were checked); phones reaching the video server over the LAN |

**Tests cover:**
- **Lock rule:** new viewer, unlocked-through, both conditions, no free episodes, broken / missing `freeEpisodes`, progress for another series, released-only episodes, current episode clamped.
- **Ranges:** 45 / 60 / 80 / exactly 30 / 31 / 0, start and end, chip index incl. clamping.
- **Related:** genre → tags → rest, likes then A–Z inside each, limit, never itself, catalogue not reordered.
- **Labels / URL:** meta lines, `?ep=` parsing (incl. arrays, 0, past the end, decimals).
- **Video source:** env value, trailing slashes, blank / missing env fallback, cyclic mapping, stable, other file counts, encoding.
- **Query:** idle for unknown ids, key, error.
- **Player:** play / pause, autoplay + suspended, speed cycle and kept across episodes, time + scrubber + accessibility increment, full screen, CC / Auto, end → continue or stop, error + retry, missing source, minimal and background variants.
- **Keyboard:** key mapping per focus kind, modifiers; listener on body / outside / inside, prevent-default only when handled, disabled, unmount, no target on native.
- **Screens:** loading shell; not found; error + retry; phone names, chips (radiogroup), keys, headings; Play vs Continue; locked key toast; More / Less; Save (shared store) and Share; Back (history vs Home); poster; cover trailer vs static (Reduce Motion on / unknown, video error); desktop top bar with nothing current, breadcrumb links, Like / My List / Share, full synopsis, locked card + both buttons + card surface, now-playing key, keys → `?ep`, ‹ / › with locked toast, `?ep=` and locked `?ep=`, end of episode both ways, keyboard actions, CC / Auto toasts, 6 posters, coin controls unchanged, column maths at 768–1440.
- **Player route:** episode from `?ep=`, resume without it, locked episode, not found, Back by URL.
- **Shared:** toast timing, repeat, iOS announce, live region; saves store sync; top bar with nothing current; `/watch` redirect; For You Save now toggles the shared store.

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| `StyleSheet.absoluteFillObject` no longer exists in React Native 0.86 (typecheck) | Explicit `position: 'absolute'` + offsets |
| React Native's `Pressable` treats `aria-disabled` as disabled, so "coming soon" buttons would never show the toast on phones | Removed `aria-disabled` from them (decision AB) |
| The desktop control row wrapped the full-screen button onto its own line at 340 px | Tighter spacing; at 202 px the right-hand group wraps as one row |
| A test file briefly created under `src/app/` became a route and broke Metro | Moved to `src/features/player/watch-redirect.test.tsx` (route folders hold routes only) |
| The loading-shell test left the query resolving after the test (`act()` warning) | The test waits for the query to settle |
| The 2.5 test "is loading, then has the first 30" failed once in a full run (the fetch resolved before its first check) | That test now holds the first answer until it has checked "loading". Test-only change |
| `aria-checked` / `aria-expanded` / `aria-selected` aren't host props in RNTL 14 | Tests use `toBeChecked`, `toBeExpanded`, `toBeSelected` |
| `tsc` didn't know `/player/[id]` | Typed routes regenerate when the dev server starts (2.1 §6) |
| The dev server exits when `expo export` runs | Restarted for the browser check |
| Intermittent `act()` warnings from `VirtualizedList` (2.3 Search, 2.2 For You screen tests) and `SignInScreen` (1.3) | **Not fixed:** they also appear on the base commit without 3.1 (2 of 4 runs). Worth a separate look |

## 7. Deviations from the brief's rules (and why)

- **Branch base:** cut from `feat/genre-page`, not `main`, because 2.5 isn't merged and 3.1 builds on its breadcrumb and not-found state. Until 2.5 merges, compare against `feat/genre-page` (§9).
- **`language`** was already on `Series`; only `synopsis` and `freeEpisodes` were added (decision B).
- **Player URL** moved to `/player/[id]?ep=N` and `/watch/...` redirects (decision U, your choice). For You and Search now open `/player/...`.
- **For You's Save** now works (decision X, your choice); it was "coming soon" in 2.2 (2.2-F).
- **Shared changes:** `Series` type and sample data; `Breadcrumb` trail; `GridNotFound` / `AppTopNav` accept "no current item"; expo-video mock; one 2.5 test. Home, For You, Search and Genre tests are green.
- **Coming-soon controls** are not `aria-disabled` (decision AB).
- **Locked card balance** shows 120 (the top bar's sample balance), not the wireframe's 20 (decision AC).
- **Extra files:** `SeriesButton`, `StageBackButton`, `use-series-navigation`, `use-toast`, `player-controls`, the redirect test.
- **Default exports** in the three route files (Expo Router requires them).
- **`.claude/launch.json`** gained a `videos` entry for the local server (used by the in-app browser).
- **Native devices:** not run by Claude (web only). Not checked: VoiceOver / TalkBack, large text, the native share sheet, safe areas, Android `textureView`, Safari and Firefox.

## 8. Supabase steps (manual)

Nothing to run for this feature: the page runs over sample data and local videos. When the catalogue and paywall are built:

1. **Series columns:** `alter table series add column synopsis text not null default '', add column free_episodes int not null default 4 check (free_episodes >= 0);` Admin sets `free_episodes` per series.
2. **Episodes table:** `episodes (id uuid pk, series_id uuid references series on delete cascade, number int not null, title text, video_key text not null /* R2 object key */, duration_seconds int, thumbnail_url text, published_at timestamptz not null default now(), unique (series_id, number))`. Index `(series_id, number)`. "Released" = `published_at <= now()`.
3. **Unlocks table:** `episode_unlocks (user_id uuid references auth.users, series_id uuid, episode_number int, source text check (source in ('coins','vip','promo')), created_at timestamptz default now(), primary key (user_id, series_id, episode_number))`. RLS: users read their own rows; **inserts only from a server-side function** after a successful coin spend or VIP check (never from the client).
4. **Progress table (3.2):** `watch_progress (user_id, series_id, episode_number, position_seconds, updated_at, primary key (user_id, series_id))`, RLS own rows. Feeds Continue watching and "unlocked through" until real unlocks exist.
5. **My List table:** `saved_series (user_id, series_id, created_at, primary key (user_id, series_id))`, RLS own rows. Replaces the saves store. Likes table as in 2.2 §8.
6. **RPC:** `series_detail(series_id)` returning the `SeriesDetail` shape, with `is_locked` per episode computed in SQL as `number > free_episodes and not exists (unlock) and number > coalesce(progress, 0)` (VIP → nothing locked). Replace the body of `fetchSeriesDetail()`.
7. **Video URLs:** signed R2 URLs (or a Worker) built from `video_key`; replace `src/lib/video-source.ts` and `EXPO_PUBLIC_VIDEO_BASE_URL`.

Still open from 1.5: **run `supabase/migrations/20261021000000_profile_taste_preferences.sql`**.

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `feat/genre-page` at `c3846b9` (2.5, pushed, not merged). `origin/main` is at `cafaae3` (2.3, #6) |
| This branch | `feat/series-page`: one feature commit on top of 2.5, **pushed** to `origin/feat/series-page`. No files from the videos folder committed |
| Pull request (now) | Merge 2.5 first, or review 3.1 on its own: https://github.com/azonova-technologies/onstar-app/compare/feat/genre-page...feat/series-page |
| Pull request (after 2.5 is squash-merged) | https://github.com/azonova-technologies/onstar-app/compare/main...feat/series-page → **Create pull request**. Squash-merging 2.5 rewrites its commit, so first `git switch feat/series-page` → `git rebase --onto origin/main c3846b9` → `git push --force-with-lease` |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/series-page` |
| Still open | 2.5 PR: https://github.com/azonova-technologies/onstar-app/compare/main...feat/genre-page · 1.5 docs PR: https://github.com/azonova-technologies/onstar-app/compare/main...docs/taste-picker-report |

## 10. Follow-up tasks

1. **Merge order:** 2.5 PR → rebase 3.1 onto `main` → 3.1 PR (§9). Merge the 1.5 docs PR; run the 1.5 migration.
2. **Top bar at 768–870 px:** the shared `AppTopNav` is wider than the window (brand cut off, ~70 px sideways scroll) on every desktop page since For You joined it in 2.2. Shrink the search field or hide its placeholder below ~900 px.
3. **3.2 Player:** swipe, side actions, Up next, saving progress every 5 s, autoplay into the Unlock sheet, phone speed / CC / Auto. Build on `SeriesPlayer`.
4. **3.3 Episodes sheet**, and the Unlock sheet once payments are in scope.
5. **Catalogue API** (§8): `fetchSeriesDetail`, episodes, unlocks, My List; real posters and cover art; R2 video URLs.
6. **Device checks:** iOS / Android (expo-video, share sheet, safe areas, trailer performance with the 32 MB clip), VoiceOver / TalkBack, Safari / Firefox, full screen in a real browser, a phone reaching the video server over the LAN.
7. **Test noise:** the pre-existing intermittent `act()` warnings in Search / For You (`VirtualizedList`) and Sign in.
8. Still open from 2.5 / 2.3 / 2.2 / 2.1 / 1.5: see their reports.

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions |
| `npx serve "D:\Azonova\Resources\Reference videos" -l 8090 --cors` | **Local video server** for the episode clips (leave it running). In the desktop app's browser, the `videos` entry in `.claude/launch.json` starts the same thing |
| Copy `.env.example` → `.env.local` | Set `EXPO_PUBLIC_VIDEO_BASE_URL`. On the PC, `http://localhost:8090` (also the default). **Phones / emulators:** the PC's LAN IP, e.g. `http://192.168.1.20:8090` (find it with `ipconfig`); restart `npm start` after changing it |
| `npm start` / `npm run web` | Expo Go (scan QR) / web at `http://localhost:8081`; also regenerates route types |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach the screen:** any poster on Home, Genre, See all or Search; For You's **Episodes**; or open `/series/ceo-secret-bride` (returning viewer at EP 12) or `/series/monsoon-hearts` (new viewer).

**Check manually:**
- Phone width: tap **Continue EP 12**, go Back; tap a locked key; **More** / **Less**; the bookmark.
- Desktop: play, drag the bar, change speed, full screen; **EP 13 ›**; press ↑ / ↓ / ← / → / Space; let EP 12 finish.
- Open `/series/nope`; refresh on `?ep=11`; resize across 768 px; try dark mode.

---

## Summary

✅ **What was built**
- The Series page (3.1) in place of the placeholder: phone layout with a silent trailer cover, Play / Continue, Save, synopsis with More / Less, episode chips and keys, "You may also like".
- Desktop page 8: inline player (play / pause, scrubbing, time, speed, full screen, ‹ / ›, keyboard shortcuts), breadcrumb, Like · My List · Share, locked card, 10-column keys, "More like this".
- A tested lock rule (free episodes + viewer progress); locks, coins and VIP look like the wireframe and only show "Subscription feature is coming soon".
- A shared `SeriesPlayer` (expo-video) and a minimal phone Player at `/player/[id]?ep=N`; old `/watch` links redirect.
- A shared 3 s `ComingSoonToast`; Save now works and syncs with For You.
- Temporary video URLs in one file, read from `EXPO_PUBLIC_VIDEO_BASE_URL`, over the two 9:16 reference clips.
- 104 new tests (520 total); lint, typecheck and web export clean; browser-checked at 375 / 1440 px in light and dark.

⚠️ **Assumptions made**
- The grid shows released episodes only; ongoing series say "Ongoing".
- Related rails are topped up with the most-liked other series so they're never short.
- The desktop player opens paused; it autoplays the next open episode after one ends.
- The locked card shows the top bar's sample balance (120), not 20.
- "Coming soon" controls aren't marked disabled, so they can show the toast on phones.
- Full screen is only confirmed to be requested (the in-app browser doesn't grant it).

🔲 **Follow-up tasks**
- Merge 2.5, rebase and open the 3.1 PR; merge the 1.5 docs PR; run the 1.5 migration.
- Fix the shared top bar's overflow between 768 and ~870 px.
- 3.2 Player (progress saving, Up next, Unlock sheet), 3.3 Episodes sheet.
- Catalogue / episodes / unlocks / My List tables and R2 videos.
- Device checks (iOS / Android / Safari / Firefox, VoiceOver / TalkBack, real full screen, LAN video server).
