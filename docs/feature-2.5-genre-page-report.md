# Feature 2.5 — Genre page: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-26
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/genre-page` (from `main` at `cafaae3`, after `feat/search-bar` was squash-merged as #6), pushed to GitHub; pull request still to open (§9)
**Status:** Built and verified on web: tests, lint, typecheck, static export, and a browser check at 375 px and 1440 px in light and dark. The grid runs over **sample data** until a catalogue API exists. Not run on iOS / Android devices (§7).

Decision letters restart at **A for 2.5**. Earlier decisions are written "2.3-D", "2.1-C" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **2.5 Genre page** (page 2) | Back arrow · **Romance** · search icon. Chips **Popular · Newest · Completed**, Popular filled. 3-column grid of 9:16 posters with title and `60 eps`. Notes: "Infinite scroll, 30 series per page" · "Same layout for 'See all' on any Home rail" |
| Desktop Home (pages 6–7) | Top bar, 960 px column, 7 posters per rail, **Browse by genre** pills |
| Desktop Series page (**page 8**, not 7 as the brief says) | Breadcrumb `Home › Romance › [Series title]`, so Romance must lead here |
| `docs/feature-2.3-search-report.md` and the 2.2 / 2.1 / 1.5 reports | One fetch function + TanStack infinite query, `keepPreviousData`, URL state via `router.setParams`, chips as radios, live region + iOS announce, hydration loading shell, test patterns |
| Expo v57 docs | `generateStaticParams()` in the dynamic route file makes one HTML file per entry (static-rendering page). `router.setParams` adds no history entry (url-parameters page) |
| Plan decisions A–O | Approved in chat as recommended |

## 2. What was built

### Behaviour

| Action | Result |
| --- | --- |
| Open `/genre/[id]` (Search genre tile, Home **Browse by genre**, a genre rail's **See all**, or by URL) | Genre page, Popular selected |
| Poster | Series page `/series/[id]` |
| Sort chip | Re-sorts the grid. URL becomes `?sort=newest` / `?sort=completed`; Popular removes it. No new Back step |
| Scroll near the end | Next 30 posters |
| Back arrow | Previous screen, or Home if the page was opened by URL |
| Search icon | `/search` |
| Refresh / Back from a series | Same genre, same sort, same posters |
| Unknown genre (`/genre/nope`) | "Genre not found", one line, **Go to Home** |
| No series for this sort | "No completed Romance series yet." + **Show popular** |
| Load fails | "Couldn't load Romance" (`role="alert"`) + **Try again**. A failed later page shows "Couldn't load more series." + **Try again** under the posters |
| Loading | Named spinner "Loading Romance". The static web page holds only this shell |
| Home **See all** (Continue watching, Trending now, New releases) | Same grid on `/collection/[id]`, titled after the rail, in the rail's order: ranks on Trending, progress bars on Continue watching. No chips |
| Desktop (≥ 768 px) | Top bar (Browse current on genres, Home current on See all), breadcrumb `Home › Romance`, visible title, up to 7 columns |

### Data plumbing

- **One entry point per page:**
  - `fetchGenreSeries({ genreId, sort, cursor })` returns a `GenrePage` (`items`, `total`, `nextCursor`, `genre: { id, label }`).
  - `fetchCollection({ collectionId, cursor })` returns a `CollectionPage` (`items` as cards, `total`, `nextCursor`, `title`). It cuts the rail from the Home feed with Home's own `buildFixedRails`, so See all always matches the rail.
  - Both live in `src/features/genre/genre-catalogue.ts`. Their pure bodies (`genrePageFrom`, `collectionPageFrom`) take the catalogue as an argument, so tests page a large one. Later the bodies become the API calls.
- **Queries:** `useGenreSeries(genreId, sort)` and `useCollection(id)` are TanStack `useInfiniteQuery`s.
  - Keys: `['genre', { genreId, sort }]` and `['collection', { id }]`.
  - Idle for an unknown id (no request).
  - The previous sort stays on screen while the next one loads (`keepPreviousData`).
  - A slow older sort can't replace a newer one (tested).
- **Sorting** (`selectGenreSeries`, pure and tested):
  - Membership: primary genre only (decision B).
  - Popular: most liked, then A–Z (Search's tie-breaks).
  - Newest: latest `publishedAt`, then likes, then A–Z.
  - Completed: completed only, Popular order.
- **Paging:** the offset logic moved to a generic `pageOf()` in `src/lib/paging.ts`. Search's `pageOfResults` now calls it; its tests are unchanged and green. Page size 30 (`GENRE_PAGE_SIZE`).
- **Types extended, not duplicated:**
  - `Series.publishedAt` (ISO date). The 7 `isNew` sample series have October 2026 dates; the rest are earlier in 2026.
  - `SeriesCardModel.accessibleSubtitle`: the card draws `60 eps` and reads "60 episodes". Home and Search don't set it, so they read as before.
- **Test factory:** `src/test-utils/series.ts` has `makeSeries()` and `makeCatalogue(count, { genre })`. Tests use 70 series to cover paging. The real sample data stays at 16.
- **Static export:** `generateStaticParams()` in both routes exports `dist/genre/<8 genres>.html` and `dist/collection/<3 rails>.html`.
- No component imports mock data.

### File map

| File | Purpose |
| --- | --- |
| `src/app/genre/[id].tsx`, `src/app/collection/[id].tsx` | Routes (were placeholders) + `generateStaticParams` |
| `src/features/genre/SeriesGridScreen.tsx` | **Shared** 2.5 layout: phone header or top bar, breadcrumb, title, controls slot, grid, states, live region. Also `gridColumns()` |
| `src/features/genre/GenreScreen.tsx` (+ test) | Genre page: URL sort, chips, empty copy |
| `src/features/genre/CollectionScreen.tsx` (+ test) | See all page |
| `src/features/genre/GridHeader.tsx`, `Breadcrumb.tsx`, `GenreSortChips.tsx`, `GridNotFound.tsx` | Phone header, desktop breadcrumb, chips, not-found state |
| `src/features/genre/genre-catalogue.ts` (+ test) | Fetch functions, sorting, membership, cards, chips, URL parsing, query keys |
| `src/features/genre/use-genre-series.ts` (+ test) | Both queries and `gridResultsFrom()` (query → what the grid draws) |
| `src/features/genre/use-grid-navigation.ts` | Poster, Back, Search and Home actions |
| `src/features/genre/genre-links.test.ts` | Every Home See all and genre link points at an exported page |
| `src/lib/paging.ts` (+ test) | Shared offset paging |
| `src/types/genre.ts`, `src/constants/genre.ts` | Types; copy, page size, URL param, layout sizes |
| `src/test-utils/series.ts` | Test-only factory |
| `src/types/home.ts`, `src/data/mock-home.ts`, `src/components/SeriesCard.tsx` (+ test) | **Shared:** `publishedAt`, `accessibleSubtitle` |
| `src/features/search/search-catalogue.ts` | **Shared:** `pageOfResults` uses `pageOf` |
| `src/features/search/SearchScreen.test.tsx`, `src/features/home/HomeScreen.test.tsx` | Now check all 8 genre tiles / pills land on their own `/genre/[id]` |
| 3 test factories (For You, Home, Search) | Gained `publishedAt` |
| `src/constants/pending-features.ts` | Genre and See all placeholder copy removed |
| `TASKS.md` | 2.5 entry |

No new packages.

## 3. Layout and accessibility

- **Phones (< 768 px):** full width, 16 px gutters, no tab bar (pushed screen, as 2.3-K). Header: back · centred title · search. Chips, then 3 columns with 10 px between posters and 16 px between rows. Checked at 375 px: no horizontal scroll; matches 2.5.
- **Desktop (≥ 768 px):** `AppTopNav` on top. Same 960 px column and 24 px gutters as desktop Home. Breadcrumb, level-1 title (28 px), chips, grid. Columns: as many posters of at least 120 px as fit, between 3 and 7, so 7 at full width (like Home's rails) and 5 at 768 px. No back or search button (the top bar has search). No footer (as Search). Checked at 1440 px: no horizontal scroll.
- **Static web render:** `dist/genre/romance.html` and `dist/collection/trending.html` hold only the named spinner (2.1 hydration rule).
- **Themes:** light and dark via `useTheme()`; the selected chip inverts. Checked both at both widths.
- **Headings:** level 1 is the genre or rail name (in the phone header, or the visible desktop title). "Genre not found" / "Page not found" on the not-found state. The error title is level 2.
- **Names:**
  - Back button "Back"; search button "Search".
  - Chips are `radio`s in a `radiogroup` named "Sort series".
  - Each genre poster is a `link` named "Title, 60 episodes". See all posters keep Home's names ("Title, Number 1, Romance · 60 eps").
  - Breadcrumb is a `navigation` named "Breadcrumb"; the current item has `aria-current="page"` on web.
- **Announcements:** an always-mounted polite live region says "2 series" (or the empty message) once results settle; iOS also gets `announceForAccessibility`.
- **Targets:** every control is at least 44 × 44 px (chips measured at 44 px in the browser). Hover 0.85 / press 0.7 via `pressableOpacity`.
- **Keyboard order (web, desktop):** top bar → breadcrumb Home → Popular · Newest · Completed → posters → back to the top bar. Opened from Home, none of Home's controls can be tabbed to.
- **Motion:** none added.

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| A | See all | One shared `SeriesGridScreen`; See all built **now** on `/collection/[id]` in the rail's own order, no chips (approved) |
| B | Genre membership | Primary genre only, like Home's genre rails; tags don't count (approved) |
| C | Sort meaning | Popular = likes, then A–Z. Newest = new `Series.publishedAt`. Completed = completed only, Popular order (approved) |
| D | Data plumbing | `fetchGenreSeries` / `fetchCollection` over pure bodies; shared `pageOf()`; page size 30 (approved) |
| E | Query | `useInfiniteQuery` keyed by genre + sort; previous results kept; idle for unknown ids (approved) |
| F | URL | `?sort=newest|completed`; Popular removes it; unknown values mean Popular; `router.setParams` (approved) |
| G | Unknown id | Checked against the known lists, no request; not-found state with **Go to Home** (approved) |
| H | Phone layout | Header back · title · search; chips; 3-column `FlatList` (approved) |
| I | Poster name | `accessibleSubtitle` on the card model: drawn `60 eps`, read "60 episodes" (approved) |
| J | Desktop | Top bar (Browse current), breadcrumb, visible title, 960 px column, 3–7 columns (approved) |
| K | States | Named spinner; empty + **Show popular**; error + **Try again**; next-page error under the posters; live count (approved) |
| L | Navigation | Poster → Series; Back → back or Home; search → `/search` (approved) |
| M | Static export | `generateStaticParams` for 8 genres and 3 rails (approved) |
| N | Test catalogue | Shared test factory with a 70-series catalogue; sample data stays at 16 (approved) |
| O | Genre name | From `GENRES`, returned in the page so the API can own it later (approved) |
| P | Newest with no series | Same empty message as Popular, plus **Show popular** |
| Q | See all on desktop | **Home** is the current top-bar link (the rails live on Home) |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **60 suites, 416 tests passed** (357 before; 59 new). No `act()` warnings |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors |
| `npx expo export -p web` | 8 genre pages + 3 See all pages, each holding only the loading shell. `genre/[id].html` and `collection/[id].html` are still exported too |

Browser checks (web, dev server, built-in browser):

| Check | Result |
| --- | --- |
| 375 px light | Matches 2.5: header, chips (Popular filled), 3 columns, `60 eps`. No horizontal scroll (375 / 375) |
| Chips + URL | Newest → `?sort=newest`, Monsoon Hearts first. Completed → `?sort=completed`, 1 series. Popular → param removed. History length unchanged throughout |
| Refresh | `/genre/romance?sort=newest` reopens with Newest selected and the same order |
| Poster → Series → Back | `/series/monsoon-hearts`, Back → `/genre/romance?sort=newest` with Newest still selected |
| Search icon | `/search`; Back returns to the genre |
| Back opened by URL | Goes to `/home` |
| Unknown genre | `/genre/nope` shows "Genre not found"; **Go to Home** → `/home` |
| See all | Home's **See all: Trending now** → `/collection/trending`, 7 ranked posters; live region "7 series"; Back → `/home` |
| 375 px dark | Comedy · Completed: inverted chip, themed tiles |
| 1440 px light / dark | Top bar with Browse selected, breadcrumb `Home › Romance` (`aria-current="page"` on Romance), title, chips, grid. See all shows Home selected and 7 posters in a row. No horizontal scroll |
| Tab order | As in §3; from Home, Home's controls behind the page can't be reached |
| Console | No errors |
| **Not checked** | Loading a second page in the browser: the sample catalogue has at most 2 series per genre. Paging is covered by tests with 70 series. A static host serving `dist/` (only the files were checked) |

**Tests cover:**
- **Sorting:** each sort and every tie-break; Completed filter; the catalogue isn't reordered.
- **Membership:** primary genre only; tags ignored.
- **Paging:** 30 / 30 / 10 over 70 series, cursors, bad cursors, totals, past the end, empty, exactly one page.
- **Sample data:** every genre has series and a completed series; Romance order for Popular and Newest.
- **See all:** rail order, ranks, progress, a 45-card rail paged, empty rail, unknown rail.
- **URL and keys:** sort parsing (incl. unknown and array values), Popular removes the param, query keys.
- **Hooks:** idle for unknown ids, loading, first page, next pages to the end, previous sort kept, stale answer ignored, first-page error, later-page error keeps posters.
- **Screen:** loading shell; header, names, chips; chips + URL in place; sort from URL; unknown sort; poster → series; Back (history vs Home); search icon; empty + **Show popular**; not found + Home; error + retry; load more; later-page error + retry; desktop top bar, breadcrumb, title, no back button; column counts.
- **Links:** all 8 Search tiles and all 8 Home pills open their own genre; every Home See all points at an exported page; exported ids match the known ids.

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| A hook test saw only page 1 although the cache had both pages | TanStack only re-renders for result fields a component has read; the test hadn't read `data` yet. The screen always reads it, so no app change. The test now reads `data` first (comment added) |
| The grid draws only its first 30 posters in Jest (list virtualisation), and RNTL 14 has no `UNSAFE_getByType` | Screen paging tests prove a page loaded by checking that the next "load more" asks for the following cursor (30, then 60) |
| `getByRole('heading', { level })` isn't typed in RNTL 14 | Tests check the name, then `aria-level` |
| The empty message appears twice (on screen and in the live region) | Test expects both |
| A multi-file shell script failed to parse, so nothing was written | Files written one by one; nothing lost |
| Wireframe page numbers | The desktop Series page is PDF page 8, not 7 |

## 7. Deviations from the brief's rules (and why)

- **See all built now**, not only prepared (decision A): small once the grid existed, and Home's links already pointed at `/collection/[id]`. Home's See all links are unchanged.
- **Shared changes:** `Series.publishedAt`, `SeriesCardModel.accessibleSubtitle`, and Search's paging moved into `pageOf()`. Home, For You and Search tests are green.
- **Unknown genre on a static host:** in the app (dev server, phones, in-app links) it shows the not-found state. On a static host, `/genre/nope` has no HTML file, so the host serves `+not-found.html` instead.
- **`aria-current`** is passed only on web: React Native's types don't declare it.
- **Extra files:** `GridNotFound`, `use-grid-navigation`, `genre-links.test.ts`, `src/test-utils/series.ts`.
- **Default exports** in the two route files (Expo Router requires them).
- **Native devices:** not run by Claude (web only). Not checked: VoiceOver / TalkBack names and announcements, large text, scrolling feel on phones, Safari and Firefox.
- **No PR yet:** the branch is pushed; the pull request is opened on GitHub (§9).

## 8. Supabase steps (manual)

Nothing to run for this feature: the grid runs over sample data. When the catalogue API is built:

1. Add `published_at timestamptz not null default now()` to the series table (also listed in 2.3 §8). Make sure `genre`, `status` and `like_count` columns exist.
2. Add an index for the genre page: `create index on series (genre, like_count desc, title)` and `create index on series (genre, published_at desc)`. A partial index `where status = 'completed'` helps the Completed chip.
3. Add a `genre_series(genre_id, sort, cursor)` RPC (or a PostgREST query with `order` + `range`) that returns the `GenrePage` shape, matching on the primary genre only. Replace the body of `fetchGenreSeries()`.
4. A genres table (id, label) if genre names should come from the database; `fetchGenreSeries()` already returns the label.
5. See all: replace `fetchCollection()` with the Home rails API (Continue watching per viewer, Trending, New releases), paged the same way.

Still open from 1.5: **run `supabase/migrations/20261021000000_profile_taste_preferences.sql`**.

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `main` at `cafaae3` (2.3 merged as #6), matching `origin/main` |
| This branch | `feat/genre-page`: one feature commit, **pushed** to `origin/feat/genre-page` |
| Docs PR from 1.5 | `docs/taste-picker-report` is still not merged: https://github.com/azonova-technologies/onstar-app/compare/main...docs/taste-picker-report |
| Pull request | Open https://github.com/azonova-technologies/onstar-app/compare/main...feat/genre-page → **Create pull request** → read **Files changed** → **Squash and merge** |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/genre-page` |

## 10. Follow-up tasks

1. **Open the `feat/genre-page` PR** and squash-merge it; merge the 1.5 docs PR; run the 1.5 migration.
2. **Catalogue API** (§8): replace `fetchGenreSeries()` and `fetchCollection()`; real posters.
3. **3.1 Series page** replaces `/series/[id]`, with the `Home › Romance › [Series title]` breadcrumb linking back here.
4. **Device checks:** VoiceOver / TalkBack, large text, grid scrolling on iOS / Android; Safari and Firefox.
5. A browser paging check once the catalogue has more than 30 series in one genre.
6. Optional: a skeleton grid instead of the spinner; genre artwork for Search's tiles.
7. Still open from 2.3: Search API (`fetchSearch`, trending from logs), Recent searches synced to the profile, keyboard checks on phones.
8. Still open from 2.2: Player (3.2), Episodes sheet (3.3), likes table, feed API, Cloudflare MP4 downloads, public share domain, a real wheel / trackpad at phone width.
9. Still open from 2.1 / 1.5: Settings → edit preferences; splash routing for users who never finished the picker; optional CI step so typed routes exist before `tsc`; Supabase generated types.

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions |
| `npm start` / `npm run web` | Expo Go (scan QR) / web at `http://localhost:8081`; also regenerates route types |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach the screen:** a genre tile on Search, **Browse by genre** or a genre rail's **See all** on Home, or open `/genre/romance`. See all: **See all** on Continue watching, Trending now or New releases.

**Check manually:**
- Open `/genre/romance`, tap **Newest**, then **Completed**, then **Popular**; watch the URL.
- Refresh with `?sort=newest`.
- Open a poster, then go back.
- Open `/genre/nope`.
- Open **See all** on Trending now.
- Resize across 768 px; try dark mode.

---

## Summary

✅ **What was built**
- The Genre page (2.5) in place of the placeholder: header, Popular · Newest · Completed chips kept in the URL, 3-column poster grid, 30 per page with load-more.
- Home's See all pages in the same layout, in each rail's own order.
- Desktop layout: top bar, `Home › Romance` breadcrumb, visible title, up to 7 columns.
- Not-found, empty, error and next-page-error states; named loading shell; live count.
- One fetch function per page over the sample data, infinite queries, shared paging.
- All 8 genres and 3 rails exported to static web.
- 59 new tests (416 total); lint, typecheck and web export clean; browser-checked at 375 / 1440 px in light and dark.

⚠️ **Assumptions made**
- Genre = primary genre only; tags don't count.
- Newest uses a new `publishedAt`; sample dates are invented (New releases are the newest).
- See all has no sort chips and keeps the rail's order. On desktop it shows Home as current.
- Genre posters read "60 episodes"; See all posters keep Home's names.
- An unknown genre on a static host gets the host's 404 page, not the in-app state.

🔲 **Follow-up tasks**
- Open the `feat/genre-page` PR and squash-merge it; merge the 1.5 docs PR; run the 1.5 migration.
- Catalogue API with `published_at` and genre indexes; Series page (3.1) with the breadcrumb.
- Device checks (iOS / Android / Safari / Firefox); a browser paging check with more than 30 series.
