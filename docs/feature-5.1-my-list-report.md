# Feature 5.1 — My List: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-28
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/my-list`, cut from `main` at `6580e64` (3.5 is squash-merged as #10). **Nothing committed or pushed yet**, as asked (§9)
**Status:** Built and verified on web: tests (4 full runs, all green), lint, typecheck, static export, and a browser check at 375 px in light and dark, 768 px and 1440 px (light and dark). Runs over **sample data** (a first-run sample list) and the **local reference videos** (video server on 8090). Locked episodes still only toast. Not run on iOS / Android devices or with VoiceOver / TalkBack (§5).

Decision letters restart at **A for 5.1**. Earlier decisions are written "3.5-C", "3.2-E" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **5.1 My List** (PDF page 4) | **My List** (large, left) and **Edit** (right); segmented control **Saved** (filled) \| **History**; a 3-column grid of 9:16 posters, each with a thin bar, title and status (`EP 12 / 60`, `Not started`, `EP 72 / 80`, `EP 27 / 60`, `New EPs`, `Finished` with a full bar); bottom tabs with My List active. Notes: "Tap → resume at the last episode watched." · "Edit → select and remove; empty state links to Home." |
| Wireframes 5.2 History / 5.3 Notifications (page 4, context) | History is the second segment (not built, 5.1-J); 5.3's "New episodes" / "Series complete" rows match the New EPs / Finished statuses |
| Desktop Home / Series (PDF pages 6–8) | Top bar has **My List**; no desktop My List is drawn, so the layout is proposed (5.1-L) |
| Wireframes 2.1 / 2.5 / 3.1 / 3.2 (pages 2–3) | Continue-watching card (bar, title, `EP 12/60`), the 2.5 grid (3 columns, 3–7 on desktop), the bookmark / rail Save |
| Wireframe 6.1 Profile (page 5) | Guest "Sign in" card: not used here (5.1-K) |
| `docs/feature-3.5-up-next-report.md`, 3.3, 3.2, 3.1, 2.5, 2.2, 2.1 reports, `TASKS.md` | Saves store (`onstar.savedSeries`, 3.1-N), `onstar.watchProgress` and its merge into Continue watching (3.2 §1.4), resume rules (3.2-E), lock rule (3.1-C / 3.2-F), `gridColumns` (2.5-J), `SeriesCard` / `SeriesPoster`, `pressableOpacity`, `useToast` / `ComingSoonToast`, `focusWhenReady` (3.3-K), report format |
| Your answers to Q1–Q14 | All fourteen recommendations approved (§4, marked) |

## 2. What was built

### Behaviour (phones, < 768 px)

| Action | Result |
| --- | --- |
| Open the **My List** tab | "My List" (level 1) and **Edit**; Saved \| History with Saved filled; the saved series in 3 columns, newest save first. Each card: 9:16 poster (themed tile until artwork), 3 px bar, title (1 line), status line |
| Card statuses | `EP 12 / 60` (in progress: the episode a tap resumes) · `Not started` · `New EPs` · `Finished` (bar full) |
| Tap **in progress** | `/player/:id` through Continue watching's own `resumeHref`: the saved episode and second (3.2-E restarts it from 0 near the end) |
| Tap **Not started** | `/player/:id?ep=1` |
| Tap **New EPs** | `/player/:id?ep=<first new>`; the card now counts as seen, so it reads `EP N / Total` afterwards. A locked first-new episode opens the Player's Unlock sheet (3.2, still "Subscription feature is coming soon") |
| Tap **Finished** | The Series page (Play EP 1, More like this) |
| Back from any of these | Returns to My List (`router.push`) |
| **Edit** | Becomes **Done**; cards become checkboxes with a ring on the poster; a bar appears above the tabs: **Select all** and **Remove** (disabled at 0) |
| Tap cards in Edit | Check / uncheck; nothing opens. **Remove (2)** shows the count |
| **Select all** | Checks all; the button reads **Deselect all**, which clears them |
| **Remove (N)** | The series leave the list (unsaved everywhere); toast "2 series removed · **Undo**" for 5 s; focus to the first card left. Watch progress is kept |
| **Undo** | Puts them back in their old places (original save times); "2 series put back" |
| **Done**, leaving the tab, Android Back, Escape (web) | Leaves Edit mode; nothing removed; the selection is cleared |
| Remove the last series / nothing saved | "Your list is empty" (level 2, gets focus), "Tap the bookmark on any series to save it here.", **Go to Home**. Edit is hidden; Edit mode ends by itself |
| **History** | Placeholder "Watch history is coming soon." (level 2). Edit hidden; switching to it leaves Edit mode |
| Save / unsave elsewhere (For You, Player rail, Series page bookmark, desktop My List) | Shows here at once (same store). Unsaving here unsaves there |

### Unchanged

- For You's Save, the Player rail's Save and the Series page bookmark / desktop My List button: same look, same toggle, same `isSaved`. They now also pass the released episode count when saving (5.1-D). Their suites are green.
- Continue watching, the Player, resume and lock rules: unchanged code. Home's rail now shows the two new sample entries (5.1-N, §7).
- Unlock sheet / dialog and every "coming soon" toast: unchanged.

### Desktop web (≥ 768 px, proposed, 5.1-L)

- The same route under the shared top bar (My List shown as current).
- "My List" at 32 px with Edit on the right; the segmented control capped at 360 px.
- 2.5's `gridColumns`: 5 posters a row at 768 (136 px), 7 at 1440 (121 px, inside the 960 px column).
- Edit as on the phone; the edit bar sits at the bottom of the content column with its two buttons right-aligned at 180 px (not stretched across 960 px).
- Hover: `pressableOpacity` (0.85), as everywhere else.
- Tapping an in-progress card opens `/player/:id`, which on desktop is the Series page at the saved episode (existing 3.2 behaviour).

### Data plumbing

- **Saved list (5.1-A):** still `useSavesStore` (`onstar.savedSeries`), the one source of truth. Next to `savedIds` it now keeps `savedMeta: { [id]: { savedAt, seenReleasedCount? } }`. `toggle(id, releasedEpisodeCount?)` fills it; new actions `removeMany`, `restore`, `markSeen`. `savedIds` keeps its exact shape, so every existing reader and test is unchanged. **No new storage key.**
- **Stored list vs sample (5.1-N):** the store starts with the sample list (`src/data/mock-my-list.ts`). A list already stored on the device replaces it completely (custom `merge`), including saves from before 5.1 that have no meta (they sort last and can't show New EPs until opened from My List).
- **Progress:** My List reads Home's feed query (`useHomeFeed` → catalogue + Continue watching with this device's progress merged, 3.2 §1.4). No second merge, no new query, and the Player's saver already invalidates it. It refetches when the tab gets focus.
- **Status rules (5.1-B…F):** in `my-list.ts`, from the series (`status`, `releasedEpisodeCount`, `episodeCount`), the merged progress and `seenReleasedCount`.
- **Sample progress (5.1-N):** two records added to the shared sample in `mock-home.ts`: Bengaluru Roommates EP 10 watched to the end (10 of 12 out when saved → New EPs) and Ghar Wapsi EP 45 to the end (Finished).
- No new packages, no network calls.

### File map

| File | Purpose |
| --- | --- |
| `src/features/my-list/my-list.ts` (+ test) | **New.** Pure rules: status, bar, tap target (+ playable), ordering, card name, status line, selection (toggle, select all, prune, order), focus after removal, empty check, Escape |
| `src/features/my-list/use-my-list.ts` | **New.** The hook: saves store + Home feed, refetch on focus, Edit / selection / Remove / Undo (5 s, held while focused or hovered), announcements, focus, Android Back, Escape |
| `src/features/my-list/MyListScreen.tsx` (+ test) | **New.** The screen: header, segments, grid, empty state, History placeholder, edit bar, Undo toast |
| `src/features/my-list/MyListCard.tsx` | **New.** Grid card (poster, check, bar, title, status); link or checkbox; Space on web |
| `src/features/my-list/MyListSegments.tsx` | **New.** Saved \| History (`tablist` / `tab`) |
| `src/features/my-list/MyListEditBar.tsx` | **New.** Select all / Deselect all · Remove (N) |
| `src/features/my-list/MyListEmpty.tsx` | **New.** Empty state with Go to Home |
| `src/features/my-list/MyListUndoToast.tsx` | **New.** "N series removed · Undo" |
| `src/constants/my-list.ts` | **New.** `MY_LIST_COPY`, `MY_LIST_TIMING` (Undo 5 s), `MY_LIST_LAYOUT` |
| `src/types/my-list.ts` | **New.** `SavedSeriesMeta`, `MyListStatus`, `MyListTarget`, `MyListItem`, `MyListProgress`, `MyListTab` |
| `src/data/mock-my-list.ts` | **New.** First-run sample list (6 series) |
| `src/app/(tabs)/my-list.tsx` | The tab route: was the placeholder, now `MyListScreen` |
| `src/features/for-you/use-series-saves.ts` (+ test) | **Shared, extended:** `savedMeta`, `toggle(id, released?)`, `removeMany`, `restore`, `markSeen`, sample start, `merge`; `useSeriesSave(id, released?)` |
| `src/features/for-you/ActionRail.tsx`, `src/features/series/SeriesPhone.tsx`, `SeriesDesktop.tsx` | Pass `releasedEpisodeCount` to `useSeriesSave` (one line each) |
| `src/data/mock-home.ts` | Two sample Continue-watching records (5.1-N) |
| `src/features/home/home-feed.test.ts` | Rail length 6 → 8 (the two sample records) |
| `TASKS.md` | 5.1 entry |

## 3. Layout and accessibility

- **Phones (< 768 px):** 16 px gutters; 3 columns, 10 px apart, 16 px between rows (2.5's spacing); posters 107 × 190 at 375 px with 8 px corners; 3 px bar under the poster; title 13 px bold (1 line, ellipsis); status 12 px in secondary colour. Header 56 px with "My List" at 28 px; segmented control 44 px tall, 12 px corners, 1.5 px border. Safe area at the top (like Home); the tab bar handles the bottom. No horizontal scroll (375 / 375).
- **Themes:** `useTheme()` throughout. Secondary text measured `rgb(96, 100, 108)` = `#60646C` (light) and `rgb(176, 180, 186)` = `#B0B4BA` (dark). The selected segment and Remove are filled with the text colour (black in light, white in dark). The Undo toast uses the shared toast colours. Checked at 375 light and dark and 1440 light and dark.
- **Headings:** "My List" level 1; "Your list is empty" and "History" level 2 (the empty heading is a focus target, `tabIndex=-1`).
- **Names (one element per card):**
  - "The CEO's Secret Bride, episode 12 of 60. Resume."
  - "Monsoon Hearts, not started"
  - "Bengaluru Roommates, new episodes"
  - "Ghar Wapsi, finished"
  - In Edit mode the card is a `checkbox` with its checked state, and the action word is left out ("…, episode 12 of 60").
- **Buttons:** Edit "Edit My List" / "Done editing"; Remove "Remove 2 series" (shows "Remove (2)"); Undo "Undo, put 2 series back"; Go to Home.
- **Announcements:** one per action through the always-mounted live region: "2 series removed", "2 series put back". The visible toast text is hidden from screen readers so it isn't read twice.
- **Focus:** after Remove → the first card left; after removing everything → the empty heading; after Undo → the first card put back (retried up to 0.5 s, 3.3-K).
- **Not rushed:** Undo stays while it has focus or the pointer is on it; the 5 s start again when it leaves (§6).
- **Targets:** Edit 45 × 44, segments 170 × 44, edit bar buttons 44 tall (180 wide on desktop), Undo ≥ 44 × 44, cards 107 × 238. `pressableOpacity` everywhere.
- **Motion:** none added (no animation), so Reduce Motion has nothing to change.
- **Web keyboard:** Tab order header (Edit) → Saved → History → cards → edit bar → Undo. Enter opens a card (or toggles it in Edit); Space toggles in Edit; Escape leaves Edit mode.

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| **A** | Data source and order | **You chose:** the existing saves store; each save also records `savedAt` and `seenReleasedCount` (store migration-free: `savedIds` keeps its shape). Most recently saved first |
| **B** | `EP N / Total` | **You chose:** N = the resume episode (as Continue watching), Total = planned `episodeCount` |
| **C** | `Not started` | **You chose:** saved, with no progress (device or sample) |
| **D** | `New EPs` | **You chose:** ongoing, the viewer watched every episode they knew about to the end (`furthest = seen`, that episode finished) and `released > seen`. `seenReleasedCount` is set on save and again when opened from My List |
| **E** | `Finished` | **You chose:** completed series, last episode watched to the end (3.2-E's finished rule); bar full |
| **F** | Bar | **You chose:** furthest / planned total; 0 not started; 1 finished |
| **G** | Tap targets | **You chose:** in progress → `resumeHref` (Continue watching's path); not started → EP 1; New EPs → first new episode; finished → Series page; locked → Player's Unlock sheet; all `router.push` |
| **H** | Edit mode | **You chose:** Edit ↔ Done; checkmark on the poster; bar with Select all / Remove (N); no confirm, **Undo** toast for 5 s; no long-press; leaving / Back / Escape exit; removing only unsaves |
| **I** | Empty state | **You chose:** bookmark icon, "Your list is empty", "Tap the bookmark on any series to save it here.", **Go to Home**; Edit hidden; Edit ends when the last one goes |
| **J** | History tab | **You chose:** segmented control as drawn; History shows "Watch history is coming soon."; Edit hidden there |
| **K** | Guest | **You chose:** the same device list, no Sign-in wall |
| **L** | Desktop | **You chose:** same route under the top bar; 32 px title, Edit right; segments ≤ 360 px; `gridColumns` (up to 7); edit bar at the bottom of the column; `pressableOpacity` hover |
| **M** | Large lists | **You chose:** `FlatList` with `numColumns`, no limit |
| **N** | Sample data | **You chose:** a first-run sample list (6 series) in the saves store until the viewer saves or unsaves anything; two sample progress records added to the shared sample, so Home, Series and Player agree |
| O | Save time / seen count for callers | `useSeriesSave(id, released?)`: the second argument is optional, so old callers still work; For You, Player rail and the Series page pass it |
| P | Stored lists from before 5.1 | Kept as they are, with no meta: they sort after timed saves (in the order saved) and show New EPs only after being opened from My List |
| Q | Undo time | Held while Undo has focus or the pointer is on it (§6) |
| R | Edit mode after Remove | Stays on (nothing selected), unless the list is now empty |
| S | Space in Edit mode (web) | Wired on the card, the same way `PillButton` does for radios (react-native-web presses a checkbox on Enter only) |
| T | Desktop edit bar | Buttons right-aligned at 180 px instead of stretched across 960 px |
| U | Progress source | Home's feed query (`useHomeFeed`), not a new query, so the merge stays in one place and the Player's saver refreshes it |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **83 suites, 750 tests passed** (690 on `main`; **60 new**: 30 rules, 25 screen, 5 store). Run 4 times after the last change: all green each time |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors |
| `npx expo export -p web` | Builds; `dist/my-list.html` present |

Browser check (built-in browser; dev server on **8081** + video server on 8090). The pane was hidden for part of the check, so some steps used DOM `click()` / `focus()` and dispatched key events, and read results from the DOM.

| Check | Result |
| --- | --- |
| 375 px light, sample list | 6 cards in wireframe order: `EP 12 / 60`, `Not started`, `EP 24 / 70`, `EP 3 / 90`, `New EPs`, `Finished` (full bar). Posters 107 px, left edges 16 / 133 / 250. No horizontal scroll. Screenshot matches the wireframe |
| Tap CEO Bride (in progress) | `/player/ceo-secret-bride`, h1 "The CEO's Secret Bride · EP 12", playing (the sample 0:42 is past the 13.5 s reference clip, so 3.2-E starts from 0). Back → `/my-list` |
| Tap Monsoon Hearts / Bengaluru / Ghar Wapsi | `?ep=1` · `?ep=11` with the "EP 11 is locked" Unlock sheet · `/series/ghar-wapsi`. Back each time → `/my-list`; Bengaluru then reads "episode 10 of 40" |
| Edit → select 2 → Remove | Ticks on the posters; "Remove (2)"; after Remove: 4 cards, "2 series removed" in the live region, focus on "Badla: The Second Wife, episode 24 of 70", Undo toast above the bar (screenshot) |
| Undo | Card back in its place, "1 series put back", focus on it |
| Keyboard (dispatched keys) | Tab: Edit → Saved → History → first card. Space checks / unchecks; Enter checks; Escape leaves Edit (cards back to links) |
| Select all → Remove → empty | "Remove 5 series" → "Your list is empty" (h2, focused), Edit and the bar gone, "5 series removed" + Undo; **Go to Home** → `/home` |
| Unsave on the Series page | Ghar Wapsi bookmark `aria-pressed` true → false; back on My List it's gone |
| 375 dark | Dark tiles, white title, `#B0B4BA` status; Edit mode with ticks and the inverted Remove (screenshots) |
| 768 px | Top bar with My List current; 5 columns × 136 px; segments 360 px; edit bar full width at the bottom. Page `scrollWidth` 768 (the top bar is cramped, 3.1 §10 item 2, unchanged) |
| 1440 light and dark | 7 columns × 121 px in the 960 px column; edit bar buttons 180 × 44 at the right (after the fix, §6); dark screenshot |
| Desktop tap | `/series/ceo-secret-bride` (the desktop Player) |
| History tab | Placeholder; Edit and the edit bar hidden |
| Home | Continue watching now also shows Bengaluru Roommates `EP 10 / 40` and Ghar Wapsi `EP 45 / 45` (5.1-N) |
| Console | No errors on a clean load (one error seen earlier came from a live reload taken mid-edit, §6) |
| Storage | `onstar.watchProgress` put back exactly; `onstar.savedSeries` and `onstar.hasSeenOnboarding` removed again (neither was set before the check) |
| **Not checked** | iOS / Android devices and dev builds (Android Back, native focus moves, safe areas); **VoiceOver / TalkBack** (card and checkbox names, announcements, focus after Remove); real touch; real key presses with the pane visible (keys were dispatched); Safari / Firefox; 768 px dark |

**Tests cover:**
- **Rules:** every status (not started, in progress with resume ≠ furthest, finished incl. the last-2 s rule, New EPs and each reason it doesn't show); bar fraction incl. clamping; every tap target incl. locked New EPs and the open resume episode; progress mapping; ordering (newest first, untimed saves last, unknown ids skipped); the full sample list; status lines and card names; selection helpers; focus after removal; empty; Escape.
- **Screen:** header / segments / order / names; bars; 3 columns at 375 and 7 at 960; light and dark colours; guest; each tap (resume, EP 1, Series page, New EPs → seen), device progress over the sample; Edit (checkboxes, names, disabled Remove, select, count label, nothing opens, Remove + announcement + focus), Undo (order, meta, progress kept), Undo expiry and hold, Select all / Deselect all, Done, Android Back, leaving the tab; empty state (focus to heading, Go to Home), nothing saved; History; sync both ways with the shared store; ≥ 44 px targets.
- **Store:** save time and seen count, the optional hook argument, removeMany / restore, markSeen, stored list vs sample (`merge`).
- **2.2 / 3.1 / 3.2 / 3.3 / 3.5 suites:** all green; Home's feed test updated for the two sample records.

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| Edit mode could switch itself off right after Edit was pressed: the focus effect depended on the query's `refetch`, and a new function identity re-ran it, whose clean-up ends Edit mode | `refetch` read through a ref; the focus effect only depends on the stable `stopEditing`. Found by the desktop test |
| Space didn't toggle a card in Edit mode on web (react-native-web presses checkboxes on Enter only) | Space wired on the card in Edit mode, as `PillButton` does (5.1-S) |
| The Undo toast could disappear while someone was reaching it | Held while focused or hovered (5.1-Q) |
| Desktop edit bar buttons stretched to ~470 px each | Right-aligned at 180 px (5.1-T) |
| Tests: status text and bars are `aria-hidden` (the card carries the name), so default queries didn't see them | `includeHiddenElements` in the tests; checked / selected via RNTL's `toBeChecked` / `toBeSelected` |
| Tests: calling `screen.unmount()` inside a test left the next test with nothing rendered; a focus assertion that compared host instances ran Jest out of memory while printing the diff | Split into separate tests; focus asserted by test id / heading text |
| Flaky test (3 of the first 4 full runs): the Undo-expiry test used a 30 ms Undo time, which could run out before the test focused Undo on a busy machine | That test now uses fake timers (4 s still up, held 20 s while focused, gone 5 s after blur). 6 runs of the suite and 4 full runs green afterwards |
| Home's feed test expected 6 Continue-watching cards | 8 now (the two 5.1-N sample records); by design |
| Browser: one run ended on the Player after Undo, and one console error ("Platform is not defined") | Both from live reloads taken mid-edit (Edit state reset / an old bundle). Not reproducible on clean loads; rechecked from a fresh load |
| Browser: a check script went back twice (Back button + `history.back()`) and left the app | Check-script mistake; redone step by step |

## 7. Deviations from this brief (and why)

- **Sample statuses:** the grid shows `EP 12 / 60`, `Not started`, `EP 24 / 70`, `EP 3 / 90`, `New EPs`, `Finished` rather than the wireframe's `EP 72 / 80` / `EP 27 / 60`: those would need more sample progress (and more Home changes) for no extra rule coverage.
- **Home's Continue watching** now also shows the two sample records (Bengaluru Roommates EP 10 / 40, Ghar Wapsi EP 45 / 45). Continue watching doesn't hide finished series today (§10 item 4).
- **Sample New EPs is locked:** Bengaluru Roommates' first new episode (EP 11) is past its 6 free episodes, so the tap shows the Unlock sheet. That is the agreed locked path (5.1-G).
- **Edit mode stays on after Remove** unless the list is empty (5.1-R). **Undo is held** while focused or hovered (5.1-Q).
- **Desktop edit bar** buttons are right-aligned at 180 px (5.1-T).
- **Space on web** is wired on the card in Edit mode (5.1-S).
- **Shared changes:** `use-series-saves.ts` (`savedMeta`, new actions, sample start, `merge`, optional second argument of `useSeriesSave`), one line each in `ActionRail`, `SeriesPhone`, `SeriesDesktop`, two records in `mock-home.ts`, and Home's feed test count. `savedIds` and every old behaviour are unchanged; all suites green.
- `PENDING_FEATURE_COPY.myList` is no longer used by a route; left in place (its screen component and tests are shared).
- **Not committed**, as asked.

## 8. Supabase steps (manual)

Nothing has to run for 5.1 to work on sample data. When accounts store My List:

1. **Table:**
   ```sql
   create table if not exists public.saved_series (
     user_id uuid not null references auth.users (id) on delete cascade,
     series_id text not null,
     saved_at timestamptz not null default now(),
     last_seen_released_count integer,
     primary key (user_id, series_id)
   );
   alter table public.saved_series enable row level security;
   create policy "own saved rows: read"   on public.saved_series for select using (auth.uid() = user_id);
   create policy "own saved rows: insert" on public.saved_series for insert with check (auth.uid() = user_id);
   create policy "own saved rows: update" on public.saved_series for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
   create policy "own saved rows: delete" on public.saved_series for delete using (auth.uid() = user_id);
   create index if not exists saved_series_user_saved_at on public.saved_series (user_id, saved_at desc);
   ```
   Anonymous (guest) users are real `auth.users` rows (1.3), so the same policies cover them, and the list carries over when a guest links Google.
2. **New EPs:** insert with `last_seen_released_count = episodes released now` (a trigger can fill it from the catalogue). Opening a New-EPs series from My List updates it (`markSeen`).
3. **Switch-over:** keep `useSavesStore`'s API. `toggle` / `removeMany` / `restore` / `markSeen` become optimistic updates followed by `insert` / `delete` / `upsert` on `saved_series`; the store loads from `select series_id, saved_at, last_seen_released_count … order by saved_at desc` once a session exists. On first sign-in, upload the device list (`onstar.savedSeries`) once, then clear it. Drop the first-run sample (`MOCK_SAVED_SERIES`) at the same time.
4. **Account deletion (6.5):** `on delete cascade` removes the list ("Watch history and My List").
5. Still open from earlier: `watch_progress` + RPC (3.2 §8), `episode_unlocks` and the server-side lock rule (3.3 §8), episode details (3.5 §8), the 1.5 migration.

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `main` at `6580e64` (#10 = 3.5, squashed). `git switch main` → `git pull --ff-only` (already up to date) → `git switch -c feat/my-list` |
| This branch | **Not committed** (as asked). Working tree: 9 modified (incl. `TASKS.md`), 13 new files incl. this report. Nothing from the videos folder or `dist/` |
| When you say so | `git add -A` → `git commit -m "feat(my-list): My List (5.1) with statuses, resume, Edit / Undo and desktop grid"` → `git push -u origin feat/my-list` |
| Pull request | https://github.com/azonova-technologies/onstar-app/compare/main...feat/my-list → **Create pull request** → **Squash and merge** |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/my-list` |
| Still open | 1.5 docs PR (`docs/taste-picker-report`); merged remote branches (`feat/player`, `feat/genre-page`, `feat/series-page`, `feat/episodes-sheet`, `feat/up-next`) can be deleted |

## 10. Follow-up tasks

1. **5.2 History:** the History segment's view (one row per series, newest first, swipe to remove, Clear) from `onstar.watchProgress` / `watch_progress`; it replaces the placeholder in `MyListScreen`.
2. **Supabase `saved_series`** (§8) and moving the device list over on sign-in.
3. **5.3 Notifications:** "New episodes" / "Series complete" for saved series can reuse `myListStatus` and `last_seen_released_count`.
4. **Continue watching and finished series:** decide whether Home hides a series watched to its last episode (Ghar Wapsi shows `EP 45 / 45` today).
5. **Device checks:** iOS / Android (Android Back in Edit mode, focus after Remove, safe areas), **VoiceOver / TalkBack** (checkbox names and states, announcements, Undo reachability), real touch, real keys with the pane visible, Safari / Firefox, 768 px dark.
6. **Top bar at 768–870 px** (3.1 §10 item 2, still open).
7. Carry-overs from 3.5 §10: Settings 6.2 autoplay switch; real cliffhangers and thumbnails; payments / unlocking (a locked New-EPs episode could show a price); pre-existing `act()` warnings; `watch_progress`, R2 / HLS videos, catalogue API, 1.5 migration and docs PR.

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions |
| `npm start` / `npm run web` | Expo Go / web at `http://localhost:8081`; starts the local video server on 8090 too |
| `npm run videos` | The video server alone (`VIDEO_DIR` changes the folder) |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach every status:** open `/my-list` (the My List tab) on a device or browser that hasn't saved or unsaved anything yet: the sample list shows all of them.
- `EP 12 / 60` (CEO's Secret Bride), `EP 24 / 70`, `EP 3 / 90`: in progress, from the sample Continue watching.
- `Not started`: Monsoon Hearts.
- `New EPs`: Bengaluru Roommates (tap → EP 11, locked → Unlock sheet; afterwards it reads `EP 10 / 40`).
- `Finished`: Ghar Wapsi (tap → Series page).

To get the sample back, run `localStorage.removeItem('onstar.savedSeries')` in the browser console and reload. Your own watch progress (`onstar.watchProgress`) overrides the sample for a series. For example, watching Monsoon Hearts EP 1 for 2 s turns it into `EP 1 / 50`.

**Check manually:**
- Tap each status; Back returns to My List.
- Edit → tick a few → Remove → Undo; Select all → Remove → Go to Home.
- Save a series on For You or the Series page, then open My List (it's first); unsave it on its Series page and come back.
- Try dark mode and widths past 768 px.

---

## Summary

✅ **What was built**
- The My List tab (wireframe 5.1): a 3-column grid of saved series, each with its poster, bar, title and status (`EP 12 / 60`, `Not started`, `New EPs`, `Finished`), newest save first.
- Tapping a card continues the series: in progress resumes exactly as Continue watching does; Not started opens EP 1; New EPs opens the first new episode; Finished opens the Series page. A locked episode shows the Unlock sheet as before.
- Edit: select (or Select all), Remove with a 5-second Undo, Done / Back / Escape to leave. Removing only unsaves.
- Empty state with **Go to Home**. History tab placeholder until 5.2.
- One saved list everywhere: For You, the Player rail, the Series page and My List stay in sync.
- A desktop page under the top bar with up to 7 posters a row.
- Light and dark; full card names, checkbox states, one announcement per action, sensible focus, 44 px targets; Space / Enter / Escape on web.
- 60 new tests (750 total, 4 green runs); lint, typecheck and export clean. Browser-checked at 375 px light and dark, 768 px, and 1440 px light and dark.

⚠️ **Assumptions made**
- `EP N` is the resume episode; the bar is furthest / planned total.
- New EPs needs the last seen episode watched to the end; it clears once the series is opened from My List.
- Finished opens the Series page. Edit mode stays on after Remove.
- Undo waits while focused or hovered.
- A first-run sample list until you save or unsave anything. Two sample progress records also show on Home's Continue watching.
- Saves made before 5.1 sort last.

🔲 **Follow-up tasks**
- Your go-ahead to commit, push and open the `feat/my-list` PR.
- 5.2 History; Supabase `saved_series`; whether Continue watching should hide finished series.
- Device and screen-reader checks (iOS / Android, VoiceOver / TalkBack, touch, Safari / Firefox).
- Shared top bar at 768–870 px; carry-overs from 3.5.
