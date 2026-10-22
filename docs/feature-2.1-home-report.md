# Feature 2.1 — Home: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-22
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/home` (from `main` at `ff0dbfe`), committed locally, **not pushed yet** (§9)
**Status:** Built and verified on web (tests, lint, typecheck, static export, browser check at 375 px and 1440 px, light and dark). Series data is **sample data** until a series API exists (§4 decision A).

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **2.1 Home** (page 2) | Header: "OnStar", coin pill (120), search icon. Hero "auto-rotates · tap to play" with 4 dots. Pills All · Romance · Revenge · Family · Th… Continue watching (progress bar under the poster, "EP 12 / 60"), Trending now (big 1, 2, 3 on the poster), "See all" links. Bottom tabs Home · For You · My List · Rewards · Profile. Notes: "Rails below the fold: New releases, one rail per picked genre" · "Coin pill → Store. Any poster → Series page." |
| Desktop Home (pages 6–7) | Top bar: OnStar, Home / Browse / My List / Rewards, search field, coin pill (320), **Get coins**, avatar. Hero card: Featured badge, title, "60 episodes · Romance · Hindi · Completed", two-line synopsis, **Play EP 1 free** + **My List**, dots, 9:16 muted-trailer tile on the right. Rails of 7 cards; Trending meta "Romance · 60 eps"; New releases meta "New · 20 of 60 eps". "Browse by genre" pills, then the footer (OnStar, © year, About / Help / Terms / Privacy / Refund policy / Contact, Get the iOS / Android app). |
| Wireframes **2.5 Genre page, 3.1 Series** (pages 2–3) | "Same layout for 'See all' on any Home rail" → See all goes to a list page; Series page is where posters lead. |
| `docs/feature-1.5-taste-picker-report.md` | File layout, named exports, test patterns, `useProfilePreferences()`, 480 px column pattern, hover/press opacity, web Space-key fix, Git workflow. |
| Brief | Behaviour above, mock data shape, no new packages, accessibility and theming rules, deliverables list. |
| Plan decisions A–H (approved in chat) | See §4. |

## 2. What was built

### Behaviour

| Action | Result |
| --- | --- |
| Open Home on a phone | Header (OnStar · 120 coins · search), hero, genre pills, Continue watching, Trending now, New releases, genre rails, Browse by genre, bottom tabs |
| Open Home at ≥ 768 px | Top bar replaces header and tabs; desktop hero card; 7 cards per rail; footer |
| Hero | Moves to the next series every 5 s and wraps. Pauses while a slide is hovered, focused or touched. Stops for good after a swipe or a dot tap. Never moves when "reduce motion" is on (or not yet known) |
| Tap a hero slide (phone) / **Play EP 1 free** (desktop) | `/series/[id]` |
| Tap a genre pill | Only that genre's rail shows below New releases (even a genre the user didn't pick). **All** shows the default rails again. The top three rails stay |
| Tap any poster | `/series/[id]` |
| **See all** | Continue watching / Trending / New releases → `/collection/[id]`; genre rail → `/genre/[id]` |
| **Browse by genre** pill | `/genre/[id]` |
| Search icon (phone) / search field (desktop) / **Browse** | `/search` |
| Bottom tab or top-bar link | Switches tab: `/home`, `/for-you`, `/my-list`, `/rewards`, `/profile` (avatar → Profile) |
| Coin pill, **Get coins**, **My List** (hero), app-store buttons | Visual only. The coin pill reads "120 coins"; the buttons read "…, coming soon" |
| Footer links | `/about`, `/help`, `/terms`, `/privacy`, `/refund-policy`, `/contact` |
| Feed fails to load | "Couldn't load Home" + **Try again** (refetches) |
| Feed is empty | "Nothing to watch yet. Check back soon." |

### Genre rails

| Situation | Rails shown |
| --- | --- |
| Picked Romance, Revenge, Family | Romance, Revenge, Family — always in `GENRES` order, whatever order they were saved in |
| Guest who skipped, nothing saved, no session, or the read failed | All 8 genres |
| Session still being restored, or picks still loading | A small loading indicator in place of the genre rails (only when the filter is **All**) |
| Saved languages (e.g. Tamil) | Each genre rail shows only Tamil series. **If that leaves a rail empty, the whole genre shows instead** (decision E) |
| A genre with no series at all | Rail title + "No Comedy series yet." (no See all) |

### Data plumbing

- **One entry point:** `fetchHomeFeed()` in `src/features/home/home-feed.ts` returns a typed `HomeFeed`. Today it returns `MOCK_HOME_FEED`; later its body becomes the API call and nothing else changes. No component imports the mock file.
- **Query:** `useHomeFeed()` (TanStack `useQuery`, key `['home-feed']`) gives loading / error / retry for free.
- **Rails:** `buildFixedRails(feed)` and `selectGenreRails(...)` are pure functions that turn the feed into `HomeRail[]` (title, See-all link, card models). The screen only renders them.
- **Preferences:** `useGenreRails()` reads `useProfilePreferences()` (from 1.5) plus the auth status.
- **Mock data:** 16 series, 2 per genre, Indian drama titles in 7 languages; 4 banners, 5 continue-watching items, 7 trending, 7 new releases.

### File map

| File | Purpose |
| --- | --- |
| `src/app/(tabs)/_layout.tsx` | Tab navigator (`expo-router/js-tabs`); draws `AppTabBar` on phones, `AppTopNav` at ≥ 768 px |
| `src/app/(tabs)/home.tsx` | Home route (moved from `src/app/home.tsx`; URL is still `/home`) |
| `src/app/(tabs)/for-you.tsx`, `my-list.tsx`, `rewards.tsx`, `profile.tsx` | Placeholder tabs |
| `src/app/search.tsx`, `series/[id].tsx`, `genre/[id].tsx`, `collection/[id].tsx`, `about.tsx`, `help.tsx`, `refund-policy.tsx`, `contact.tsx` | Placeholder pages with a Back button |
| `src/features/home/HomeScreen.tsx` (+ test) | Puts the screen together; loading, error, empty states; phone vs desktop |
| `src/features/home/HomeHeader.tsx` (+ test) | Phone header |
| `src/features/home/HeroCarousel.tsx` (+ test), `HeroSlide.tsx` | Carousel and one slide (phone tile / desktop card) |
| `src/features/home/GenreFilterPills.tsx` (+ test) | "All" + 8 genres, single choice |
| `src/features/home/SeriesRail.tsx` (+ test) | Rail title, See all, horizontal cards |
| `src/features/home/BrowseByGenre.tsx` (+ test), `HomeFooter.tsx` (+ test) | Bottom sections |
| `src/features/home/home-feed.ts` (+ test) | `fetchHomeFeed`, rail builders, meta-line helpers |
| `src/features/home/use-home-feed.ts` (+ test), `use-genre-rails.ts` (+ test) | Hooks |
| `src/components/SeriesCard.tsx` (+ test), `SeriesPoster.tsx` | **Shared** 9:16 card (rank, progress) and poster (themed tile, or `expo-image` when a URL exists) |
| `src/components/AppTabBar.tsx` (+ test), `AppTopNav.tsx` (+ test) | **Shared** navigation bars |
| `src/components/PillButton.tsx` (+ test), `CoinPill.tsx`, `ComingSoonButton.tsx` | **Shared** controls |
| `src/components/icons/*.tsx` | 7 icons drawn with Views (home, play, bookmark, gift, person, search, coin) + `TabIcon` |
| `src/components/PendingFeatureScreen.tsx` (+ test) | Now takes `showBack` (Back, or Home when opened by URL) |
| `src/hooks/use-layout-metrics.ts` (+ test) | Phone vs wide, column width; waits for hydration on web |
| `src/lib/pressable-opacity.ts` (+ test) | Shared hover / press / disabled opacity |
| `src/data/mock-home.ts` | Sample feed (only read by `fetchHomeFeed`) |
| `src/types/home.ts`, `src/types/app-nav.ts` | `Series`, `Episode`, `ContinueWatchingItem`, `HomeBanner`, `HomeFeed`, `HomeRail`, `SeriesCardModel`, `GenreFilter`, `LayoutMetrics`; tab and nav types |
| `src/constants/home.ts`, `src/constants/app-nav.ts` | Copy, sizes, timing, breakpoint, tabs, nav links, footer links, dummy coin balance |
| `src/constants/routes.ts` | New routes + typed `seriesHref` / `genreHref` / `collectionHref` |
| `src/constants/pending-features.ts` | Placeholder copy for the new pages |
| `src/features/onboarding/DotIndicator.tsx` | Optional `getLabel` / `testIDPrefix` so the hero reuses it (onboarding unchanged) |
| `TASKS.md` | Progress tracker |

No new packages.

## 3. Layout and accessibility

- **Phones (< 768 px):** full width, 16 px side gutter, 3 cards visible per rail (the 4th peeks, so it's clear the row scrolls). Header and tab bar are safe-area aware.
- **Tablet / desktop (≥ 768 px):** top bar and content in a centred **960 px** column, 24 px gutter, 7 cards per rail (checked at 1440 px: card 122 px, no horizontal page scroll). The footer background spans the full width.
- **Static web render:** the server can't know the window width, so `useLayoutMetrics()` reports "no width" until hydration. Before that, Home shows only a loading indicator and no tab bar or top bar, so the static HTML matches the first client render (checked in `dist/home.html`). There is no hydration mismatch and no flash of the phone layout on desktop.
- **Themes:** light and dark via `useTheme()`; selected pills, primary buttons and badges invert. Checked in both at both widths.
- **Headings:** level 1 = "OnStar" (phone header; on desktop a screen-reader-only heading, because the top bar is shared by every tab). Level 2 = every rail title, "Browse by genre", and the desktop hero title.
- **Roles and names:** posters are `link`s named "Title, Number 1, Romance · 60 eps" (the poster, rank and progress bar are hidden from screen readers so they aren't read twice). Genre pills are `radio`s in a named `radiogroup`. Tabs are `tab`s with `aria-selected` in a named `tablist`. Hero dots are `tab`s named "Go to featured series 2 of 4". The hero is a named `region`. The coin pill is an `img` named "120 coins". Visual-only buttons are named "…, coming soon". Footer links sit in a named `navigation`.
- **Targets:** pills, See all, search and footer links are at least 44 px tall; dots are 24 px (WCAG 2.2 minimum).
- **Interactive states:** hover 0.85 and pressed 0.7 opacity (opacity only, so nothing reflows). Space selects a genre pill on web (same fix as 1.5); Enter works everywhere.
- **Motion:** the only animation is the hero's scroll between slides. It is off when reduced motion is on or unknown, and every automatic move can be paused (hover, focus, touch) or stopped (swipe, dot).
- **Loading / error:** the spinner has an accessible name ("Loading Home"); the error text has `role="alert"`.

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| A | Real data vs. "no mock data in production paths" | The brief asks for mock data. It lives in **one file**, behind `fetchHomeFeed()` and a TanStack query, so loading / error / retry are real and switching to an API is a one-function change |
| B | Desktop wireframe has no genre pills or genre rails | **Shown on desktop too**, so filtering works the same everywhere (approved) |
| C | Icons | **Drawn with Views** like `BackButton`; no icon package (approved). `expo-symbols` has no web support |
| D | How much mock data | **16 series, 2 per genre**, so every genre rail has cards (approved) |
| E | Languages | Applied to genre rails; an empty result falls back to the whole genre (approved). Empty saved list = no filter, as in 1.5 |
| F | Hero timing | 5 s; pause on hover / focus / touch; stop after swipe or dot; still with reduced motion (approved) |
| G | Link targets | Browse → `/search`, avatar → `/profile`, See all → `/collection/[id]` (genre rails → `/genre/[id]`), footer → placeholder pages; Terms / Privacy reuse the existing pages (approved) |
| H | Visual-only controls | Coin pill, Get coins, app-store buttons and the hero's **My List**: drawn, focusable, announced as "coming soon", do nothing (approved; My List added because no list feature exists yet) |
| I | Where the desktop top bar lives | It **is** the tab bar on wide screens (`tabBarPosition: 'top'`), so every tab gets it, not just Home |
| J | Hero "Play EP 1 free" | Opens the Series page (the Player doesn't exist yet) |
| K | Coin balance | One dummy value (120, from the phone wireframe) everywhere; the desktop wireframe's 320 is just a different sample |
| L | Top-bar link semantics | `tab`s in a `tablist` (matches the phone tab bar). **Browse** is a tab that's never selected, since it opens Search |
| M | Phone cards per rail | 3 fully visible, as drawn |
| N | Tabs API | `expo-router/js-tabs` (the root `Tabs` export is deprecated in SDK 57); custom `tabBar` so it can switch to the top bar |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **36 suites, 171 tests passed** (100 from earlier features, 71 new); no `act()` warnings; Jest exits cleanly |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors (after the dev server regenerated route types; see §6) |
| `npx expo export -p web` | 27 static routes incl. `/home`, the 4 placeholder tabs and the dynamic placeholders; `home.html` contains only the loading state |

Browser checks (web, dev server):

| Check | Result |
| --- | --- |
| 375 px light | Matches the wireframe; hero auto-rotated; rank numbers, progress bars, pills, tab bar |
| 375 px dark | Inverted pills and badges; readable rails |
| 1440 px light / dark | Top bar, hero card with trailer tile, 7-card rails, Browse by genre, footer; no horizontal page scroll |
| Headings | h1 OnStar → h2 for each rail and Browse by genre |
| Genre filter | Revenge → only the Revenge genre rail; `aria-checked` updates |
| Navigation | Poster → `/series/return-of-the-heiress`; See all → `/collection/trending`; My List tab, Browse → `/search`, avatar → `/profile`, Home tab; Back works |
| Console | No app errors |
| **Not checked in the browser** | Full Tab-key order on desktop, and how the footer looks after its full-width fix: the dev server was stopped before these checks. The footer style is covered by the code change only |

**Tests cover:** layout metrics (phone, breakpoint, cap, no width before hydration); feed helpers (rail order, progress incl. cap and 0 episodes, ranks, "New · 20 of 60 eps", empty rails dropped, genre selection by picks / filter / languages / fallback / empty genre, labels, meta lines, every genre has mock series); `useHomeFeed`; `useGenreRails` (restoring, no session, picks, read failure, filter); SeriesCard (name, rank, progress, press); PillButton; AppTabBar (tabs, selection, press, inset); AppTopNav (links, selection, search, avatar, coins, Get coins does nothing); HeroCarousel (dots, auto-advance and wrap, reduced motion on / unknown, dot stops it, focus pauses it, press, desktop slide, no banners); SeriesRail; GenreFilterPills; BrowseByGenre; HomeHeader; HomeFooter; HomeScreen (loading → sections in order, all genre rails, filter and back, every navigation, error + retry, empty feed, no width yet, desktop layout); PendingFeatureScreen (Back, Home fallback).

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| `tsc` rejected every new route | Typed routes (`.expo/types/router.d.ts`) only regenerate when the dev server starts. Started it once; then 0 errors. **On a fresh clone, run `npm start` once before `npm run typecheck`** |
| Rail scrollbars showed on phone-width web | Only shown at ≥ 768 px (mouse users need them there) |
| Desktop briefly showed the phone header and tab bar before hydration | Both navs render nothing until the width is known |
| Footer background shrank to its content | `alignSelf: 'stretch'` |
| Coin pill had no accessible name on iOS / Android | A `View` with `role="img"` needs `accessible` to be one element; added |
| Space didn't pick a genre pill on web | Same web-only `onKeyDown` as the 1.5 chips |
| Error message wouldn't be announced on native | `role="alert"` moved from the container to the message text |
| Jest worker didn't exit / single test files hung | TanStack's 5-minute GC timer (same cause as 1.5); test clients use `gcTime: Infinity` |
| `act()` warnings at teardown | TanStack batches updates on a 0 ms timer; tests flush it inside `act()` before clearing the client |
| `TastePickerScreen › double tap` failed once | Only while the machine was busy with hung Jest runs; passed 3/3 alone and in every full run. Code untouched. Worth watching |

## 7. Deviations from the brief's rules (and why)

- **Default exports in `src/app/` route files.** Expo Router requires them.
- **Sample data** (decision A): the brief asks for it; it's isolated behind `fetchHomeFeed()`.
- **Extra files** beyond the plan: `use-genre-rails.ts`, `pressable-opacity.ts`, `ComingSoonButton.tsx`, `SeriesPoster.tsx`, `TabIcon.tsx`, footer placeholder routes.
- **Some tests assert container roles via `testID`.** React Native Testing Library only finds roles on accessible elements, and making containers (`tablist`, `radiogroup`, `region`, `navigation`, `contentinfo`) accessible would merge their children into one element for screen readers.
- **One placeholder screen per route**, not per feature; each says which wireframe builds it.
- **Native devices:** not run by Claude (web only).
- **Not pushed / no PR:** waiting for your go-ahead (§9).

## 8. Supabase steps (manual)

Nothing new for Home. Still open from 1.5: **run `supabase/migrations/20261021000000_profile_taste_preferences.sql`**. Until then, saved picks can't be read and Home shows all 8 genre rails for everyone (verified: that's the fallback path).

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| This branch | `feat/home`, cut from the updated `main` (`ff0dbfe`) after deleting the stale local `feat/home` (report 1.5 §9) |
| 1.5 report update | Committed on `docs/taste-picker-report` and pushed. **Open its PR on GitHub** (no `gh` CLI on this machine): https://github.com/azonova-technologies/onstar-app/compare/main...docs/taste-picker-report |
| Push this feature | `git push -u origin feat/home` → open a PR → read **Files changed** → **Squash and merge** |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/home` |
| Merge order | The two branches touch different files, so either can merge first |

## 10. Follow-up tasks

1. **Push `feat/home` and open its PR**; open the docs PR.
2. **Run the 1.5 migration** so picked genres and languages drive the rails.
3. **Series API:** replace the body of `fetchHomeFeed()`; add real posters (`posterUrl`) and banner art.
4. 2.2 For You, 2.3 Search, 2.5 Genre / See-all page, 3.1 Series page: replace the placeholders.
5. Coins: wire the pill and **Get coins** to the store; **My List** to a real list.
6. Check the full Tab-key order on desktop and the footer once more in the browser.
7. Device checks (Expo Go): VoiceOver / TalkBack names for posters and tabs, the hero pause on touch, large text sizes.
8. Optional: CI step that runs `expo start` (or `expo customize tsconfig`) so typed routes exist before `tsc`.

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions |
| `npm start` / `npm run web` | Expo Go (scan QR) / web at `http://localhost:8081` — also regenerates route types |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach the screen:** open `/home`, or Onboarding → Sign in → Skip → Taste picker → Skip.
**Check manually:** resize across 768 px (bottom tabs ↔ top bar); turn on "reduce motion" (hero stays still); tap a genre pill (only that genre rail); dark mode.

---

## Summary

✅ **What was built**
- Home screen for phones and desktop web: header / top bar, auto-rotating hero, genre pills, Continue watching, Trending (numbered), New releases, one rail per picked genre, Browse by genre, desktop footer.
- 5-tab navigator (bottom on phones, top bar on wide screens) with placeholder tabs and placeholder Series, Search, Genre, See-all and footer pages.
- Typed data layer: `Series`, `Episode`, `HomeBanner`, `HomeFeed`, `HomeRail`; one `fetchHomeFeed()` entry point over sample data.
- Genre rails from `useProfilePreferences()`, in catalogue order, narrowed by saved languages.
- Shared `SeriesCard`, `PillButton`, nav bars and drawn icons for later screens. 71 new tests (171 total); lint, typecheck and web export clean.

⚠️ **Assumptions made**
- Coin balance, Get coins, My List and app-store buttons are display-only until their features exist.
- Genre pills and genre rails also show on desktop (not in that wireframe).
- An empty language match shows the whole genre instead of an empty rail.
- "Play EP 1 free" opens the Series page until the Player exists; Browse opens Search.
- 3 cards per rail on phones, 7 on desktop; 960 px desktop column; 768 px breakpoint.

🔲 **Follow-up tasks**
- Push `feat/home` and open both PRs.
- Run the 1.5 migration.
- Swap `fetchHomeFeed()` to the real API and add artwork.
- Build For You, Search, Genre / See-all and Series pages over the placeholders.
- Desktop keyboard-order and footer re-check in the browser; device checks.
