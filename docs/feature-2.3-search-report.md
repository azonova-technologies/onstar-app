# Feature 2.3 — Search: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-26
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/search-bar` (from `main` at `13614ce`, after `feat/for-you` was squash-merged as #5), pushed to GitHub; pull request still to open (§9)
**Status:** Built and verified on web: tests, lint, typecheck, static export, and a browser check at 375 px and 1440 px in light and dark. Search runs over **sample data** until a search API exists. Not run on iOS / Android devices (§7).

Decision letters restart at **A for 2.3**. Earlier decisions are written "2.2-H", "2.1-C" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **2.3 Search** (page 2) | Field "Search series, genres, actors" + **Cancel**. **Recent** with **Clear** and removable chips. **Trending searches** 1–5 split by hairlines. **Browse genres** as a 2-column tile grid in capitals. Notes: "Results appear as you type (300 ms debounce)" · "Searches title, tags and cast" |
| Wireframe **2.4 Search results** (page 2) | Back arrow, field with ×. Chips **All · Completed · Hindi · New**. `[N] results`. Rows: 9:16 poster, title, `60 eps · Revenge · Hindi`, one-line hook, ▶. Notes: "Row tap → Series page; play button → Player at EP 1" · "No results → show trending searches and genres" |
| Wireframe **2.5 Genre page** (page 2) | Where the genre tiles lead. Stays a placeholder (decision F) |
| Desktop Home (page 6) | Top bar with the search field "Search series, genres" and **Browse** |
| `docs/feature-2.2-for-you-report.md`, `feature-2.1-home-report.md`, `feature-1.5-taste-picker-report.md` | Conventions reused: one fetch function + TanStack, mock data in `src/data/`, a store behind one hook (like likes), drawn icons, `useLayoutMetrics()` hydration rule, 44 px targets, `pressableOpacity`, live region + iOS announce, test patterns (`gcTime: Infinity`, flush the 0 ms timer, async `act`) |
| Expo v57 docs | `router.setParams` updates the URL without a history entry (url-parameters page). Keyboard-handling guide |
| Plan decisions A–L | Approved in chat as recommended |

## 2. What was built

### Behaviour

| Action | Result |
| --- | --- |
| Open Search (Home search icon, top-bar field, **Browse**, or "/" on web) | Idle screen (2.3). The field is focused, so phones open the keyboard |
| Type | After 300 ms without typing, the 2.4 results appear. The URL becomes `/search?q=…` without a new Back step |
| Results | Filter chips, `[N] results`, rows (poster, title, meta, hook, ▶). Pages of 20, more on scroll |
| Row | Series page `/series/[id]` |
| ▶ | Placeholder Player at EP 1, `/watch/[id]?episode=1` (2.2-H) |
| Filter chip | Single choice: **All · Completed · [language] · New**. The choice goes into the URL (`&filter=new`); All removes it |
| No results | "No results for '…'" + hint, then Trending searches and Browse genres |
| Search fails | "Couldn't search right now" (`role="alert"`) + **Try again**. A failed later page shows the same message under the loaded rows |
| Recent chip | Runs that search at once (no 300 ms wait) and moves it to the front |
| Chip × / **Clear** | Removes one / all. **Recent** is hidden when empty |
| Trending row | Runs that search at once and adds it to Recent |
| Genre tile | `/genre/[id]` (placeholder 2.5) |
| Enter / keyboard Search key | Searches at once and saves to Recent. Phones close the keyboard; the web keeps focus |
| × in the field / back arrow | Back to the idle screen, field empty and focused |
| **Cancel** | Back to the previous screen, or Home if Search was opened by URL |
| Refresh or Back from a result | Same query, filter and results |
| Keyboard (web) | **/** anywhere (not while typing) opens Search, or focuses the field when already there. **Esc** clears the query, then leaves Search |
| Desktop (≥ 768 px) | Top bar with **Browse** current; centred 720 px column; 4-column genre grid. The top-bar search field focuses the page field |

### Data plumbing

- **One entry point:** `fetchSearch({ query, filter, cursor })` in `src/features/search/search-catalogue.ts` returns a typed `SearchPage` (`items`, `total`, `nextCursor`). Today it searches Home's 16 sample series; later its body becomes the API call. `fetchTrendingSearches()` does the same for the 5 trending queries.
- **Queries:** `useSearchResults(query, filter)` is a TanStack `useInfiniteQuery`, keyed `['search', { query: <normalised>, filter }]`.
  - It is idle while the query is empty.
  - It keeps the previous results on screen while the next query loads (`keepPreviousData`).
  - A slow older answer can't replace a newer query (tested).
- **Matching** (`matchTier`, all pure and tested):
  - Ignores case, accents, apostrophes and symbols. "CEO’s" → "ceos"; Indic scripts are kept.
  - Order: title starts with the query > title contains it > genre or tag > cast.
  - A multi-word query spread over fields ("ceo romance") still matches, ranked last.
  - Ties go to the most-liked series, then A–Z.
- **Types extended, not duplicated:** `Series` gained `tags`, `cast` and `isNew`. The 16 sample series have tags and invented cast names. `isNew` is set on the 7 series in Home's New releases. Home and For You ignore the new fields.
- **Recent searches:** `useRecentSearches()` over a Zustand store saved to AsyncStorage (`onstar.recentSearches`). Rules in `addRecentSearch` / `removeRecentSearch`: newest first, no case- or accent-only duplicates, at most 8, trimmed. Only that hook reads the store.
- **Debounce:** `useDebouncedState()` gives the field's live text plus a 300 ms copy. Taps (recent, trending, clear) set both at once.
- **Mock data:** `src/data/mock-search.ts` holds the 5 trending queries (each finds a result; tested). No component imports mock data.

### File map

| File | Purpose |
| --- | --- |
| `src/app/search.tsx` | Route (was the placeholder) |
| `src/app/_layout.tsx` | Mounts the "/" shortcut once (`useOpenSearchShortcut`) |
| `src/features/search/SearchScreen.tsx` (+ test) | Puts the screen together: idle / results / no results / error, URL sync, recent, keys, live region, phone vs desktop |
| `src/features/search/SearchField.tsx` | Field with magnifier, ×, Cancel ↔ back arrow |
| `src/features/search/RecentSearches.tsx`, `TrendingSearches.tsx`, `BrowseGenresGrid.tsx`, `SearchSection.tsx` | Idle sections and their shared heading |
| `src/features/search/SearchFilterChips.tsx`, `SearchResultRow.tsx`, `SearchEmptyState.tsx` | Results pieces |
| `src/features/search/search-catalogue.ts` (+ test) | Fetch functions, normalise, match, rank, filter, pages, labels, chips, URL parsing |
| `src/features/search/use-search.ts` (+ test) | Results and trending queries |
| `src/features/search/use-debounced-value.ts` (+ test), `use-recent-searches.ts` (+ test), `use-search-shortcuts.ts` (+ test) | Debounce, recent store, web keys |
| `src/types/search.ts`, `src/constants/search.ts`, `src/data/mock-search.ts` | Types; copy, timings, limits, sizes; trending sample |
| `src/components/icons/CloseIcon.tsx` | × drawn with Views |
| `src/components/AppTopNav.tsx` (+ test), `src/types/app-nav.ts`, `src/constants/app-nav.ts`, `src/app/(tabs)/_layout.tsx` | **Shared:** top-bar links now have an `id`; the bar takes `active` (a tab or `browse`) and an optional `onSearch` |
| `src/types/home.ts`, `src/data/mock-home.ts` (+ the two feed test factories) | `tags`, `cast`, `isNew` on `Series` |
| `src/constants/storage-keys.ts`, `pending-features.ts` | Recent key; Search placeholder copy removed |
| `docs/feature-2.3-search-prompt.md` | The brief this feature was built from |

No new packages.

## 3. Layout and accessibility

- **Phones (< 768 px):** full width, 16 px gutters, no tab bar (pushed screen, decision K). Checked at 375 px: no horizontal scroll, and the idle screen matches 2.3. Results match 2.4: rows sit flush with hairlines between them.
- **Desktop (≥ 768 px):** `AppTopNav` on top with **Browse** selected. The content is a centred 720 px column with 24 px gutters and a 4-column genre grid. Checked at 1440 px: no horizontal scroll.
- **Static web render:** `dist/search.html` holds only the "Searching" spinner (2.1 hydration rule).
- **Themes:** light and dark via `useTheme()`; the selected chip inverts. Checked both at both widths.
- **Headings:** level 1 "Search" (screen-reader-only, since the wireframe draws none). Level 2: Recent, Trending searches, Browse genres, and "No results for '…'".
- **Names:**
  - The field is a `searchbox` named "Search".
  - Each row is a `link` named "Title, 60 eps · Revenge · Hindi. Hook".
  - ▶ is "Play EP 1 of Title".
  - Chips are `radio`s in a `radiogroup` named "Filter results".
  - Each Recent pill is two buttons, "revenge" and "Remove revenge from recent searches". A button inside a button isn't allowed.
  - Genre tiles are links read as "Romance", not "ROMANCE".
  - Clear is "Clear recent searches".
- **Announcements:** an always-mounted polite live region says "3 results" or "No results for 'zzqx'" once results settle; iOS also gets `announceForAccessibility`.
- **Targets:** every control is at least 44 × 44 px, including the × on each Recent chip. Hover 0.85 / press 0.7 via `pressableOpacity`.
- **Keyboard order (web):** top bar → field → Cancel → Recent → Trending → genres. With Search opened from Home, none of Home's controls can be tabbed to.
- **Phones and the keyboard:** scrolling closes the keyboard (`keyboardDismissMode="on-drag"`). Taps on results register while it's open (`keyboardShouldPersistTaps="handled"`).
- **Motion:** none added.

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| A | Scope of 2.4 | Full 2.4 results state built now, **chips included**, on `/search?q=&filter=` (approved) |
| B | Data and matching | `fetchSearch` over the 16 series with tags and cast. Ignores case and accents. Title start > title > genre / tag > cast. Searching starts at 1 character. Pages of 20 (approved) |
| C | Debounce and requests | 300 ms. Previous results stay while loading. One key per query + filter. URL updated in place (approved) |
| D | Recent | Saved on Enter, opening a result, or tapping a trending item or recent chip; never on each keystroke. Newest first, deduplicated, max 8, on this device (approved) |
| E | Trending | 5 sample queries behind `fetchTrendingSearches()` (approved) |
| F | Browse genres | All 8 genres, themed tiles; `/genre/[id]` stays the placeholder (approved) |
| G | Result actions | Row → Series page; ▶ → Player at EP 1 (approved) |
| H | States | No results + trending + genres; error + Try again; named spinner; polite count announcement (approved) |
| I | Desktop | Top bar with Browse current; 720 px column; rows; top-bar field stays a link and focuses the page field on Search (approved) |
| J | Keyboard | "/" opens / focuses; Esc clears, then leaves; no ↑ / ↓ list navigation (approved) |
| K | Phones | Pushed screen, no tab bar, autofocus, keyboard closes on scroll (approved) |
| L | Back arrow vs Cancel | Idle: Cancel leaves. With text: back arrow returns to idle, × clears (approved) |
| M | "New" chip data | `Series.isNew`. Sample data marks Home's New releases; the API sets it later |
| N | Language chip | The viewer's first saved language, else Hindi. A language already in the URL keeps its own chip |
| O | Enter on the web | Keeps focus in the field (desktop users refine). Phones close the keyboard to show results |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **54 suites, 357 tests passed** (282 before; 75 new). No `act()` warnings |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors |
| `npx expo export -p web` | 28 static pages incl. `search.html`, which holds only the loading shell |

Browser checks (web, dev server, built-in browser):

| Check | Result |
| --- | --- |
| 375 px light / dark | Idle matches 2.3; results match 2.4; no horizontal scroll |
| Typing | No results 100 ms after typing; results by ~600 ms; URL `?q=revenge` |
| Refresh | `/search?q=revenge` reopens with the query and results |
| Filters | New → 1 result and `&filter=new`; All → `filter` removed from the URL |
| Enter | Saved to `onstar.recentSearches`; focus stays in the field |
| No results | Message, Trending, genres; live region "No results for 'zzqx'" |
| Trending / back arrow / chip × | Instant search + saved; back to idle with focus; one chip removed |
| Row / ▶ / Back | `/series/ceo-secret-bride`; `/watch/ceo-secret-bride?episode=1`; Back → `/search?q=avery` with the query |
| Keys | "/" from Home → `/search`; "/" on Search focuses the field; Esc clears, Esc again → Home (opened by URL) |
| 1440 px light / dark | Top bar, Browse selected, centred column, 4-column grid, 15 results for "e" |
| Top-bar field on Search | Focuses the page field |
| Tab order | Search: top bar → field → Cancel → Recent… Home's controls behind Search can't be tabbed to. **2.2 follow-up re-checked:** on Home, For You's hidden controls can't be tabbed to (`InactiveTabGuard`) |
| Console | No app errors |
| **Not checked** | Loading more than one page: the sample catalogue has 16 series, fewer than a page of 20. Paging is covered by unit tests only. Real keystrokes were used at first; once the hidden pane stopped drawing, typing and keys were sent as DOM events (§6) |

**Tests cover:**
- **Normalising:** case, symbols, apostrophes, accents, Indic text; minimum length.
- **Matching:** every tier, multi-word, no match. Ranking with like and A–Z tie-breaks. Filters (all, completed, new, language).
- **Sample data:** every series findable by title, tag and cast; every trending query has results.
- **Pages:** cursors, bad cursors, totals. Labels, chips, URL filter parsing, query keys.
- **Hooks:** debounce (fake timers, `setNow`). Recent rules (add, trim, dedupe, cap, remove) and store (add / remove / clear, save, restore). Results query (idle, results, pages, previous results kept, stale answer ignored, error). Trending. Shortcut rules and listeners ("/", Esc, fields, modifiers, Search page).
- **Screen:**
  - Loading shell. Idle: field, Cancel, heading, trending, 8 genres, Recent hidden when empty.
  - Recent chip, ×, Clear. Trending tap. Genre tile. Cancel back / Home.
  - Results after the debounce (not before) with announcement, accessible name and URL. Query from the URL.
  - Row and ▶ targets + Recent. Current query saved after the list was reused. Enter saves; typing doesn't.
  - No results. Error + retry. × and back arrow.
  - Chips and URL. Filter from the URL. Language chip from the URL. Desktop top bar; none on phones.
- **Top bar:** Browse current + `onSearch`.

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| **Opening a result saved the previous query** to Recent (seen in the browser: searching "saas" saved "avery"). On web, the list kept a row's old press handler when a new query reused the row | The handler reads the current query through a ref. Re-checked in the browser: "saas" and "kolkata" each saved themselves. A unit test was added, but Jest's list re-renders rows anyway, so that test can't reproduce the web bug; the browser check is the evidence |
| Esc typed in the field did nothing: react-native-web's text input stops keydown from bubbling | The Search key listener uses the capture phase |
| Enter took focus out of the field on web; react-native-web ignores `submitBehavior` | Web passes `blurOnSubmit: false`; iOS / Android pass `submitBehavior: 'blurAndSubmit'` |
| Result rows had the 24 px section gap between them | Separate content style for the results list; rows sit flush with hairlines |
| `role="search"` isn't a React Native role (tsc error) | Removed |
| Hook tests with fake timers broke with synchronous `act` (RNTL 14) | Async `act`, as in the 2.2 tests; store tests need no `act` |
| Browser pane quirks (not app bugs) | Same as 2.2: a page loaded while the pane was hidden had width 0 until a resize, and screenshots sometimes showed a stale frame. Once the pane stopped drawing, real keystrokes failed, so typing and keys were sent as DOM events |

## 7. Deviations from the brief's rules (and why)

- **Shared top-bar change:** `TopNavLink.tab` became `id` (with `browse`), and `AppTopNav` takes `active` instead of `activeTab`. Tabs and Home tests are unchanged and green.
- **`Series` gained three fields** (`tags`, `cast`, `isNew`): Search needs them, and they belong to the series, not to Search.
- **Root layout change:** the "/" shortcut is mounted there so it works on every page (web only; does nothing on phones).
- **Cast names are invented** for the sample series.
- **Extra files:** `SearchSection`, `CloseIcon`. `SearchResults` was folded into `SearchScreen` (it needed most of the screen's state).
- **Default export** in `src/app/search.tsx` (Expo Router requires it).
- **Native devices:** not run by Claude (web only). Not checked:
  - Keyboard behaviour on iOS / Android (autofocus, dismiss on scroll, Search key).
  - VoiceOver / TalkBack names and announcements.
  - Large text.
  - Safari and Firefox (only Chromium was used).
- **No PR yet:** the branch is pushed; the pull request is opened on GitHub (§9).

## 8. Supabase steps (manual)

Nothing to run for this feature: search runs over sample data. When the search API is built:

1. Add `tags text[]`, `cast text[]` and `is_new boolean` (or a `published_at` date) to the series table.
2. Add a `search_series(query, filter, cursor)` RPC with a full-text / trigram index over title, tags and cast (`unaccent` + `pg_trgm`), returning the `SearchPage` shape. Replace the body of `fetchSearch()`.
3. A trending-queries view (from search logs) behind `fetchTrendingSearches()`.

Still open from 1.5: **run `supabase/migrations/20261021000000_profile_taste_preferences.sql`**. Until then the language chip always shows Hindi (the fallback, tested).

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `main` at `13614ce` (2.2 merged as #5), matching `origin/main` |
| This branch | `feat/search-bar`: the feature commit + this report fix, **pushed** to `origin/feat/search-bar` |
| Docs PR from 1.5 | `docs/taste-picker-report` is still not merged: https://github.com/azonova-technologies/onstar-app/compare/main...docs/taste-picker-report |
| Pull request | Open https://github.com/azonova-technologies/onstar-app/compare/main...feat/search-bar → **Create pull request** → read **Files changed** → **Squash and merge** |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/search-bar` |

## 10. Follow-up tasks

1. **Open the `feat/search-bar` PR** and squash-merge it; merge the 1.5 docs PR; run the 1.5 migration.
2. **Search API** (§8): replace `fetchSearch()` and `fetchTrendingSearches()`; real posters in the rows.
3. **2.5 Genre page** replaces `/genre/[id]` (same layout as Home's "See all").
4. **Sync Recent searches** to the profile for signed-in users (still on the device only).
5. **Device checks:** keyboard on iOS / Android, VoiceOver / TalkBack, large text; Safari and Firefox.
6. A paging check with a catalogue larger than 20 series.
7. Optional: voice search; ↑ / ↓ through results on web.
8. Still open from 2.2: Player (3.2), Episodes sheet (3.3), likes table, feed API, device checks, a real wheel / trackpad at phone width.

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions |
| `npm start` / `npm run web` | Expo Go (scan QR) / web at `http://localhost:8081`; also regenerates route types |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach the screen:** the search icon on Home (phones), the top-bar search field or **Browse** (desktop), "/" on web, or open `/search`.

**Check manually:**
- Type "revenge" and wait for results.
- Tap **New**, then a row, then come back.
- Tap ▶; press Enter, then go back to idle to see Recent.
- Try "zzqx" (no results).
- Press Esc twice on web.
- Resize across 768 px; try dark mode.

---

## Summary

✅ **What was built**
- The Search screen in place of the placeholder: idle state (2.3) with Recent, Trending and Browse genres, and results while typing (2.4) with filter chips, counts and rows. Query and filter live in the URL.
- Matching over title, genre, tags and cast that ignores case and accents, ranked as approved, behind one `fetchSearch()` and an infinite query.
- Recent searches saved on the device behind one hook. Web shortcuts ("/", Esc).
- Desktop layout under the top bar with Browse current. Accessible names, a live count and 44 px targets.
- 75 new tests (357 total); lint, typecheck and web export clean.
- Fixed in the browser: a stale query saved to Recent, Esc not reaching the screen, and Enter dropping focus on web.

⚠️ **Assumptions made**
- Filter chips built now. The language chip uses your first saved language, else Hindi. "New" = the series in Home's New releases.
- All 8 genres shown (the drawing shows 4). Genre tiles lead to the placeholder Genre page.
- Recent is saved on Enter, opening a result, or tapping trending / recent; never on each keystroke. At most 8, on this device.
- On the web, Enter keeps focus; on phones it closes the keyboard.
- Cast names in the sample data are invented.

🔲 **Follow-up tasks**
- Open the `feat/search-bar` PR and squash-merge it; merge the 1.5 docs PR; run the 1.5 migration.
- Search API with a full-text index; trending from logs; Recent synced to the profile.
- 2.5 Genre page; device checks (iOS / Android / Safari / Firefox); a paging check with more than 20 series.
