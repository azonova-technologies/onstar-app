# Prompt — Feature 2.3 Search

Copy everything below the line into a new Claude Code session opened in `D:\Azonova\code\onboarding_1.3`.

---

You are building **feature 2.3 Search** of **OnStar**, a vertical short-drama app (Expo SDK 57 · Expo Router · React Native · TypeScript strict · TanStack Query · Zustand · Supabase). Follow `AGENTS.md` exactly: check the versioned Expo docs before touching any Expo / React Native API, use `npx expo install` for packages, and run lint + typecheck before calling anything done.

## 0. Read first (do not skip)

1. **Wireframes:** `D:\Azonova\Final Documents\OnStar_Wireframes.pdf`
   - **Page 2, "2.3 Search"** — the screen you are building.
   - **Page 2, "2.4 Search results"** — what the screen turns into while typing (see decision A).
   - **Page 2, "2.5 Genre page"** — where the "Browse genres" tiles go (stays a placeholder unless decision F says otherwise).
   - **Page 6** — desktop top bar with the search field "Search series, genres" and the Browse link.
   - The PDF has no text layer the Read tool can render here; extract pages with PyMuPDF (`python -I`, installed) to PNG in the scratchpad and look at them.
2. **Previous reports** (conventions you must reuse): `docs/feature-2.2-for-you-report.md`, `docs/feature-2.1-home-report.md`, `docs/feature-1.5-taste-picker-report.md`.
3. **Existing code to build on, not duplicate:**
   - `src/app/search.tsx` — placeholder route (`PendingFeatureScreen`) that you replace.
   - `src/app/genre/[id].tsx` — placeholder Genre page (2.5).
   - `src/features/home/HomeHeader.tsx` (search icon → `/search`), `src/components/AppTopNav.tsx` (desktop search field and **Browse** → `/search`).
   - `src/constants/routes.ts` (`ROUTES.search`, `seriesHref`, `genreHref`, `playerHref`), `src/constants/app-nav.ts`, `src/constants/pending-features.ts`, `src/constants/storage-keys.ts`, `src/constants/taste-picker.ts` (`GENRES`, `LANGUAGES`).
   - `src/types/home.ts` (`Series`), `src/data/mock-home.ts` (16 sample series), `src/components/SeriesPoster.tsx`, `SeriesCard.tsx`, `PillButton.tsx`, `BackButton.tsx`, `src/components/icons/*` (icons drawn with Views — 2.1-C).
   - Hooks: `use-layout-metrics.ts` (the hydration rule: no width until hydrated), `use-reduced-motion.ts`, `use-theme.ts`, `use-profile-preferences.ts`; `src/lib/pressable-opacity.ts`, `src/lib/query-client.ts`.

## 1. What the wireframe says (2.3 Search)

- Top: a search field with a magnifier icon and placeholder **"Search series, genres, actors"**, focused on open, and a **Cancel** text button on the right (Cancel → back to where the user came from).
- **Recent** section with a **Clear** link: removable chips (`revenge ×`, `ceo romance ×`, `[query] ×`). Tapping a chip runs that search; `×` removes just that one; Clear removes all.
- **Trending searches**: a numbered list 1–5 of popular queries, separated by hairlines. Tapping one runs it.
- **Browse genres**: a 2-column grid of image tiles with the genre name in caps (ROMANCE, REVENGE, FAMILY, THRILLER). Tap → Genre page `/genre/[id]`.
- Notes: **"Results appear as you type (300 ms debounce)."** · **"Searches title, tags and cast."**
- From 2.4 (results state): back arrow, field with the query and a clear `×`; filter chips **All · Completed · Hindi · New**; `[N] results`; rows of 9:16 poster + title + `60 eps · Revenge · Hindi` + one-line hook + a ▶ play button. **Row tap → Series page; ▶ → Player at EP 1.** **No results → show trending searches and genres.**

## 2. Rules carried over from earlier features

- Data behind **one fetch function** + TanStack Query (like `fetchForYouFeed`), so a Supabase / API search replaces only the function body. Mock data lives in `src/data/`; **no component imports mock data directly.**
- Types are **extended, not duplicated** (e.g. add `tags` / `cast` to `Series` or a `SearchableSeries` that extends it).
- Pure logic in small tested functions (normalise query, match/score, filter, recent-search list rules).
- Local persistence with AsyncStorage behind one hook / Zustand store (same pattern as likes, `onstar.likedSeries`), key added to `storage-keys.ts`.
- Every target ≥ 44 × 44 px, hover 0.85 / press 0.7 via `pressableOpacity`. Light and dark themes. 375 px phone with 16 px gutters and no horizontal scroll; ≥ 768 px desktop with `AppTopNav`.
- `useLayoutMetrics()` hydration rule on web (static HTML shows the loading/empty shell only).
- Reduced motion respected; screen-reader names for every control; a polite live region announces result counts ("12 results", "No results for 'xyz'").
- Non-route code stays outside `src/app/` (put it in `src/features/search/`). Default export only in route files.
- `// WHY:` / `// NOTE:` comments for non-obvious choices (Graphify convention). No barrel files.
- Unbuilt targets use the existing "coming soon" / placeholder patterns.

## 3. Decisions to put to me before coding

Start with a **plan**: list what you'll build, the file map, and these decisions with your recommendation for each. Letter them **A, B, C…** (decisions from earlier reports are written "2.2-C" etc.). **Wait for my approval before writing code.**

- **A — Scope of 2.4.** "Results appear as you type" needs a results view. Recommend: build the as-you-type **result rows** (poster, title, meta, hook, ▶) and `[N] results` in this feature, on the same `/search` route, with the query in the URL (`/search?q=revenge`) so Back and refresh work. Ask whether the **filter chips (All · Completed · Hindi · New)** come now or in 2.4.
- **B — Search data and matching.** Mock `fetchSearch({ query, filters, cursor })` over the 16 sample series with added `tags` and `cast`. Case- and accent-insensitive, matches title, genre label, tags and cast; ranking: title starts-with > title contains > tag/genre > cast. Minimum query length (recommend 1 char after trim). Page size and whether results page at all.
- **C — Debounce and requests.** 300 ms debounce; keep the previous results visible while the next query loads (`placeholderData: keepPreviousData`); stale responses can't overwrite newer ones (query key per query).
- **D — Recent searches.** When a query counts as "recent" (submit / Enter, tapping a result, tapping a trending item — not every keystroke), max count (recommend 8), de-duplicate case-insensitively, newest first, stored locally per device for guests and signed-in users alike for now.
- **E — Trending searches.** Static mock list behind `fetchTrendingSearches()` until an API exists; exactly 5 rows.
- **F — Browse genres.** Which genres show (the 4 drawn, or all of `GENRES`), and tile art (themed placeholder tiles until artwork exists). Tiles go to `/genre/[id]`, which stays the placeholder — **2.5 Genre page is a separate feature** unless I say otherwise.
- **G — Result actions.** Row → `seriesHref(id)`; ▶ → `playerHref(id, 1)` (placeholder Player from 2.2-H).
- **H — Empty / error / loading states.** No results → "No results for '…'" + Trending searches + Browse genres (wireframe). Error → message + Try again. Loading → spinner/skeleton named for screen readers.
- **I — Desktop (≥ 768 px).** The wireframe has no desktop Search. Recommend: `/search` inside `AppTopNav` with a centred column (max width like Home), genres in a 4-column grid, results as rows or a poster grid — your call, explain it. Also decide whether the top-bar search field becomes a real input (typing there navigates to `/search?q=`) or stays a link, and whether **Browse** keeps pointing to `/search`.
- **J — Keyboard (web).** `/` or Ctrl/⌘+K focuses search from anywhere? Esc clears, then cancels; ↑/↓ through results; Enter opens the focused result. Keep it small; don't steal keys from fields or the For You feed shortcuts.
- **K — Presentation on phones.** Search as a pushed stack screen (current), or modal / no tab bar. Recommend keeping the stack screen with no tab bar, keyboard opening on focus, and the list dismissing the keyboard on scroll (`keyboardDismissMode` / `keyboardShouldPersistTaps="handled"`).

Flag anything else in the wireframe that's ambiguous instead of guessing.

## 4. Build

- Branch **`feat/search`** from an up-to-date `main` (2.2 is already merged as #5). Commit locally; **do not push or open a PR until I say so.**
- Suggested files (adjust in the plan):
  - `src/app/search.tsx` (route), `src/features/search/SearchScreen.tsx`, `SearchField.tsx`, `RecentSearches.tsx`, `TrendingSearches.tsx`, `BrowseGenresGrid.tsx`, `SearchResultRow.tsx`, `SearchResults.tsx`, `SearchEmptyState.tsx`
  - `src/features/search/search-catalogue.ts` (fetch + pure match/rank/filter), `use-search.ts`, `use-debounced-value.ts`, `use-recent-searches.ts`, `search-keyboard.ts` if J is approved
  - `src/types/search.ts`, `src/constants/search.ts` (copy, timings, limits), `src/data/mock-search.ts`
  - Tests next to each file.
- Reuse `SeriesPoster`, `PillButton`, `BackButton`, `SearchIcon`; add new icons (close ×, play ▶) as View-drawn icons if missing.
- If a new package is needed, stop and ask first, with the reason.

## 5. Verify

- `npm test`, `npm run lint`, `npm run typecheck` (start the dev server once so typed routes regenerate), `npx expo export -p web`.
- Tests at least: query normalisation, matching on title / tags / cast / genre, ranking, filters, debounce (fake timers), stale-response safety, recent-search rules (add, dedupe, cap, remove one, clear, persistence), trending, every screen state (initial, typing/loading, results, no results, error + retry), navigation targets (row, ▶, genre tile, Cancel, recent chip, trending item), accessibility names and the live-region announcement.
- Browser checks with the built-in browser at **375 px and 1440 px, light and dark**: initial screen matches the wireframe; typing shows results after ~300 ms; ▶ and row go to the right routes; Back from a result restores the query; recent chips persist across reload; no-results state; keyboard focus order (also re-check the 2.2 `InactiveTabGuard` Tab order on desktop while you're there); no console errors; no horizontal scroll.
- Say clearly what you could not check (iOS / Android devices, Safari, Firefox, VoiceOver / TalkBack).

## 6. Report

Write **`docs/feature-2.3-search-report.md`** in the same structure as the 2.2 report: Inputs · What was built (behaviour table, data plumbing, file map) · Layout and accessibility · Decisions (A, B, C…) · Verification · Issues found and fixed · Deviations · Supabase steps (e.g. a future `search_series` RPC / full-text index on title, tags, cast) · Git and GitHub notes · Follow-up tasks · How to run · Summary (✅ built / ⚠️ assumptions / 🔲 follow-ups). Plain, short sentences.

Out of scope (note as follow-ups, don't build): 2.5 Genre page, real search API / Supabase full-text search, server-side trending, syncing recent searches to the profile, voice search, and the open 2.2 follow-ups (Player 3.2, Episodes sheet 3.3, likes table, device checks).
