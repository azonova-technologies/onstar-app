# Feature 3.3 — Episodes sheet: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-27
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/episodes-sheet`, cut from `main` at `1c0f11e` (3.2 is squash-merged as #8; `main` and `origin/feat/player` have the same tree, so no rebase is needed). One commit, **pushed** to `origin/feat/episodes-sheet`; pull request still to open (§9)
**Status:** Built and verified on web: tests (3 runs), lint, typecheck, static export, and a browser check at 375 px in light and dark, 768 px and 1440 px. Runs over **sample data** and the **local reference videos** (video server on 8090). Locked episodes and "Auto-unlock" are drawn but never unlock anything (production-only). Not run on iOS / Android devices (§7).

Decision letters restart at **A for 3.3**. Earlier decisions are written "3.2-F", "3.1-C" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **3.3 Episodes sheet** (PDF page 3) | A white bottom sheet over the dimmed Player with a grab handle; **Episodes** + ×; `[Series title] · 60 episodes · Completed`; chips **1–30 · 31–60**; 6-column keys with **12 filled** and 13+ greyed with a lock; a divider and **Auto-unlock next episodes with coins** with a (ticked) box. Notes: "Current episode filled; locked ones show a lock." · "Tap a locked episode → Unlock sheet." (replaced by the brief: toast only, §7) |
| Wireframes 3.2 / 3.5 (page 3, context only) | The Player the sheet opens over (rail **Episodes** button); Up next stays for 3.5 |
| Desktop Series page (**PDF page 8**) | The inline grid: 10 per row, 12 filled, 13+ grey with a lock. Already drawn by the same `EpisodeGrid`, so it matches the sheet with no visual change |
| `docs/feature-3.2-player-report.md` | `PhonePlayer` / `PlayerPage` / `ActionRail`, `goTo` (the swipe path: `router.setParams`, announcement, saver flush), `startSecondsFor` + resume clamp, the `UnlockSheet` modal shell (focus in / back, web without animation 3.2-N, toast inside 3.2-O), `suspended` pausing, 3.2-D (Episodes was "coming soon"), §10 follow-ups |
| `docs/feature-3.1-series-page-report.md` | `EpisodeGrid` (chips as radios, `episodeRanges` / `rangeIndexFor`, key names, 44 px targets), the lock rule (3.1-C), released episodes only (3.1-W), `aria-disabled` blocks presses (3.1-AB) |
| `docs/feature-2.2-for-you-report.md` | The rail, `ForYouFeedList` pager, `pressableOpacity`, `useTheme()` conventions |
| react-native-web 0.21 `Modal` (via 3.2) | `role="dialog"`, `aria-modal`, focus trap, Escape and focus back to the trigger come for free |
| Your answers to Q1–Q9 | All nine recommendations approved (§4, marked) |

## 2. What was built

### Behaviour (phones, < 768 px)

| Action | Result |
| --- | --- |
| Rail **Episodes** | Opens the sheet (replaces 3.2-D's "Episodes list is coming soon"); focus moves to the **Episodes** heading. The video pauses (3.3-A) |
| Subtitle | `The CEO’s Secret Bride · 60 episodes · Completed`; ongoing: `Monsoon Hearts · 20 of 50 released · Ongoing` (3.3-D) |
| Range chip | Switches the 30 visible keys. When the sheet opens, the chip holding the current episode is picked |
| Tap an **open** episode | Sheet closes; the Player jumps there through 3.2's swipe path: `?ep=N` by `router.setParams` (no new Back step), "Episode 9 of 60" in the live region, the old episode's position saved. Starts at the saved second when it is the saved episode, else from 0 (3.2 rules, incl. the quick-swipe guard and resume clamp). Focus goes to the new page's **Episodes** button |
| Tap the **current** episode | Sheet closes; playback carries on (resumes if it was playing; stays paused if it was paused) |
| Tap a **locked** episode | **Only** the toast "Subscription feature is coming soon" (3 s). The sheet stays open, the Player stays, nothing unlocks, no Unlock sheet |
| Tap **Auto-unlock** (row or box) | The same toast; the box stays unchecked (3.3-C) |
| ×, backdrop tap, Escape (web), Android back, swipe down > 80 px | Close; focus returns to the rail's **Episodes** button |
| Web keyboard shortcuts (Space, ← / →, ↑ / ↓) | Off while the sheet is open (as with the Unlock sheet) |

### Unchanged from 3.2

- Swiping onto a locked episode, an episode ending before a locked one, and a locked `?ep=` by URL still show the locked page and the **Unlock sheet** (whose buttons only toast). Tested again (§5).
- Progress saving (5 s saver, pause / seek / change / end / leave), resume, `afterEpisodeEnd`, Home's Continue watching.
- Desktop (≥ 768 px) `/player` still redirects to the Series page, so the sheet is phone-only.

### Desktop web (≥ 768 px, page 8)

No sheet. The inline grid is the same `EpisodeGrid`: filled current key (`aria-current`), grey keys with the lock. **Locked keys keep 3.2-C's Unlock dialog** (3.3-B). The only change is a test id on the lock so tests can check it.

### Data plumbing

- **No new data:** the sheet reads `SeriesDetail` from the Player's existing `useSeriesDetail` query (`episodes` with `isLocked`, `progress`, the series). The lock rule is unchanged (unlocked-through = furthest reached, 3.2-F / 3.1-C).
- **Pure rules** (`src/features/player/episodes-sheet.ts`):
  - `episodesSheetSubtitle(series)`: completed vs ongoing copy.
  - `episodeKeyAction(episode, current)` → `locked` / `current` / `open`. `locked` always wins, so even a locked current episode can't navigate.
- `playerShortcutsOn({ isWeb, isVisible, modalOpen })` in `phone-player.ts`: the shortcut rule, testable in Jest (which runs as iOS).
- No new packages, no new storage keys, no network calls. No component imports mock data.

### File map

| File | Purpose |
| --- | --- |
| `src/features/player/EpisodesSheet.tsx` (+ test) | **New.** The sheet: header, subtitle, scrolling grid, Auto-unlock row |
| `src/features/player/BottomSheet.tsx` | **New, shared.** Modal shell taken out of `UnlockSheet`: backdrop, panel, handle, swipe-down (`isSheetDismissDrag`), focus to the heading on open and to a target on close (with a short retry), iOS modal flag, toast inside, no animation on web / Reduce Motion. Also `SheetCloseButton` (×) |
| `src/features/player/UnlockSheet.tsx` | **Shared, refactored:** same look, copy, test ids and behaviour, now on `BottomSheet`; still exports `isSheetDismissDrag`. Its 7 tests pass unchanged |
| `src/features/player/episodes-sheet.ts` (+ test) | **New.** Subtitle and key-action rules |
| `src/features/player/PhonePlayer.tsx` | Opens the sheet from the rail; `selectEpisode`; `modalOpen` pauses the video, turns shortcuts off and silences the page's live region |
| `src/features/player/PlayerPage.tsx`, `src/features/for-you/ActionRail.tsx` | **Shared:** a ref (and test id `episodes-button`) on the rail's Episodes button for focus return. For You is unchanged |
| `src/features/player/phone-player.ts` | `playerShortcutsOn` |
| `src/features/series/EpisodeGrid.tsx` | **Shared, extended:** `showHeader` (default on; the sheet turns it off, 3.3-H); test id on the lock |
| `src/constants/player.ts` | `SHEET_COPY`, `EPISODES_SHEET_COPY`, sheet layout values; `episodesSoon` and `UNLOCK_COPY.sheetHandle` removed (moved to `SHEET_COPY`) |
| `src/features/player/PlayerScreen.test.tsx`, `src/features/series/SeriesScreen.test.tsx` | 14 new Player tests; the old "Episodes … coming soon" check removed; desktop keys checked for the lock |
| `TASKS.md` | 3.3 entry |

## 3. Layout and accessibility

- **Phones (< 768 px):** sheet from the bottom over the dimmed Player (55 % black backdrop), 20 px top corners, grab handle. Side padding 16 px; header **Episodes** (20 px, level 2) + × (44 × 44); subtitle; chips; keys; divider; Auto-unlock row. Measured at 375 × 812: panel 375 × 515 px from y = 297, no horizontal scroll (375 / 375).
- **Key math at 375 px:** (375 − 2 × 16 − 5 × 8) / 6 = 50.5 → **50 × 44 px** keys (measured 50 × 44 in the browser). The grid follows the measured width, so narrower phones still fit: 6 keys stay ≥ 44 px down to 336 px wide.
- **Height:** at most 85 % of the screen. Beyond that the keys scroll inside the sheet and the Auto-unlock row stays at the bottom (small phones; not needed at 812 px).
- **Themes:** follows `useTheme()` like the Unlock sheet. Light: white panel, black current key with white number, `#F0F0F3` locked keys. Dark: black panel, white current key with black number, `#212225` locked keys. Checked both at 375 px.
- **Dialog:** `role="dialog"` + `aria-modal="true"`, named "Episodes" (web via `Modal`; iOS / Android on the panel), `accessibilityViewIsModal` on the wrapper (iOS), focus trapped on web.
- **Focus:** on open → the "Episodes" heading (`tabIndex=-1`). On close → the rail's Episodes button. After a jump the button is on the new page, which may not be drawn yet, so the move is retried for up to 0.5 s.
- **Names:**
  - Keys: "Episode 12, now playing" (`aria-current="true"` on web, `accessibilityState.selected`), "Episode 13, locked", "Episode 7".
  - Chips: `radio`s in a `radiogroup` "Episode range" (as 3.1).
  - Auto-unlock: `role="checkbox"`, `aria-checked="false"`, "Auto-unlock next episodes with coins". Not `aria-disabled`, so the toast can show (3.1-AB).
  - ×: "Close".
- **Announcements:** while the sheet is open only its own live region speaks (the page's goes quiet, 3.2-O); the toast is drawn inside the modal. After a jump, "Episode 9 of 60" is read once by the page's region.
- **Reduce Motion:** no slide (`animationType="none"`); web never animates (3.2-N). Native without Reduce Motion: slide.
- **Targets:** keys 50 × 44, ×, chips and the Auto-unlock row (60 px tall) ≥ 44 px; hover 0.85 / press 0.7 via `pressableOpacity`.
- **Gestures:** swipe-down > 80 px closes (shared rule). A tap on a key never starts a drag (> 8 px needed).

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| **A** | Video while the sheet is open | **You chose:** pause; on close, resume only if it was playing (the Unlock sheet's `suspended` path). Also means an episode can't end, and autoplay can't run, behind the sheet |
| **B** | Desktop locked keys | **You chose:** keep 3.2-C's Unlock dialog (its buttons already toast) |
| **C** | Auto-unlock checkbox | **You chose:** drawn **unchecked**; a tap only toasts; the state never changes. Not disabled (React Native would block the toast, 3.1-AB). The wireframe draws it ticked (§7) |
| **D** | Subtitle for ongoing series | **You chose:** `Monsoon Hearts · 20 of 50 released · Ongoing`; completed: `[Title] · 60 episodes · Completed` |
| **E** | Web shortcut to open the sheet | **You chose:** none; the rail button is reachable with Tab |
| **F** | Git starting point | **You chose:** `main` at `1c0f11e` (3.2 merged as #8) |
| **G** | Phone Series page (3.1) current key | **You chose:** stays unfilled (3.1-L); only the sheet and desktop fill it |
| **H** | "EP 1–4 free" in the sheet | **You chose:** left out; `EpisodeGrid` gained `showHeader` so the sheet draws its own header |
| **I** | Sheet shell | **You chose:** a shared `BottomSheet` taken out of `UnlockSheet`; both sheets use it |
| J | Locked key | Toast only (brief). `episodeKeyAction` puts `locked` first, so no path from the sheet navigates to or unlocks a locked episode |
| K | Focus after a jump | Back to the **Episodes** button on the page now showing (the old one is gone), retried up to 0.5 s while the pager draws it |
| L | Height | ≤ 85 % of the screen; the grid scrolls inside, the Auto-unlock row stays pinned |
| M | Grid width | Measured (`onLayout`), starting from the window width minus padding, so the first frame is already right |
| N | Default chip | Picked fresh on every open (the sheet's content is rebuilt each time it opens) |
| O | One live region | `modalOpen` (Unlock or Episodes) silences the page's region; the toast lives inside the modal (3.2-O extended) |
| P | Shortcuts | `playerShortcutsOn`: web, screen visible and no sheet open |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **78 suites, 632 tests passed** (603 on `main`; **29 new**: 10 sheet, 5 rules, 14 Player). Run 3 times: all green each time. No new warnings in the player and series suites |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors |
| `npx expo export -p web` | `dist/player/` and `dist/series/`: 16 pages each (+ `[id].html`), only the "Loading series" shell, no `<video>` |

Browser check (built-in browser; dev server on **8081** + video server on 8090). The pane was hidden during the check, so coordinate clicks didn't land: the steps were driven with DOM `click()` / `focus()` (which react-native-web treats as presses) and read with the DOM. The dark-mode screenshot was taken while the pane was drawing.

| Check | Result |
| --- | --- |
| 375 px light, `/player/ceo-secret-bride?ep=12` | Rail Episodes → `role="dialog"`, `aria-modal="true"`, name "Episodes"; focus on the heading; white panel 375 × 515; subtitle "The CEO’s Secret Bride · 60 episodes · Completed"; chips `1–30` (checked) / `31–60`; keys 50 × 44; "Episode 12, now playing" black with `aria-current="true"`; "Episode 13, locked" `#F0F0F3` with the lock; Auto-unlock `aria-checked="false"`, 60 px tall. No horizontal scroll |
| Locked key 13 | Toast "Subscription feature is coming soon" in the sheet's live region and bubble; sheet still open; URL still `?ep=12`; h1 still EP 12; no Unlock sheet |
| Auto-unlock | Toast; still `aria-checked="false"`; sheet open |
| Range chip | `31–60` → checked, keys 31–60; back to `1–30` |
| Escape | Closed; focus on "Episodes of The CEO’s Secret Bride" |
| Pause / resume (EP 2) | Playing → open: paused → tap "Episode 2, now playing": sheet closed, playing again, focus on the rail button |
| Jump EP 2 → EP 9 (7 pages) | Sheet closed; `?ep=9`; history length unchanged; h1 EP 9; live region "Episode 9 of 60" (one region); EP 9 playing from 0 (1.8 s after 2.5 s); EP 2 saved at 2.82 s (furthest 12 kept); focus on the new page's Episodes button |
| 375 px dark, Monsoon Hearts EP 4 | Dark panel, white heading, subtitle "Monsoon Hearts · 20 of 50 released · Ongoing", one chip `1–20`, 20 keys (released only), EP 4 white with black number, EP 5–20 `#212225` with locks; no horizontal scroll (screenshot taken) |
| 1440 px | `/player/...?ep=5` → `/series/...?ep=5`; no sheet; "Episode 5, now playing" black with `aria-current`; "Episode 13, locked" grey with the lock (same look as the sheet). No horizontal scroll |
| 768 px | Redirect as above, no sheet. The page scrolls sideways by 72 px: the shared top bar (3.1 §10 item 2, unchanged, out of scope) |
| Console | No errors |
| **Not checked** | iOS / Android devices and dev builds (slide animation, `accessibilityViewIsModal`, Android back, safe-area bottom padding, scrolling the grid on a small phone vs swipe-down); VoiceOver / TalkBack (focus to the heading and back, checkbox reading, live regions); **real touch swipe-down** (the pane gives mouse only, and was hidden); real mouse clicks (DOM clicks were used); Safari / Firefox |

**Tests cover:**
- **Sheet:** named modal, heading level 2, ×, subtitle, no second heading or free label, chips as radios with default and switching, key states (filled + selected, grey + lock + "locked", outlined), 6 × 50 px fit at 375, keys report the episode, Auto-unlock toast with no state change, ×, backdrop, Escape / Android back, focus to the heading and back (incl. waiting for a target that isn't drawn yet), Reduce Motion vs slide, toast inside, closed renders nothing.
- **Rules:** subtitle (completed / ongoing), key action (locked first, current, open), shortcut rule.
- **Player:** opens from the rail (dialog, focus, paused, one live region, no Unlock sheet); keys and default range; locked key → toast only (no Unlock sheet, no `setParams`, no progress written, still locked after a refetch); Auto-unlock; open key → closes, `setParams`, h1, announcement, saves the old episode, plays from 0, focus back; saved episode resumes at its second; current key → closes and plays on; stays paused if paused; all three close paths + focus return; default range 31–60 at EP 35; Reduce Motion; an episode ending before a locked one still opens the Unlock sheet.
- **Desktop:** locked keys carry the lock; now-playing key selected; locked key still opens the Unlock dialog.
- **3.2 / 3.1 / 2.2 suites:** all green, Unlock sheet tests unchanged.

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| Keys came out 113 px wide in Jest (its default window is 750 px) | The sheet measures its grid width (`onLayout`), starting from the window estimate (decision M). Better on real phones too |
| Jest's `FlatList` only draws the pages near the one it opened on, whatever the scroll events say, so a test couldn't land on a page 4+ away | Jump tests use the next page (already drawn); the long jump (2 → 9) was checked in the browser. The pager itself is 3.2's, unchanged |
| Episode jump: the focus target (the new page's rail button) may not exist yet when the sheet closes | `BottomSheet` retries the focus move for up to 0.5 s (decision K). Tested |
| A focus test re-mounted the sheet (the tree around it changed), clearing its timer | Test-only: a small wrapper keeps the sheet in place |
| Browser: EP 12 ended mid-check (it was at 12.9 of 13.5 s) and opened the Unlock sheet | Expected 3.2 behaviour. Re-run on EP 2, whose next episode is open |
| Browser: a DOM `click()` reached the rail button behind the open Unlock sheet | Test-method artifact: a real tap hits the backdrop, and keyboard focus is trapped in the dialog. No code change |
| Prettier (no project config) re-wrapped `EpisodeGrid.tsx` at 80 columns | Reverted; the edit was applied without reformatting |

## 7. Deviations from this brief (and why)

- **Wireframe note "Tap a locked episode → Unlock sheet"** is replaced by the brief: toast only (decision J). 3.1 / 3.2's plan to reuse `UnlockSheet` for the sheet's locked keys is dropped.
- **Auto-unlock box drawn unchecked**; the wireframe shows it ticked (decision C, your choice).
- **Shared changes:** `BottomSheet` (new), `UnlockSheet` (refactored onto it), `EpisodeGrid` (`showHeader`, lock test id), `ActionRail` / `PlayerPage` (Episodes button ref + test id), `constants/player.ts` (copy moved / removed), `SeriesScreen.test.tsx` (lock check). Home, For You, Series and Player suites are green.
- **Extra files:** `BottomSheet.tsx`, `episodes-sheet.ts` (+ test).
- **Focus after a jump** goes to the new page's Episodes button (the brief names the button for close paths only).
- **One commit** for the feature, the report and `TASKS.md`.
- **Native devices:** not run by Claude (§5).

## 8. Supabase steps (manual)

**Nothing to run for 3.3:** the sheet reads the existing `series-detail` data and writes nothing; locked keys and Auto-unlock only show the toast. When payments are built:

1. **Unlocks** (3.1 §8 step 3, 3.2 §8 step 4): `episode_unlocks (user_id, series_id, episode_number, source, created_at)`, inserted **only** by a server-side function after a coin spend or a VIP check. The sheet's locked key would then open the real Unlock flow (or spend directly), never unlock from the client.
2. **Auto-unlock preference:** a per-user (or per-user-per-series) setting, e.g. `profiles.auto_unlock_with_coins boolean not null default false`, or `series_preferences (user_id, series_id, auto_unlock boolean)`. RLS: own rows; update from the client is fine (it's a preference), but the **spending** must happen server-side.
3. **Auto-unlock flow:** at the end of an episode whose next one is locked (`afterEpisodeEnd` → `locked`), call an RPC such as `unlock_next_episode(series_id, episode)` that checks the preference, balance and price, spends coins, inserts the unlock and returns the new state in one transaction. On failure (no coins) fall back to the Unlock sheet.
4. **Lock rule server-side:** `series_detail` computes `is_locked` from `free_episodes`, unlocks and VIP, not from `furthest_episode_number` (3.2 §8 step 4).
5. Still open: `watch_progress` + RPC (3.2 §8), and the 1.5 migration `supabase/migrations/20261021000000_profile_taste_preferences.sql`.

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `main` at `1c0f11e` (#8 = 3.2, squashed; same tree as `origin/feat/player`). `git switch main` → `git pull` → `git switch -c feat/episodes-sheet` |
| This branch | One commit, `feat(player): Episodes sheet (3.3) with range chips, locked keys and shared bottom sheet`, **pushed** to `origin/feat/episodes-sheet`. Nothing from the videos folder or `dist/` is included |
| Pull request | https://github.com/azonova-technologies/onstar-app/compare/main...feat/episodes-sheet → **Create pull request** → **Squash and merge** |
| Rebase | Not needed (base is `main`) |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/episodes-sheet` |
| Still open | 1.5 docs PR: https://github.com/azonova-technologies/onstar-app/compare/main...docs/taste-picker-report. Remote branches `feat/player`, `feat/genre-page` and `feat/series-page` are merged and can be deleted |

## 10. Follow-up tasks

1. **3.5 Up next:** a 5 s countdown in `afterEpisodeEnd`'s `advance` branch (both layouts); "You finished it" + 3 similar series in the `stop` branch.
2. **Settings 6.2:** "Autoplay next episode" behind `useAutoplayNextSetting()`; the ⋯ menu's "Autoplay settings" opens it.
3. **Payments / Unlock:** real coin spend and VIP behind the Unlock sheet's buttons; the Episodes sheet's locked keys and the **Auto-unlock** box wired to them (§8); `episode_unlocks`; lock rule server-side.
4. **Supabase `watch_progress`** (3.2 §8): replace the bodies in `watch-progress.ts`.
5. **R2 / HLS:** real episode URLs and lengths in `src/lib/video-source.ts`.
6. **Device checks:** iOS / Android (sheet slide, Android back, safe areas, grid scroll vs swipe-down on small phones, swipe feel), VoiceOver / TalkBack (sheet focus and return, checkbox, announcements), Safari / Firefox, real touch swipe-down, LAN video server.
7. **Top bar at 768–870 px** (3.1 §10 item 2, still open; 72 px sideways scroll at 768).
8. **Test noise:** the pre-existing `act()` warnings in SignIn, TastePicker and `VirtualizedList` (none new from 3.3).
9. Carry-overs: 3.2 (full screen in a normal Chrome window), 3.1 (catalogue API, real posters), 2.2 (feed API, likes table), 1.5 (migration, docs PR).

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions |
| `npm start` / `npm run web` | Expo Go / web at `http://localhost:8081`; starts the local video server on 8090 too |
| `npm run videos` | The video server alone (`VIDEO_DIR` changes the folder) |
| `.env.local` | `EXPO_PUBLIC_VIDEO_BASE_URL=http://<PC LAN IP>:8090` for phones (see 3.2 §11) |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach the screen:** at phone width open `/player/ceo-secret-bride?ep=12` (sample viewer at EP 12, 13+ locked) or `/player/monsoon-hearts?ep=4` (ongoing, 5+ locked), then tap **Episodes** on the right.

**Check manually:**
- Tap a locked key (toast only) and the Auto-unlock row (toast, stays unticked).
- Switch chips; tap the current key (closes, keeps playing); tap another open key (jumps, URL changes, Back still leaves the Player).
- Close with ×, a tap above the sheet, Escape, swipe down (phone) or Android back.
- Try dark mode and "reduce motion"; resize past 768 px (Series page, keys look the same).

---

## Summary

✅ **What was built**
- The Episodes sheet (3.3) on the phone Player, opened from the rail. It has the "Episodes" heading, ×, a series subtitle (completed / ongoing), range chips, 6-column keys and the Auto-unlock row.
- Key looks: the current key filled, locked ones grey with a lock, open ones outlined; the same `EpisodeGrid` as the Series page.
- Key behaviour: an open key jumps through 3.2's swipe path (URL, announcement, progress rules, resume second). The current key just closes. Locked keys and Auto-unlock only show "Subscription feature is coming soon".
- The video pauses while the sheet is open and resumes if it was playing; shortcuts are off and only the sheet speaks.
- A shared, accessible `BottomSheet` taken out of the Unlock sheet (which is unchanged on screen and in its tests).
- Desktop page 8 unchanged: same key look, locked keys still open the Unlock dialog.
- 29 new tests (632 total, 3 green runs); lint, typecheck and web export clean; browser-checked at 375 px light / dark, 768 and 1440 px.

⚠️ **Assumptions made**
- A locked key never opens the Unlock sheet from here (the wireframe note says it would; the brief says toast only).
- Auto-unlock is drawn unchecked (the wireframe shows it ticked).
- Ongoing subtitle: "20 of 50 released · Ongoing".
- The phone Series page keeps its unfilled current key; the sheet has no "EP 1–4 free" label.
- After a jump, focus goes to the new page's Episodes button.
- The sheet is at most 85 % of the screen; the keys scroll inside it beyond that.

🔲 **Follow-up tasks**
- Open and squash-merge the `feat/episodes-sheet` PR; merge the 1.5 docs PR; run the 1.5 migration.
- 3.5 Up next, Settings autoplay toggle, payments / Unlock / Auto-unlock (§8).
- Supabase `watch_progress`, R2 / HLS videos.
- Device checks (iOS / Android, VoiceOver / TalkBack, touch swipe-down, Safari / Firefox).
- Shared top bar at 768–870 px; pre-existing test warnings.
