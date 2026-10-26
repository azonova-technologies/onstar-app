# Feature 2.2 — For You (swipe feed): Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-22
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/for-you` (from `main` at `db23478`, after `feat/home` was squash-merged as #4), committed locally, **not pushed** (§9)
**Status:** Built and verified on web (tests, lint, typecheck, static export, browser check at 375 px and 1440 px, light and dark). Feed data is **sample data** until a feed API exists (decision 2.1-A). Not run on iOS / Android devices (§7).

Decision letters in this report restart at **A for 2.2**. Decisions from the 2.1 report are written "2.1-E", "2.1-J" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **2.2 For You** (page 2) | Dark full-screen vertical video, autoplay; "For You" title at the top; right rail: heart + `[N]`, **Save**, **Episodes**, **Share**; bottom-left `[Series title]`, `EP 1 · Romance · 60 episodes`, two-line hook, white **Watch full series**; thin progress bar; bottom tabs with For You selected. Notes: "Swipe up → next series. Tap → pause. Double-tap → like." · "Each card plays EP 1; 'Watch full series' opens the Player." · "Preload the next 2 videos so swipes start instantly." |
| Wireframe **1.5** (page 1) | Taste picks "drive Home rails and For You" → the feed is ordered by saved genres and languages |
| Wireframes **3.2 Player, 3.3 Episodes sheet** (page 3) | Where Watch full series and Episodes lead later; "Saves progress every 5 s" belongs to the Player |
| Desktop Series / Player (page 8) | Dark 9:16 video panel, controls, previous / next buttons, keyboard hint line (Space · ←/→ · ↑/↓) → the desktop layout and shortcuts |
| Admin (page 9) | Episodes upload to the video host and are transcoded → each episode has an HLS URL and a thumbnail |
| Desktop top bar (page 6) | Home · Browse · My List · Rewards — no For You (decision K) |
| `docs/feature-2.1-home-report.md`, `docs/feature-1.5-taste-picker-report.md` | Conventions reused: data behind one fetch function + TanStack, mock data in one file, drawn icons, "coming soon" buttons, `useLayoutMetrics()` hydration rule, 44 px targets, hover / press opacity, test patterns (`gcTime: Infinity`, flush the 0 ms timer) |
| `D:\Azonova\Resources\Reference videos` | Two Mixkit clips used (§4 B). The two `watermarked_preview` files were **not** used (paid-stock previews) and the 33 MB 60 fps Pexels clip was left out (too heavy) |
| Plan decisions A–N | Approved in chat; A and C changed by you (see §4) |

## 2. What was built

### Behaviour

| Action | Result |
| --- | --- |
| Open the For You tab (phone) | Full-height feed, one series per screen; the visible card's EP 1 plays **with sound**, looping |
| Swipe up / down | Next / previous series; snaps to one card; the old video pauses; the new one starts from 0 |
| Single tap on the video | Pause / resume, after a 250 ms wait so a double tap can't also pause. Paused shows a large play icon; resuming flashes it. Screen readers hear "Paused" / "Playing" |
| Double tap on the video | Like (never unlikes); heart burst animation unless reduced motion |
| Heart button | Like ↔ unlike; red when liked; count = everyone's likes + yours, shown as 128K / 1.3M |
| **Save** | Visual only, "Save, coming soon" (decision F) |
| **Episodes** | Series page `/series/[id]` (decision G) |
| **Share** | iOS / Android: the system share sheet with an app link. Web: the browser share sheet; if there isn't one, the link is copied ("Link copied"); if the browser blocks copying, an older copy method is tried; if that also fails, "Couldn't share this series." |
| **Watch full series** | Placeholder Player `/watch/[seriesId]?episode=1` (decision H) |
| Play / Pause and Mute buttons (top right) | Always present on the active card (WCAG 2.2.2) |
| Browser blocks autoplay with sound | The card plays muted instead and shows **Tap to unmute** (decision C) |
| Leave the tab / app in background / browser tab hidden | Video pauses. On return it resumes, unless you had paused it yourself |
| End of an EP 1 | Loops (decision D) |
| Near the end of the loaded cards | Next page loads when 3 or fewer cards are left (pages of 5) |
| Next page fails | A page at the end: "Couldn't load more series." + **Try again** (cards already loaded stay) |
| End of the feed | "You're all caught up" + **Start over** (back to card 1) + **Back to Home** |
| First load fails / empty / loading | "Couldn't load For You" (`role="alert"`) + **Try again**; "Nothing to watch yet. Check back soon."; spinner named "Loading For You" |
| Desktop (≥ 768 px) | Centred 9:16 player, action rail beside it, ▲ / ▼ buttons, keyboard hint; mouse wheel / trackpad moves one card per gesture |
| Keyboard (web, all widths) | ↓ / ↑ next / previous · Space play / pause · M mute · L like (toggle). Ignored while focus is on a button, link or field, or with Ctrl / Alt / ⌘ |

### Feed and personalisation

| Situation | Feed order |
| --- | --- |
| Picked Family + Thriller | Family and Thriller series first (taking turns, in `GENRES` order), then everything else, also taking turns by genre |
| Saved Tamil | Only Tamil series. If no series matched, every language would show (same fallback as Home, 2.1-E) |
| Guest who skipped, no picks, no session, or the read failed | Every series, genres taking turns |
| Session being restored, or picks loading | Loading spinner (the feed waits so the first card is already in the right order) |

Today the saved picks can't be read: the 1.5 migration hasn't been run (§8). Every viewer currently gets the unfiltered order. That fallback was checked in tests.

### Data plumbing

- **One entry point:** `fetchForYouFeed({ cursor, preferences })` in `src/features/for-you/for-you-feed.ts` returns a typed `ForYouPage` (`items`, `nextCursor`). Today it orders and pages the sample data; later its body becomes the API call.
- **Query:** `useForYouFeed()` uses TanStack `useInfiniteQuery`. The key is `['for-you-feed', { genres, languages }]`, so invalidating `['for-you-feed']` still hits it.
- **Types extended, not duplicated:**
  - `Series` gained `likeCount`. It already had `hook`.
  - `FeedEpisode = Episode & { source: { hlsUrl, mp4Url }, posterUrl, durationSeconds }`.
- **Pure, tested functions:**
  - `orderForYouFeed`, `interleaveByGenre`, `pageOf` — feed order and pages.
  - `pickPlayableSource` — HLS natively → HLS through hls.js → MP4.
  - `formatCount`, `forYouMeta`, `forYouCardLabel` — counts and labels.
  - `feed-navigation.ts`: active index, preload window, load-more rule, autoplay rule, wheel step, keyboard mapping.
- **Likes:** `useSeriesLike(series)` over a Zustand store saved to AsyncStorage (`onstar.likedSeries`). Only that hook reads the store, so a Supabase likes table can replace it.
- **Mock data:** `src/data/mock-for-you.ts` reuses the 16 Home series and gives each an EP 1. No component imports it.
  - 10 series use the two bundled Mixkit clips: vertical 101627 and landscape 101411, cropped to fill.
  - 3 series use Mux's public HLS test stream, with the vertical clip as MP4 fallback.

### Playback and preloading

- **iOS / Android:** `FeedVideo.tsx` uses `expo-video` (`useVideoPlayer` + `VideoView`, `contentFit="cover"`, no native controls, `surfaceType="textureView"` on Android). HLS plays natively.
- **Web:** `FeedVideo.web.tsx` uses a plain `<video>` element:
  - HLS plays natively where the browser can (Safari; this Chromium build also reported it could).
  - Otherwise it goes through **hls.js**, loaded only when needed (a separate ~0.5 MB chunk in the export).
  - Otherwise it plays the MP4.
  - `expo-video`'s own web player wasn't used: it calls `play()` without catching a blocked autoplay (an unhandled promise, with no event to react to), and it owns `src`, so hls.js can't attach.
- **Preload window:** players exist only for the previous card, the active card and the next two. Every other card shows its poster (a dark tile until thumbnails exist). Leaving the window releases the player; on web the `<video>` source is detached.
- **Only the active card plays.** Becoming active seeks to 0. The progress bar shows the active video's position (display only, decision I).
- **Same props on both platforms:** `source`, `isActive`, `shouldPlay`, `muted`, plus events for first frame, progress, autoplay blocked and error. A video that can't play shows "This video can't play here." with the title and buttons still usable.

### File map

| File | Purpose |
| --- | --- |
| `src/app/(tabs)/for-you.tsx` | Route (was the placeholder) |
| `src/app/watch/[seriesId].tsx` | **New** placeholder Player route (3.2) |
| `src/app/(tabs)/_layout.tsx` | Adds `screenLayout` → `InactiveTabGuard` (§6) |
| `src/features/for-you/ForYouScreen.tsx` (+ test) | Puts the screen together: states, active card, play intent, mute, likes, share, navigation, keyboard, status bar |
| `src/features/for-you/ForYouFeedList.tsx` | Phone: snapping vertical list |
| `src/features/for-you/ForYouDesktopStage.tsx` | ≥ 768 px: centred player, rail, ▲ / ▼, hint, wheel paging |
| `src/features/for-you/ForYouCard.tsx` | One card: video / poster, tap surface, scrims, controls, overlay, rail, progress |
| `src/features/for-you/FeedVideo.tsx` (+ test), `FeedVideo.web.tsx` | Player: expo-video on phones; `<video>` + hls.js on web |
| `src/features/for-you/ActionRail.tsx`, `CardOverlay.tsx`, `FeedProgressBar.tsx`, `FeedEndCard.tsx`, `StageButton.tsx`, `Scrim.tsx` | Card pieces. `StageButton` = light-on-dark button for the stage. `Scrim` = gradient |
| `src/features/for-you/for-you-feed.ts` (+ test) | Fetch, ordering, pages, labels, counts, source choice |
| `src/features/for-you/feed-navigation.ts` (+ test) | Pure rules: index, preload window, load more, autoplay, wheel, keys |
| `src/features/for-you/use-for-you-feed.ts` (+ test) | The infinite query |
| `src/features/for-you/use-series-likes.ts` (+ test) | Likes store + hook |
| `src/features/for-you/use-tap-gesture.ts` (+ test) | Single vs double tap |
| `src/features/for-you/use-screen-visible.ts` (+ test) | Tab focus + app / browser-tab visibility |
| `src/features/for-you/use-feed-keyboard.ts` (+ test), `use-wheel-paging.ts` (+ test) | Web shortcuts; one card per wheel gesture |
| `src/features/for-you/share-series.ts` (+ test) | Share sheet / Web Share / copy link |
| `src/components/InactiveTabGuard.tsx` (+ test) | **Shared:** makes hidden tab screens `inert` on web (§6) |
| `src/components/icons/HeartIcon.tsx`, `ShareIcon.tsx`, `ListIcon.tsx`, `ChevronIcon.tsx`, `PlayPauseGlyph.tsx`, `SpeakerIcon.tsx` | Icons drawn with Views (2.1-C) |
| `src/lib/resolve-asset-uri.web.ts`, `src/types/assets-registry.d.ts` | Web: bundled MP4 → URL (same rule expo-video uses) |
| `src/data/mock-for-you.ts`, `assets/videos/*.mp4` (8.8 MB) | Sample feed and the two clips |
| `src/types/for-you.ts`, `src/constants/for-you.ts` | Types; copy, timings, fixed dark colours, sizes |
| `src/types/home.ts`, `src/data/mock-home.ts` | `Series.likeCount` added (Home ignores it) |
| `src/constants/routes.ts` | `playerHref(seriesId, episode)` |
| `src/constants/app-nav.ts` (+ `AppTopNav.test.tsx`) | **For You** added to the desktop top bar (decision K) |
| `src/constants/pending-features.ts`, `storage-keys.ts` | Player placeholder copy; likes storage key |
| `src/test-support/expo-video-mock.tsx`, `package.json` (`moduleNameMapper`) | Jest stand-in for expo-video |
| `package.json`, `app.json` | `expo-video ~57.0.5` (+ its config plugin), `hls.js ^1.7.3` |

## 3. Layout and accessibility

- **Phones (< 768 px):**
  - The feed fills the space above the tab bar.
  - "For You" (level-1 heading) sits at the top centre; Play / Pause and Mute are at the top right.
  - Title block bottom-left, rail bottom-right, progress bar at the bottom.
  - The hook is clamped to 2 lines. Checked at 375 px: no horizontal scroll.
- **Desktop (≥ 768 px):**
  - Top bar with **For You** selected.
  - The player is sized to the window height (36–82% of 1440×900 → 416×739 px, ratio 0.563), with the rail and ▲ / ▼ beside it and the keyboard hint under it.
  - The level-1 heading is screen-reader-only (the top bar is shared, as on Home).
- **First frame:** the list and stage start from a size estimated from the window (minus tab bar or top bar), then use the measured size. Without this the feed drew nothing until measured (found in the browser, §6).
- **Static web render:** as on Home, `useLayoutMetrics()` reports "no width" until hydration. `dist/for-you.html` contains only the "Loading For You" spinner and no `<video>`.
- **Themes:** the video stage is the same dark colour (#0B0B0C) in both themes, and text on it is white with a gradient scrim. Things outside the stage follow the theme: the page, the desktop rail and the ▲ / ▼ buttons. The status bar is set to light while the tab is focused and back to auto on blur.
- **Screen readers (iOS / Android):** the card is one element named "Title, EP 1, Romance · 60 episodes". Its actions:
  - activate = play / pause
  - "Next series", "Previous series", "Like"
  - magic tap = play / pause
- **Web:** the card is a named `group`. The tap surface is mouse / touch only (`aria-hidden`, `tabindex="-1"`). Keyboard and screen-reader users have visible buttons: Play / Pause, Mute, the rail, Watch full series, and ▲ / ▼ on desktop.
- **Names and states:**
  - Heart: a button with `aria-pressed` and "Like, 128K likes".
  - Progress: `role="progressbar"`, "Playback position", 0–100.
  - Play state: an always-mounted polite live region ("Playing" / "Paused" / "Link copied"), plus `announceForAccessibility` on iOS.
  - Save is "Save, coming soon" (`aria-disabled`).
- **Targets and states:** every control is at least 44 × 44 px. Hover 0.85 / press 0.7 opacity through `pressableOpacity`.
- **Motion:** when reduced motion is on or unknown, there is no autoplay (a Play icon and button show instead), no heart burst, and moves made with keys or buttons don't animate. Longer jumps (Start over) are always instant.

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| A | Video library and HLS on web | **`expo-video`** for iOS / Android. **You chose the alternative for web:** `hls.js` for Chrome / Firefox. The MP4 fallback stays in the data shape so Cloudflare Stream's MP4 downloads can be turned on later. On web a plain `<video>` is used instead of expo-video's web player (§2, Playback) |
| B | Mock video sources | Two **Mixkit** clips bundled in `assets/videos/` (licence confirmed by you) + **Mux public HLS test stream** `test-streams.mux.dev/x36xhzz/x36xhzz.m3u8` on 3 cards (approved) |
| C | Sound and autoplay | **You chose: sound on everywhere**; M toggles mute. Browsers that refuse to autoplay with sound get muted playback + "Tap to unmute" rather than a frozen card |
| D | End of an EP 1 | Loop (approved) |
| E | Likes | Local, persisted with AsyncStorage behind `useSeriesLike()` (approved) |
| F | Save | Visual only, "coming soon" (approved) |
| G | Episodes | Series page (approved) |
| H | Watch full series | Placeholder Player route `/watch/[seriesId]?episode=1` via `playerHref()` (approved) |
| I | Progress bar | Display only (approved) |
| J | Continue-watching progress | Not saved from For You; belongs to the Player (approved) |
| K | Desktop top bar | **For You added** after Home (approved; deviation from the wireframe) |
| L | Desktop layout | Centred 9:16 player, rail beside it, ▲ / ▼, keyboard hint; one card per wheel gesture (approved) |
| M | Reduced motion | No autoplay, no heart burst, no animated moves (approved) |
| N | Single vs double tap | Own `useTapGesture` hook (250 ms window) on a `Pressable` (approved) |
| O | Keyboard **L** | Toggles the like, like the heart button. A double tap only ever likes |
| P | Preferences while the feed waits | The feed waits for the session and saved picks (like Home's genre rails), so the first card is already in personal order |
| Q | Share link on iOS / Android | `Linking.createURL('/series/[id]')` → `onstar://series/…` (`exp://…` in Expo Go) until the app has a public web domain |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **48 suites, 282 tests passed** (171 before; 111 new). Jest exits on its own. One run showed a single `act()` warning in `SignInScreen` (1.3, untouched); it did not come back in 3 runs of that suite alone or 2 more full runs (§6) |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors (after `npm start` regenerated route types for `/watch/[seriesId]`) |
| `npx expo export -p web` | 28 static routes incl. `/for-you` and `/watch/[seriesId]`; both clips copied to `dist/assets`; hls.js in its own chunk; `for-you.html` holds only the loading state |

Browser checks (web, dev server, built-in browser):

| Check | Result |
| --- | --- |
| 375 px light | Matches the wireframe. First card autoplays with sound (this browser allowed it); 4 players at most (previous, active, next 2) |
| 375 px dark | Stage stays dark, tab bar themed, text readable over a bright frame (gradient scrim), landscape clip fills the card |
| Tap / double tap | Single tap pauses (indicator, "Play" button, "Paused" announced); double tap likes without pausing; like saved to storage |
| Keyboard | Space resumes, M mutes / unmutes, L toggles like, ↓ / ↑ move one card; with focus on a button, ↓ and M do nothing |
| Share | No Web Share and clipboard blocked in this browser → the fallback copied `http://localhost:8081/series/ceo-secret-bride` and showed "Link copied" |
| Navigation | Watch full series → `/watch/ceo-secret-bride?episode=1`; Back → video resumes; nothing plays behind the Player |
| Pause on leave | Home tab → paused; simulated hidden browser tab → paused, resumes when shown |
| Autoplay blocked | Simulated (`play()` rejected with `NotAllowedError` when unmuted) → card plays muted, "Tap to unmute" shown, button reads "Unmute" |
| End of feed | All 16 series over 4 pages → "You're all caught up"; Start over → card 1, then ↓ → card 2 plays |
| Memory | 22 moves through the feed: never more than 4 `<video>` elements or 1 playing; JS heap moved between 25 and 40 MB with no upward trend |
| 1440 px light / dark | Top bar with For You selected; 416×739 player, one rail beside it, ▲ / ▼, hint; hidden preloaded cards are `aria-hidden`; no horizontal scroll |
| Wheel (desktop) | One gesture of 9 wheel events → exactly one card; wheel up → back; page doesn't scroll |
| Console | No app errors |
| **Not checked in the browser** | A real mouse-wheel / trackpad scroll at phone width (the hidden browser pane delivered no wheel or scroll events; programmatic scrolls showed the active card following the snap). The **Tab order after the `InactiveTabGuard` fix**: the dev server was stopped before the re-check, so it is covered by unit tests only |

**Tests cover:**
- **Feed order:** picks first, catalogue genre order, languages, language fallback, no picks / guest, every series once.
- **Pages and query:** pagination and cursors (incl. bad ones), the whole sample feed has an EP 1 each, query key.
- **Labels and sources:** meta line, card name, counts, source choice (native HLS / hls.js / MP4 / none).
- **Navigation rules:** active-index rules, preload window, load-more rule, autoplay rule (reduced motion on / unknown / off), wheel step, key mapping incl. modifiers and focused buttons / fields.
- **Gestures and likes:** tap vs double tap (incl. slow taps, unmount); likes (toggle, double tap never unlikes, per series).
- **Keyboard, wheel, visibility:** keyboard hook (actions, prevent scroll, disabled, unmount); wheel hook (cooldown, tiny moves, disabled); screen visibility (tab focus, background, inactive).
- **Share:** Web Share, cancel, copy, blocked clipboard, failure, native share sheet.
- **Infinite query:** waits while restoring, guest, picks, languages, read failure.
- **FeedVideo (native):** source, loop, mute, restart, play / pause, events, nothing to play.
- **ForYouScreen:**
  - States: loading → first card playing; error + retry; empty; no width yet.
  - Playback: preload, swipe, progress bar, pause on blur / background, stays paused if paused, reduced motion on / unknown, no burst with reduced motion, mute.
  - Interaction: screen-reader name and actions, tap / double tap, heart.
  - Navigation and feed end: Watch / Episodes / Share / Save targets, copied link announced, next page, load-more failure + retry, end page + Start over + Back to Home.
  - Desktop: layout, buttons, hidden cards.
- **Shared code:** `InactiveTabGuard`; top bar now has 5 links.

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| A failed **later** page replaced the whole feed with the full-screen error (TanStack's `isError` is true for next-page errors too) | Full-screen error only when nothing is loaded; otherwise a retry page at the end |
| The feed drew nothing until React Native Web measured the list (`onLayout`), so a late measurement meant a blank screen | List and stage start from a window-based size estimate, then use the measured size |
| **Start over** animated a 16-card scroll, and each card it passed counted as a swipe; a key press mid-scroll left you on card 10 | While the list scrolls itself, scroll positions are ignored until it lands (1 s safety timeout); only one-card moves animate |
| Tap surface was `aria-hidden` but still focusable (`tabindex="0"`) on web | `tabIndex={-1}` set directly (RNW didn't map `focusable={false}`) |
| On web, hidden **tab screens** (e.g. Home behind For You) were still in the Tab order: Tab went from the top bar into Home's hero and pills | `InactiveTabGuard` via the navigator's `screenLayout` sets `inert` on hidden tab screens (web only). This is the 2.1 "desktop Tab-order" follow-up; unit-tested, **browser re-check still open** (§5) |
| Share failed in browsers that block the Clipboard API | Added the hidden-textarea copy as a last fallback |
| Scrim drawn as 6 flat bands showed visible steps on bright video | Real linear gradient (`experimental_backgroundImage` on native, CSS `background-image` on web) |
| Light-theme buttons were black on the black stage | `StageButton`: fixed light-on-dark colours |
| expo-video's web player hides a blocked autoplay and owns `src` | Own `FeedVideo.web.tsx` with `<video>` + hls.js |
| React Compiler lint rejected writing `player.muted` / `currentTime` in effects | Small setter helpers outside the component |
| `tsc` didn't know `/watch/[seriesId]` | Typed routes regenerate when the dev server starts (2.1 §6) — started once |
| Browser pane quirks (not app bugs) | Loaded while hidden → width 0 until a resize event; no `scroll` / `ResizeObserver` / wheel events while the pane wasn't drawing. Real browsers aren't affected (Home showed the same) |
| `SignInScreen` `act()` warning (1.3) once in a full run | Not reproduced in 5 more runs; same kind of timing flake 2.1 noted for the taste picker. Code untouched. Worth watching |

## 7. Deviations from the brief's rules (and why)

- **Two new packages:** `expo-video` (approved) and `hls.js` (you chose it under decision A).
- **Web doesn't use expo-video's player** (§2): it can't report a blocked autoplay or host hls.js.
- **For You in the desktop top bar** (decision K): not in the wireframe.
- **Shared navigator change:** `screenLayout` in `(tabs)/_layout.tsx` wraps every tab in `InactiveTabGuard`. It touches every tab on web (focus only); Home's tests are unchanged and green.
- **8.8 MB of video in the repo** (decision B). Replace with hosted test streams when the video host is live.
- **Default export** in `src/app/watch/[seriesId].tsx` (Expo Router requires it).
- **Extra files:** `StageButton`, `Scrim`, `feed-navigation.ts`, `use-screen-visible.ts`, `use-wheel-paging.ts`, `resolve-asset-uri.web.ts`, the expo-video Jest mock, `InactiveTabGuard`.
- **Native devices:** not run by Claude (web only). Not checked:
  - Real HLS on iOS / Android.
  - expo-video in Expo Go.
  - VoiceOver / TalkBack actions on the card.
  - Swipe feel and memory on a phone.
  - iOS silent switch and audio-session behaviour.
  - Safari and Firefox (only Chromium was used).
- **Not pushed / no PR:** waiting for your go-ahead (§9).

## 8. Supabase steps (manual)

Nothing new for For You (likes are local, decision E). Still open from 1.5: **run `supabase/migrations/20261021000000_profile_taste_preferences.sql`**. Until then, saved picks can't be read and For You uses the unfiltered order for everyone (tested).

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `feat/home` is merged into `main` (#4, `db23478`); local `main` matched `origin/main` |
| This branch | `feat/for-you` from `main`, **one local commit**, not pushed |
| Docs PR from 1.5 | `docs/taste-picker-report` is pushed but **still not merged**: https://github.com/azonova-technologies/onstar-app/compare/main...docs/taste-picker-report |
| Push this feature (when you say so) | `git push -u origin feat/for-you` → open a PR → read **Files changed** → **Squash and merge** |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/for-you` |
| Merge order | Independent of the docs branch |

## 10. Follow-up tasks

1. **Push `feat/for-you` and open its PR**; merge the 1.5 docs PR.
2. **Run the 1.5 migration** so saved genres / languages order For You and Home.
3. **Feed API:** replace the body of `fetchForYouFeed()`; real HLS URLs and thumbnails from the video host (Admin, page 9); **turn on Cloudflare Stream MP4 downloads** so `mp4Url` is filled (decision A).
4. **Likes table** in Supabase behind `useSeriesLike()`; real like counts from the API.
5. **3.2 Player** replaces `/watch/[seriesId]` (and saves Continue-watching progress every 5 s); **3.3 Episodes sheet** replaces the Series-page link; **My List** wires up Save.
6. **Public web domain** for share links from the apps (decision Q).
7. **Device checks (Expo Go / dev build):** HLS on iOS / Android, swipe feel, memory over 20+ cards, VoiceOver / TalkBack actions, silent switch, large text. Also Safari and Firefox on web.
8. **Browser re-check of the Tab order** with `InactiveTabGuard` on desktop, the footer once more (carried from 2.1), and a real wheel / trackpad at phone width.
9. Optional: CI step that runs `expo start` (or `expo customize tsconfig`) so typed routes exist before `tsc` (carried from 2.1).
10. Swap the bundled clips for hosted streams to drop ~9 MB from the repo.

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions (now incl. `expo-video`, `hls.js`) |
| `npm start` / `npm run web` | Expo Go (scan QR) / web at `http://localhost:8081` — also regenerates route types |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach the screen:** the **For You** tab (phones) or top-bar link (desktop), or open `/for-you`.
**Check manually:**
- Swipe or press ↓ / ↑.
- Tap to pause, double tap to like, then Space / M / L.
- Turn on "reduce motion" (no autoplay).
- Switch tabs or hide the browser tab (the video pauses).
- Resize across 768 px; try dark mode.

---

## Summary

✅ **What was built**
- For You tab replacing the placeholder: a full-screen swipe feed where each card plays the series' EP 1. Phones get the wireframe layout; desktop gets a centred 9:16 player with the rail, ▲ / ▼ and keyboard hints.
- Playback with `expo-video` on iOS / Android and `<video>` + hls.js on web. Only the active card plays; the next two are preloaded and the previous one kept warm; players further away are released.
- Interaction: tap to pause, double tap to like, heart toggle, Share, Episodes → Series page, Watch full series → Player placeholder. The video pauses when you leave and resumes when you return. Keyboard shortcuts and wheel paging on web; reduced-motion and screen-reader paths.
- Data: typed infinite feed behind `fetchForYouFeed()` + `useInfiniteQuery`, ordered by taste picks with Home's language fallback. Local likes behind one hook.
- 111 new tests (282 total); lint, typecheck and web export clean. Also fixed hidden tabs being reachable with Tab on web.

⚠️ **Assumptions made**
- Sound on by default; browsers that block it get muted playback + "Tap to unmute".
- EP 1 loops; the feed waits for saved picks before showing the first card.
- L toggles the like; double tap only likes.
- Save is "coming soon"; Episodes opens the Series page; Watch full series opens a placeholder Player route.
- For You added to the desktop top bar.
- Share links from the apps use the app scheme until there's a public domain.

🔲 **Follow-up tasks**
- Push `feat/for-you` and open its PR; merge the 1.5 docs PR; run the 1.5 migration.
- Feed API with real HLS + thumbnails; Cloudflare MP4 downloads; likes table.
- Player (3.2), Episodes sheet (3.3), My List.
- Device checks (iOS / Android / Safari / Firefox); browser re-check of desktop Tab order and footer; real wheel at phone width; CI typed-routes step.
