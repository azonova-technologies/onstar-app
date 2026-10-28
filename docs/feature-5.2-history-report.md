# Feature 5.2 — History: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-28
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/history`, cut from `main` at `410b8d9` (5.1 is squash-merged as #11). **Nothing committed or pushed yet**, as asked (§9)
**Status:** Built and verified on web: tests (4 full runs after the last change, all green), lint, typecheck, static export, and a browser check at 375 px in light and dark, 768 px, and 1440 px in light and dark. Runs over **sample data** (Home's sample Continue watching, now timed relative to app start) and the **local reference videos** (video server on 8090). Locked episodes still only show the existing Unlock sheet. Not run on iOS / Android devices or with VoiceOver / TalkBack (§5).

Decision letters restart at **A for 5.2**. Earlier decisions are written "5.1-H", "3.2-E" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **5.2 History** (PDF page 4) | Header **My List** with **Clear** on the right; segmented control Saved \| **History** (filled); rows with a 9:16 thumbnail, bold series title, `EP 12 · 2 h ago` / `EP 45 · Yesterday` / `EP 3 · 3 days ago` / `EP 60 · Finished`, a thin bar and ▶; full-width separators; bottom tabs. Notes: "One row per series, newest first, from watch history." · "Swipe a row left to remove it." |
| Wireframes 5.1 My List / 5.3 Notifications (same page) | Header, segments and empty-state pattern (5.1); 5.3 is next and can reuse the time formatting (§10) |
| Desktop pages 6–8 | Top bar and column language; no desktop History drawn, so the layout is proposed (5.2-K) |
| `docs/feature-5.1-my-list-report.md`, 3.5, 3.3, 3.2 reports, `TASKS.md` | `onstar.watchProgress` and its `updatedAt` (3.2 §1.4), the Continue-watching merge, 3.2-E finish / resume rules, 3.1-C / 3.2-F locks, 5.1's status / bar / target rules, `MyListUndoToast`, `useToast` live region, `focusWhenReady` (3.3-K), `pressableOpacity`, report format |
| Your answers to Q1–Q14 | All fourteen recommendations approved (§4, marked) |

## 2. What was built

### Behaviour (phones, < 768 px)

| Action | Result |
| --- | --- |
| Open **My List → History** (or `/my-list?tab=history`) | "My List" (level 1) and **Clear**; Saved \| History with History filled; one row per series, newest first |
| Row content | 56 × 100 thumbnail (themed tile until artwork) · title (bold, 1 line) · meta line · 3 px bar · ▶ |
| Meta line | `EP 12 · 2 h ago` · `EP 24 · Yesterday` · `EP 3 · 3 days ago` · `EP 10 · 19 Oct` · `EP 45 · Finished` (`EP N` = the resume episode) |
| Bar | Furthest episode ÷ planned total; full when Finished (same as My List cards) |
| Tap a row or ▶ (in progress) | `/player/:id` through Continue watching's `resumeHref`: the saved episode and second |
| Tap a row or ▶ (Finished) | The Series page |
| Back | Returns to History (`router.push`) |
| Swipe a row left | Past 88 px (or a quick flick): the row stays open on a red **Remove**. Past half the row: removed at once. Shorter: snaps back. One row open at a time |
| An open row closes when | Another row is swiped, the list scrolls, Escape (web), Android Back, the segment changes or the tab is left |
| Remove | Row gone, focus to the row below (else above, else the empty heading), "Removed from history" announced, toast "Removed from history · **Undo**" for 5 s (held while focused or hovered) |
| **Clear** | Every row gone, focus to the empty heading, "History cleared", toast with **Undo** |
| **Undo** | Rows back in place, "Put back", focus on the (first) row put back |
| Nothing left / nothing watched | "No watch history yet" (level 2), "Episodes you watch show up here.", **Go to Home**; Clear hidden |
| Watch a removed series again | It comes back on top ("Just now") |
| Switch to Saved | Edit appears, Clear goes; History's open row and Undo are dropped (the removal stands); the URL becomes `?tab=saved` |

### Unchanged

- **Saved** (5.1): same grid, statuses, Edit / Undo. Its suites are green; only the Undo toast now gets its text as props.
- **Progress, resume, locks:** the progress record isn't touched by Remove or Clear, so the Series page still resumes, unlocked episodes stay unlocked, and My List statuses don't change.
- **The Player and its saver:** unchanged code. A save now also clears that series' History marker, inside the store.
- **Unlock sheet / dialog** and every "coming soon" toast: unchanged.

### Changed on purpose (approved)

- **Home's Continue watching rail** (and its See all page) leaves out series removed from History (5.2-E).
- **Sample watch times** count back from app start instead of fixed dates (5.2-A). Home shows the same 7 series in the same order.

### Desktop web (≥ 768 px, proposed, 5.2-K)

- The same route under the shared top bar; 32 px "My List" title with Clear at the right of the column.
- A list of up to **720 px**, left-aligned under the segments (24 px gutter); 128 px rows with 64 × 114 thumbnails and 12 px inner padding.
- Hover: the row tints (`backgroundElement`) and a **×** Remove button appears before ▶ (also when focus is in the row). `pressableOpacity` as everywhere.
- A row tap opens `/player/:id`, which on desktop is the Series page at the saved episode (existing 3.2 behaviour).

### Data plumbing

- **One progress source (5.2-A):** History reads Home's feed query (`useHomeFeed`, the merge of sample + `onstar.watchProgress`, 3.2 §1.4), like My List (5.1-U). It doesn't add a merge or a query.
- **Removal marker (5.2-N):** `useWatchProgressStore` keeps `hidden: { [seriesId]: hiddenAt }` next to `records`. `hide(ids)` / `unhide(ids)` are new; `save` drops that series' marker. It's included in `partialize` under the same key. Data stored before 5.2 has no `hidden`, and persist's shallow merge keeps the `{}` default, so **no migration** (tested).
- **Entry points:** `watch-progress.ts` gets `getHistoryHidden`, `useHistoryHidden` (live), `hideFromHistory`, `unhideFromHistory`. It's still the only file that touches the store.
- **Home:** `fetchHomeFeed` adds `historyHidden` to the feed; `buildFixedRails` filters the rail with it. `continueWatching` itself stays complete, because My List and History need it.
- **Refresh:** Remove / Clear / Undo invalidate Home's feed and the collection queries, so the rail updates at once. History itself redraws straight from the live marker.
- **Rules:** History reuses 5.1's `progressFromItem`, `myListStatus`, `myListProgressFraction` and `myListTarget`, so Finished, the bar and the tap target follow exactly the same rules as My List.
- No new packages, no network calls. The swipe uses React Native's `PanResponder` + `Animated` (as `BottomSheet` does); gesture-handler and Reanimated stay unused.

### File map

| File | Purpose |
| --- | --- |
| `src/features/history/history.ts` (+ test) | **New.** Pure rules: relative time, row model, ordering, meta line, row name, focus after remove, swipe start / clamp / outcome, keys, `?tab` parsing |
| `src/features/history/use-history.ts` | **New.** The hook: feed + live markers, clock tick, one open row, Remove / Clear / Undo (5 s, held), announcements, focus, Android Back, Escape |
| `src/features/history/HistoryList.tsx` | **New.** Loading / error / `FlatList` (fixed row height) / empty state |
| `src/features/history/HistoryRow.tsx` | **New.** The row: swipe, red Remove, custom action, web × and Delete, ▶, click guard |
| `src/features/history/HistoryEmpty.tsx` | **New.** "No watch history yet" with Go to Home |
| `src/features/history/HistoryScreen.test.tsx` | **New.** Screen tests (through `MyListScreen`) |
| `src/components/icons/ClockIcon.tsx` | **New.** Empty-state icon |
| `src/constants/history.ts` | **New.** `HISTORY_COPY`, `HISTORY_TIMING`, `HISTORY_COLORS`, `HISTORY_LAYOUT` |
| `src/types/history.ts` | **New.** `HistoryItem`, `RelativeTime`, `SwipeOutcome`, `HistoryKeyAction` |
| `src/features/progress/watch-progress-store.test.ts` | **New.** Store and cross-screen tests |
| `src/features/my-list/MyListScreen.tsx` | **Shared:** `?tab` handling, Clear in the header, History list in place of the placeholder, Undo toast and live region per segment |
| `src/features/my-list/MyListUndoToast.tsx` | **Shared:** takes `message` / `undoLabel` instead of `count` |
| `src/constants/my-list.ts` | **Shared:** placeholder copy (`historyTitle`, `historyBody`) removed |
| `src/features/progress/watch-progress-store.ts`, `watch-progress.ts` | **Shared:** `hidden`, `hide`, `unhide`; four entry points |
| `src/types/progress.ts`, `src/types/home.ts` | **Shared:** `HistoryHiddenMap`; optional `HomeFeed.historyHidden` |
| `src/features/home/home-feed.ts` | **Shared:** feed carries `historyHidden`; the rail skips them |
| `src/data/mock-home.ts` | **Shared:** `sampleWatchedAt()`; the 7 sample times are relative |
| `src/features/home/home-feed.test.ts`, `use-home-feed.test.tsx` | Expect `historyHidden: {}` on the feed |
| `src/features/my-list/MyListScreen.test.tsx` | Router mock gets `useLocalSearchParams` / `setParams`; the placeholder test now checks the real History |
| `TASKS.md` | 5.2 entry; 5.1 marked merged |

## 3. Layout and accessibility

- **Phones (< 768 px):** rows run the full width with 16 px inside (the wireframe's full-width separators); 124 px rows; 56 × 100 thumbnails (8 px corners); 12 px between thumbnail and text; title 16 px bold, meta 13 px secondary, 3 px bar; ▶ in a 44 × 44 target. Header and segments as 5.1. Safe area at the top. No horizontal scroll (375 / 375).
- **Themes:** `useTheme()` throughout. Measured at 375 dark: row `rgb(0,0,0)`, title white, meta `rgb(176,180,186)` = `#B0B4BA`, separator `rgb(46,49,53)` = `#2E3135`. Light: meta `#60646C`. The swipe red `#D93036` with white text (4.6:1) is the same in both. Checked at 375 light and dark and 1440 light and dark.
- **Headings:** "My List" level 1; "No watch history yet" level 2 (focus target, `tabIndex=-1`).
- **Names (one element per row, role link):**
  - "The CEO's Secret Bride, episode 12, watched 2 hours ago. Resume."
  - "Badla: The Second Wife, episode 24, watched yesterday. Resume."
  - "Bengaluru Roommates, episode 10, watched on 19 October. Resume."
  - "Ghar Wapsi, episode 45, finished. Open series."
- **Custom action:** "Remove from history" on every row (VoiceOver Actions rotor, TalkBack actions menu). ▶ is hidden from screen readers and out of the Tab order (it repeats the row).
- **Buttons:** Clear "Clear watch history"; × and the red Remove "Remove *title* from history"; Undo "Undo, put it back in history" / "Undo, put your history back"; Go to Home.
- **Announcements:** one per action through the always-mounted live region: "Removed from history", "History cleared", "Put back". The toast text is hidden from screen readers so it isn't read twice.
- **Focus:** after Remove → the row below (else above); after Clear or the last Remove → the empty heading; after Undo → the (first) row put back (retried up to 0.5 s).
- **Targets:** Clear 44 tall, ▶ and × 44 × 44, red Remove 88 × 124, rows 124 / 128 tall, Undo ≥ 44 × 44.
- **Motion:** the swipe settles in 180 ms; with Reduce Motion (or before the OS answers) it snaps with no animation.
- **Web keyboard:** Tab order Clear → Saved → History → row → × → next row. Enter opens; Delete / Backspace remove the focused row; Escape closes an open row. The red Remove is only a Tab stop while revealed.

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| **A** | Data source and order | **You chose:** Home's feed query (one merged list, 5.1-U); newest `updatedAt` first, unknown times last; sample times relative to app start (2 h, 1 / 3 / 4 / 6 / 9 / 12 days), same order as before |
| **B** | Meta line | **You chose:** `EP N` = resume episode; < 1 min "Just now" (and future times) · < 60 min "N min ago" · < 24 h "N h ago" · previous calendar day "Yesterday" · 2–6 days "N days ago" · then "12 Oct" (+ year if not this year); hand-written English; spoken in full; refreshed on focus and every 60 s; "Finished" only under 5.1-E's rule |
| **C** | Bar | **You chose:** furthest ÷ planned total, full when finished (5.1-F) |
| **D** | Taps | **You chose:** row and ▶ do the same: 5.1-G's targets (resume / Series page for Finished); `router.push` |
| **E** | Swipe and Remove | **You chose:** `PanResponder` + `Animated`; 88 px reveal, half-row full swipe, one open row, closes on scroll; Remove only hides (marker), Home's rail skips it, progress / resume / locks / My List untouched; watching again brings it back; Undo 5 s held on focus / hover |
| **F** | Non-swipe alternatives | **You chose:** "Remove from history" custom action; web × on hover / focus; Delete / Backspace; Escape closes |
| **G** | Clear | **You chose:** no dialog, hides all rows, "History cleared · Undo"; hidden when empty |
| **H** | Empty state | **You chose:** clock icon, "No watch history yet", "Episodes you watch show up here.", Go to Home; focus to the heading |
| **I** | Header / switching | **You chose:** Edit on Saved, Clear on History; switching, leaving, Android Back close Edit / the open row and drop Undo |
| **J** | Segment state | **You chose:** `/my-list?tab=history` via `useLocalSearchParams`, `router.setParams` on switch; kept while the app runs |
| **K** | Desktop | **You chose:** ≤ 720 px list under the segments; 128 px rows, 64 × 114 thumbnails; hover tint; × before ▶ |
| **L** | Large histories | **You chose:** `FlatList`, fixed row height (`getItemLayout`), no limit |
| **M** | Guest | **You chose:** same device history, no Sign-in wall |
| **N** | Store | **You chose:** `hidden` map in the progress store, migration-free; a save clears it; Remove / Clear refresh Home's queries |
| O | Click after a swipe (web) | Presses within 350 ms of a swipe ending are ignored (§6) |
| P | Red layer at rest | Faded by the row's offset, so it's invisible at rest (§6) |
| Q | Flick | A quick left flick (≥ 0.5 px/ms) opens the row even short of 88 px |
| R | Sample "N days ago" | Placed on that calendar day, halfway between midnight and now's time of day, so 1 day is always "Yesterday" |
| S | `?tab` vs the viewer's pick | The pick wins until the URL's `tab` changes (a new deep link); `setParams` always writes `saved` / `history` (removing a param with `undefined` isn't documented) |
| T | Undo / live region | One toast and one live region, belonging to the visible segment |
| U | Focus after Remove | The row below, else the one above (rather than the first row, as 5.1 does for a multi-select) |
| V | Locked resume episode | Can't happen: the resume episode always counts as unlocked (3.1-C / 3.2-F), so History never opens on a locked episode. The Player's Unlock sheet still covers it if data ever disagrees |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **86 suites, 809 tests passed** (750 on `main`; **59 new**: 26 rules, 8 store, 25 screen). 4 full runs before the browser fixes and 4 after them: all green each time |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors |
| `npx expo export -p web` | Builds; `dist/my-list.html` present |

Browser check (built-in browser; dev server on **8081** + video server on 8090). The pane was hidden and scaled to half size, so drags moved rows half the distance and some screenshots were stale. Results were read from the DOM; some steps used DOM `click()` / `focus()` and dispatched key events.

| Check | Result |
| --- | --- |
| 375 light, `/my-list?tab=history` | 7 rows: `EP 12 · 2 h ago`, `EP 24 · Yesterday`, `EP 3 · 3 days ago`, `EP 36 · 4 days ago`, `EP 15 · 6 days ago`, `EP 10 · 19 Oct`, `EP 45 · Finished`; full names as §3; rows 375 × 124; Clear 44 tall; no horizontal scroll. Screenshot matches the wireframe |
| Mouse swipe | Row opens at −88 px with the red Remove (now a Tab stop); a second swipe closes the first row; Escape closes it (logged: open → closed → 0) |
| Remove (red button, ×, Delete) | Row gone, "Removed from history", focus on the next row, marker in `onstar.watchProgress` |
| Undo | Row back in place, "Put back", focus on it |
| × on web | Opacity 0 → 1 when the row has focus or the pointer; other rows stay hidden |
| Taps | Row → `/player/ceo-secret-bride`; ▶ on Ghar Wapsi → `/series/ghar-wapsi`; Back each time → `/my-list?tab=history` with History selected |
| Clear → Undo | "No watch history yet" (h2, focused), Clear hidden, "History cleared", Undo label "Undo, put your history back"; Undo → all 6 rows, "Put back" |
| Switching | Saved: `?tab=saved`, Edit shown, Clear hidden; Badla (removed from History) still reads "episode 24 of 70. Resume." on My List. History: `?tab=history`, Clear back |
| Home | Continue watching shows 6 cards, without the removed Badla |
| Watching again | After playing Saas vs Bahu, it's first in History with "Just now" / "1 min ago" |
| 375 dark | Colours as §3 (screenshot) |
| 768 | Top bar; rows 720 × 128 at the 24 px gutter; no horizontal scroll |
| 1440 light / dark | 720 px list inside the 960 px column, Clear at the column's right; hover tint `rgb(240,240,243)` with × (zoomed screenshot); dark screenshot |
| Desktop tap | `/series/ceo-secret-bride` (the desktop Player); Back → History |
| Console | No errors |
| Storage | localStorage was empty before; cleared again afterwards (`onstar.hasSeenOnboarding`, `onstar.watchProgress` and `onstar.savedSeries` removed) |
| **Not checked** | iOS / Android devices and dev builds (real touch swipe over a scrolling list, Android Back closing a row, native focus moves, safe areas); **VoiceOver / TalkBack** (row names, the custom action, announcements, focus after Remove / Clear); a full-swipe remove with a real pointer (the half-size pane can't drag past half a row; covered by unit tests); Reduce Motion on a device; real key presses with the pane visible; Safari / Firefox; 768 dark |

**Tests cover:**
- **Rules:** every relative-time boundary (59 s / 1 min / 59 min / 1 h / 23 h / 24 h, calendar "Yesterday" late at night and just after midnight, 6 vs 7 days, other year, future, broken); sample times; ordering (newest first, unknown last, removed skipped, device record on top); meta line, EP = resume episode; bar (furthest / total, full when finished, not quite finished); ongoing up-to-date isn't Finished; tap targets incl. finished and the never-locked resume episode; row names; focus after remove; swipe start / clamp / outcome incl. flick; keys; `?tab`.
- **Screen:** header (h1, Clear, no Edit), deep link, order, meta lines, names, custom action, bars, device progress, light and dark, phone and desktop sizes, ≥ 44 px; row and ▶ taps; remove via custom action and via the swipe button; announcement and focus; Undo (order, announcement, focus); Undo expiry and hold (fake timers); My List status kept; watching again; Clear + focus + Undo; last-row and nothing-watched empty states; Go to Home; switching segments (URL, Clear / Edit, Undo dropped); leaving the tab; the minute clock (fake timers).
- **Store:** hide / unhide, save clears the marker, no-op cases, stored shape under the same key, pre-5.2 data loads with no migration; Home's rail skips removed series; Series page keeps resume; remove-all / Undo on the rail.
- **Earlier suites:** all green; three shared tests updated (§2 file map).

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| Picking a segment snapped straight back to Saved: the screen recorded the new value as "seen", so the old URL value looked like a new deep link | Only the URL's own value is remembered; the pick wins until the URL changes (5.2-S). Found by the 5.1 suite |
| **Web:** a swipe that started on the row ended with a click, which opened the Player | Presses within 350 ms of a swipe ending are ignored (5.2-O). Found in the browser |
| Thin red lines showed under every row: the red layer behind it leaked through the hairline separator | The layer's opacity follows the row's offset, so it's invisible at rest (5.2-P) |
| **Web:** the hidden red Remove was a Tab stop on every row | `tabIndex` set as well as `focusable` (react-native-web ignores `focusable` on `Pressable`) |
| Tests: the old-format storage test was overwritten by `setState` writing storage | Old data written after resetting the store |
| Tests: one relative-time case was wrong (25 h before 00:30 is two calendar days back) and the minute-clock test was 1 tick short | Cases corrected; behaviour unchanged |
| Browser: scripted mouse events don't drive react-native-web's responder, and the half-size pane halves drag distances | Real tool drags used, with temporary gesture logs to read what happened (removed afterwards) |

## 7. Deviations from this brief (and why)

- **Swipe outside the brief's numbers:** a quick left flick opens a row even short of 88 px (5.2-Q); presses right after a swipe are ignored on web (5.2-O).
- **Focus after Remove** goes to the row below (else above), not the first row (5.2-U).
- **Locked episodes:** no History row can open a locked episode (5.2-V), so the browser check didn't show the Unlock sheet from History.
- **No swipe gesture test in Jest:** the swipe is tested through its pure rules, the revealed Remove button and the custom action; the gesture itself was checked in the browser.
- **Shared changes:** progress store + entry points, `HomeFeed.historyHidden` and the rail filter, the sample times, `MyListUndoToast` props, `MyListScreen` wiring, three test updates, placeholder copy removed. All other suites are unchanged and green.
- **Not committed**, as asked.

## 8. Supabase steps (manual)

Nothing has to run for 5.2 to work on sample data. When accounts store progress, this extends the open 3.2 §8 item (`watch_progress` + RPC):

1. **Column on `watch_progress`:**
   ```sql
   -- watch_progress (3.2 §8): one row per (user_id, series_id) with episode_number, position_seconds,
   -- duration_seconds, furthest_episode_number, updated_at.
   alter table public.watch_progress add column if not exists hidden_at timestamptz;
   create index if not exists watch_progress_user_history
     on public.watch_progress (user_id, updated_at desc)
     where hidden_at is null;
   ```
   RLS stays as 3.2 §8 (own rows only for select / insert / update / delete). Guests are anonymous `auth.users` rows, so the same policies cover them.
2. **Remove / Clear / Undo** are updates, not deletes, so resume and unlocks survive:
   ```sql
   update public.watch_progress set hidden_at = now() where user_id = auth.uid() and series_id = $1;         -- Remove
   update public.watch_progress set hidden_at = now() where user_id = auth.uid() and hidden_at is null;     -- Clear
   update public.watch_progress set hidden_at = null  where user_id = auth.uid() and series_id = any($1);   -- Undo
   ```
3. **Saving clears it:** the `upsert_watch_progress` RPC sets `hidden_at = null` on every save (the store's `save` does the same today).
4. **Reads:** History and Continue watching: `select … where hidden_at is null order by updated_at desc`. My List and the Series page keep reading every row.
5. **Switch-over:** keep `watch-progress.ts`'s API. `hideFromHistory` / `unhideFromHistory` become optimistic store updates followed by the updates above; `getHistoryHidden` comes from the same select. On first sign-in, upload `onstar.watchProgress` (records and markers) once, then clear it.
6. **Account deletion (6.5):** `on delete cascade` from `auth.users` removes the rows ("Watch history and My List").
7. Still open from earlier: `watch_progress` + RPC (3.2 §8), `saved_series` (5.1 §8), `episode_unlocks` and the server-side lock rule (3.3 §8), episode details (3.5 §8), the 1.5 migration.

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `main` at `410b8d9` (#11 = 5.1, squashed). `git switch -c feat/history` |
| This branch | **Not committed** (as asked). Working tree: 13 modified (incl. `TASKS.md`), 12 new files incl. this report. Nothing from the videos folder or `dist/` |
| When you say so | `git add -A` → `git commit -m "feat(history): History (5.2) with swipe to remove, Clear / Undo and desktop list"` → `git push -u origin feat/history` |
| Pull request | https://github.com/azonova-technologies/onstar-app/compare/main...feat/history → **Create pull request** → **Squash and merge** |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/history` |
| Still open | 1.5 docs PR (`docs/taste-picker-report`); merged remote branches (`feat/player`, `feat/genre-page`, `feat/series-page`, `feat/episodes-sheet`, `feat/up-next`, `feat/my-list`) can be deleted |

## 10. Follow-up tasks

1. **5.3 Notifications:** rows like "2 h ago" / "3 days ago" can reuse `relativeTime`; "New episodes" / "Series complete" can reuse 5.1's `myListStatus` and `last_seen_released_count`; it opens from the bell on Profile and each row deep-links (e.g. `/my-list?tab=history` is ready).
2. **Supabase:** `watch_progress.hidden_at` (§8) together with the 3.2 §8 table and RPC; `saved_series` (5.1 §8).
3. **Continue watching and finished series** (5.1 §10 item 4, still open): Home still shows Ghar Wapsi `EP 45 / 45`; viewers can now remove it from History, which also takes it off the rail.
4. **Device checks:** iOS / Android (real touch swipe in a scrolling list, Android Back closing a row, focus after Remove / Clear, Reduce Motion), **VoiceOver / TalkBack** (row names, the custom action, announcements), Safari / Firefox, 768 px dark, a full swipe with a real pointer.
5. **Top bar at 768–870 px** (3.1 §10 item 2, still open).
6. Carry-overs from 5.1 / 3.5: Settings 6.2 autoplay switch; real artwork and cliffhangers; payments / unlocking; pre-existing `act()` warnings; R2 / HLS videos, catalogue API, 1.5 migration and docs PR.

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions |
| `npm start` / `npm run web` | Expo Go / web at `http://localhost:8081`; starts the local video server on 8090 too |
| `npm run videos` | The video server alone (`VIDEO_DIR` changes the folder) |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach every row state:** open `/my-list?tab=history` (or My List → History) on a device or browser with no watch progress yet. The sample shows all of them, whatever the date:
- `EP 12 · 2 h ago` (The CEO's Secret Bride), `EP 24 · Yesterday` (Badla), `EP 3 · 3 days ago` (Reborn Queen), `EP 36 · 4 days ago`, `EP 15 · 6 days ago`: in progress, tap → resume.
- `EP 10 · <date 9 days ago>` (Bengaluru Roommates): the dated form.
- `EP 45 · Finished` (Ghar Wapsi): tap → Series page.
- `Just now` / `N min ago`: watch any series for a few seconds, then come back.
- Empty state: **Clear**.

To reset: run `localStorage.removeItem('onstar.watchProgress')` in the browser console and reload. That brings back every removed row and drops your own progress. On a device, clear the app's storage.

**Check manually:**
- Swipe a row left (Remove), swipe another (the first closes), swipe far (removed at once), then Undo.
- On the web: hover a row (×), Tab to a row and press Delete, press Escape on an open row.
- Clear → Undo; Clear → Go to Home.
- Remove a series, then open Home (gone from Continue watching) and My List → Saved (status unchanged).
- Try dark mode and widths past 768 px.

---

## Summary

✅ **What was built**
- My List's History segment (wireframe 5.2): one row per series, newest first, with thumbnail, title, `EP 12 · 2 h ago` / `Yesterday` / `3 days ago` / a date / `Finished`, and a series progress bar.
- Tapping a row or ▶ carries on where you stopped; a finished series opens its Series page. Back returns to History.
- Swipe left to reveal Remove (a long swipe removes at once), plus a "Remove from history" screen-reader action, a × on web hover / focus, and Delete / Backspace. **Clear** removes everything. Both have a 5-second Undo.
- Removing only hides the row and takes it off Home's Continue watching. Resume, unlocks and My List statuses stay; watching again brings it back.
- Empty state with **Go to Home**; `/my-list?tab=history` deep link; a desktop list up to 720 px.
- Light and dark; full row names, one announcement per action, sensible focus, 44 px targets, Reduce Motion respected.
- 59 new tests (809 total, 4 green runs after the last change); lint, typecheck and export clean. Browser-checked at 375 px light and dark, 768 px, and 1440 px light and dark.

⚠️ **Assumptions made**
- `EP N` is the resume episode; the bar is furthest / planned total.
- Relative times use local calendar days and English text; dates are shown as "12 Oct".
- A quick flick opens a row; presses right after a swipe are ignored on web.
- Focus after Remove goes to the row below.
- Sample watch times count back from app start.

🔲 **Follow-up tasks**
- Your go-ahead to commit, push and open the `feat/history` PR.
- 5.3 Notifications; Supabase `watch_progress.hidden_at` with the 3.2 table; whether Continue watching should hide finished series.
- Device and screen-reader checks (iOS / Android, VoiceOver / TalkBack, real touch, Safari / Firefox).
- Shared top bar at 768–870 px; carry-overs from 5.1 / 3.5.
