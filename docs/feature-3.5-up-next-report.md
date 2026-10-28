# Feature 3.5 — Up next: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-28
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/up-next`, cut from `main` at `fe0b67b` (3.3 is squash-merged as #9). **Nothing committed or pushed yet**, as asked (§9)
**Status:** Built and verified on web: tests (4 full runs, all green), lint, typecheck, static export, and a browser check at 375 px in light and dark, 768 px and 1440 px (light and dark). Runs over **sample data** and the **local reference videos** (video server on 8090). Locked episodes still only toast. Not run on iOS / Android devices or with VoiceOver / TalkBack (§5).

Decision letters restart at **A for 3.5**. Earlier decisions are written "3.3-C", "3.2-F" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **3.5 Up next** (PDF page 3) | The finished episode's last frame, dimmed (`EP 12 · LAST FRAME`); `UP NEXT · PLAYING IN 5`; a white card with a 9:16 thumbnail, **EP 13** and `[Episode cliffhanger line]`; **Play now** (filled white) and **Cancel** (outlined). Notes: "5-second countdown, then auto-plays." · "Last episode → 'You finished it' + 3 similar series." |
| Wireframes 3.2 / 3.3 (page 3, context) | The Player the overlay sits on (top bar, rail, Next line); the bottom-sheet look |
| Desktop Series page (**PDF page 8**) | The 9:16 video panel (340 px), `‹ EP 11` / `EP 13 ›`, keyboard hint, "More like this". No Up next state is drawn; the layout inside the panel is proposed (3.5-C) |
| `docs/feature-3.3-episodes-sheet-report.md` | `BottomSheet` focus handling (incl. the 0.5 s retry, 3.3-K), `modalOpen` pausing, `playerShortcutsOn`, §10 item 1 (3.5 belongs in `afterEpisodeEnd`) |
| `docs/feature-3.2-player-report.md` | `afterEpisodeEnd` (`advance` / `locked` / `stop`), `goTo` (the swipe path: `router.setParams`, live-region announcement, saver flush, resume rules), `useAutoplayNextSetting()`, `suspended`, the Unlock sheet, progress rules (3.2-E) |
| `docs/feature-3.1-series-page-report.md` | `relatedSeries` (same genre → shared tags → the rest, never the series itself), `SeriesCard` / `relatedCard`, the desktop columns (player narrows to ~200 px at 768) |
| react-native-web 0.21 | `AccessibilityInfo.isScreenReaderEnabled()` always answers `true` on web, so web can't tell (3.5-U) |
| Your answers to Q1–Q14 | All fourteen recommendations approved (§4, marked) |

## 2. What was built

### Behaviour (phones, < 768 px)

| Action | Result |
| --- | --- |
| Episode ends, next is **open** | The video stays on its last frame under a 60 % black scrim. Bottom: `UP NEXT · PLAYING IN 5`, the card (thumbnail tile, `EP 4`, cliffhanger line), **Play now** and **Cancel**. The player's own bar and the rail make way; the top bar (‹ Back, title, ⋯) stays. Announced once: "Up next: Episode 4, playing in 5 seconds" |
| Countdown reaches 0 | The next episode plays through 3.2's `goTo`: `?ep=4` by `router.setParams` (no new Back step), "Episode 4 of 60" in the live region, the finished episode saved, resume rules applied, plays from 0 |
| **Play now** (or Enter on web) | The same, straight away. If focus was on the button, it moves to the new page's **Episodes** button |
| **Cancel** (or Escape on web) | Countdown stops; the episode stays. Shown instead: `EP 3 FINISHED`, **Watch again** and **Next: EP 4**. If focus was on Cancel, it moves to **Next: EP 4** |
| **Watch again** (or Space on web) | The overlay goes; the same episode plays again from 0 |
| **Next: EP 4** | Plays it through `goTo` |
| Episode ends, next is **locked** | Unchanged from 3.2: no Up next; the Unlock sheet opens, its buttons only toast (3.5-A) |
| Last released episode, **completed** series | "You finished it" (level 2, gets focus) · "You've watched all 45 episodes of Ghar Wapsi." · **More like this** with 3 similar series · **Watch again** · **Go to series page** |
| Last released episode, **ongoing** series | "You're all caught up" · "EP 13 of 40 is coming soon. Until then, try these:" · the same 3 series and buttons (3.5-D) |
| Similar series card | Opens that series' Series page (`router.push`, so Back returns to the Player) |
| App backgrounded / tab hidden / ⋯ menu open / a sheet open | Countdown holds (label `UP NEXT · PAUSED`), keeps its seconds and carries on when they close (3.5-F) |
| Keyboard or screen-reader focus on an Up next button | Holds the same way and announces "Countdown paused" once; resumes when focus leaves (3.5-G) |
| Leave the screen during the countdown | Cancelled: coming back shows Watch again / Next (3.5-F) |
| Swipe, ↑ / ↓, Episodes sheet key during Up next | Up next is dropped and the chosen episode plays (normal `goTo`) |
| VoiceOver / TalkBack on (iOS / Android) | No countdown: label `UP NEXT`, focus goes to **Play now**, nothing plays on its own (3.5-G) |
| Autoplay setting off | The card without a countdown, with **Dismiss** in place of Cancel; never plays on its own (3.5-M) |

### Unchanged from 3.2 / 3.3

- Locked next episode → Unlock sheet (phone) / Unlock dialog with focus to the locked card (desktop, 3.2-C). Tested again.
- Progress: the finished episode is saved on `end`; a finished episode moves progress to the next open one at 0 (3.2-E), so Continue watching offers it even after Cancel (3.5-N).
- `afterEpisodeEnd` itself is unchanged and still the single seam; 3.5 asks it with autoplay on and decides the countdown from the setting.
- Episodes sheet, swipe, taps, likes, shortcuts, Unlock sheet: unchanged (all suites green). `BottomSheet`'s focus helper moved to `src/lib/move-focus.ts` with the same behaviour (its tests pass unchanged).

### Desktop web (≥ 768 px, page 8)

The same overlay, inside the 9:16 video panel (3.5-C):
- **Up next:** scrim over the last frame, label, a compact card, Play now / Cancel. At 0 the URL moves to `?ep=N` (`setParams`) and the new episode **plays** (the page normally opens paused, 3.1-AA; a play request carries over).
- **After Cancel:** Watch again / Next: EP N.
- **You finished it:** the same panel with 3 posters and Watch again. No "Go to series page" (it already is the Series page). The page's "More like this" rail below is unchanged.
- `‹ EP` / `EP ›`, ↑ / ↓ and the episode keys still work; over a finished episode they move on **and play**.
- Below 300 px panel width (≈ 768–1000 px windows) the two buttons stack so their labels fit (3.5-S).

### Data plumbing

- **Episode fields (3.5-K):** `SeriesEpisode` gains optional `cliffhanger?: string | null` and `thumbnailUrl?: string | null` (type `EpisodeDetails` in `src/types/series.ts`). Optional, so every existing caller and fixture still fits.
- **Data layer:** `seriesDetailFrom(catalogue, continueWatching, request, episodeDetails = {})` fills both fields (null when missing). `fetchSeriesDetail` passes the sample map `src/data/mock-episodes.ts` (lines for The CEO's Secret Bride 1–13, Monsoon Hearts 1–5, Bengaluru Roommates 1–12). No component imports it.
- **Thumbnail fallback:** episode `thumbnailUrl` → series `posterUrl` → the themed 9:16 tile (`SeriesPoster`). All sample values are null today, so the tile shows.
- **Similar series (3.5-E):** `similarSeries(detail.related, series.id)` — the first 3 of 3.1's existing related list. No new query.
- **Autoplay setting:** `useAutoplayNextSetting()` already existed (3.2-H, returns `PLAYER_DEFAULTS.autoplayNext = true`). Unchanged; Settings 6.2 replaces only its body.
- **Pure rules** (`src/features/player/up-next.ts`): `upNextAfterEnd`, `tickUpNext`, `upNextDue`, `cancelUpNext`, `upNextLabel`, `upNextAnnouncement`, `finishedCopy`, `similarSeries`, `upNextKeyAction`, `upNextShortcutsOn`.
- No new packages, no new storage keys, no network calls.

### File map

| File | Purpose |
| --- | --- |
| `src/features/player/up-next.ts` (+ test) | **New.** Pure state, countdown steps, copy, similar-series pick, web key rule |
| `src/features/player/use-up-next.ts` (+ test) | **New.** The shared hook: state per finished episode, 1 s countdown and its holds, Play now / Cancel / Watch again, one announcement, focus, Enter / Escape on web |
| `src/features/player/UpNextOverlay.tsx` (+ test) | **New.** The overlay: Up next card, post-Cancel buttons, "You finished it" with `SeriesCard`s; phone and panel variants |
| `src/hooks/use-screen-reader.ts` | **New.** VoiceOver / TalkBack flag (always false on web, 3.5-U) |
| `src/lib/move-focus.ts` | **New, shared.** `moveFocus` and `focusWhenReady` (the 0.5 s retry), taken out of `BottomSheet` |
| `src/data/mock-episodes.ts` | **New.** Sample cliffhanger lines (data layer only) |
| `src/features/player/SeriesPlayer.tsx` (+ test) | **Shared, extended:** `cover` (drawn over the player in place of its controls), `onReplay` (Space under a cover), `playRequest` (play / play from 0), `playButtonRef` |
| `src/features/player/PhonePlayer.tsx`, `PlayerPage.tsx`, `PlayerTopBar.tsx` | Up next wired into the pager; the cover on the active page; the ⋯ menu reports open / closed |
| `src/features/series/SeriesDesktop.tsx` | Up next inside the desktop panel; play request after it; `toast.announce` |
| `src/features/player/BottomSheet.tsx` | Uses the shared focus helper (no behaviour change) |
| `src/features/series/series-detail.ts` (+ test), `src/types/series.ts` | Episode details plumbing and types |
| `src/constants/player.ts` | `UP_NEXT_COPY`, `UP_NEXT_TIMING` (5 s, 1 s ticks, 3 similar), `UP_NEXT_LAYOUT` |
| `src/features/player/PlayerScreen.test.tsx`, `src/features/series/SeriesScreen.test.tsx` | 3.2's four "advance at once" tests replaced by 14 Up next tests; desktop's one by four |
| `TASKS.md` | 3.5 entry |

## 3. Layout and accessibility

- **Phones (< 768 px):** overlay fills the stage; 60 % black scrim; content at the bottom with 16 px sides and 32 px + safe area underneath. Label 13 px mono, 1.5 letter-spacing (wireframe). Card: 14 px corners, 12 px padding, 56 × 100 thumbnail, `EP 4` 18 px, cliffhanger 14 px (2 lines max). Buttons 52 px tall, side by side (measured 167 / 165 × 52 at 375). No horizontal scroll (375 / 375).
- **Finished (phone):** a themed panel centred on the scrim; 3 posters of (375 − 32 − 32 − 24) / 3 ≈ 95 px wide; buttons stacked full width (311 × 44), because "Go to series page" wrapped beside Watch again (§6).
- **Desktop:** panel 340 × 604 at 1440 (card 316 px); 202 × 359 at 768, where the buttons stack (178 × 52 each).
- **Themes:** the card and the finished panel follow `useTheme()` (white / black, secondary text `#60646C` / `#B0B4BA`); the label and the stage buttons are white on the dark stage in both themes, like 3.2's controls. Checked: 375 light and dark, 1440 light and dark.
- **Headings:** "You finished it" / "You're all caught up" level 2 (focus target, `tabIndex=-1`); "More like this" level 3.
- **Names:**
  - Play now: "Play episode 4 now"; Cancel: "Cancel autoplay"; Dismiss: "Dismiss up next".
  - Watch again: "Watch episode 3 again"; Next: "Play next episode, episode 4".
  - Card: one element, "Episode 4. Someone at the office already knows their secret."
  - Similar series: links, "Saas vs Bahu, Family, 60 episodes" (3.1's card names).
- **Announcements:** once on appear ("Up next: Episode 4, playing in 5 seconds"; without a countdown "Up next: Episode 4"); "Countdown paused" once when focus enters. The changing label is not a live region, so nothing is read per second. Auto-play is followed by 3.2's "Episode 4 of 60".
- **Focus (3.5-H, O):** appear → not moved (a sighted viewer keeps watching; moving focus would hold the countdown), except native screen reader → Play now; finished → its heading; Cancel → Next; Play now / Next / Watch again → the rail's Episodes button (phone) or the bar's play / pause button (desktop), retried up to 0.5 s. Focus only moves when it was inside the overlay, so a mouse user's page isn't disturbed.
- **Not rushed (3.5-G):** focus on the buttons holds the countdown on every platform; native screen readers get no countdown at all.
- **Reduce Motion / web (3.5-J):** text countdown only; no ring, bar, fade or slide anywhere, so there's nothing to switch off.
- **Targets:** stage buttons 52 px tall, panel buttons 44 px, similar cards ≥ 84 px wide; `pressableOpacity` (hover 0.85 / press 0.7).
- **Swipe alternative:** unchanged (stage actions Next / Previous on native, ↑ / ↓ on web). On iOS / Android the stage element stays reachable under the cover; its "activate" becomes Watch again.

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| **A** | Locked next episode (wireframe shows Up next with EP 13, locked in the sample data) | **You chose:** keep 3.2: no Up next, the Unlock sheet opens (buttons only toast). Up next only for an open next episode |
| **B** | After Cancel | **You chose:** last frame stays dimmed with **Watch again** (from 0) and **Next: EP N**; swiping still works; nothing else happens |
| **C** | Desktop layout | **You chose:** the same overlay inside the 9:16 panel; "You finished it" with 3 posters in the panel; "More like this" below unchanged; ‹ / › cancel and move |
| **D** | Copy | **You chose:** completed "You finished it" / "You've watched all N episodes of [Title]."; ongoing "You're all caught up" / "EP 21 of 50 is coming soon. Until then, try these:"; Watch again + Go to series page |
| **E** | Similar-series rule | **You chose:** the first 3 of `detail.related` (3.1's rule); `router.push` to the Series page |
| **F** | Countdown holds | **You chose:** background / hidden tab → hold, keep the seconds; Episodes sheet / ⋯ menu → hold, resume on close (a key choice moves on); swipe / keys → drop and go; leaving the screen → cancelled |
| **G** | Not rushing | **You chose:** focus on the card holds it ("UP NEXT · PAUSED", "Countdown paused"); native screen reader → no countdown |
| **H** | Focus and announcements | **You chose:** one announcement; SR → Play now; Cancel → Next; play → new page's Episodes button; finished → heading |
| **I** | Web keys | **You chose:** Enter = Play now (not when a button / link has focus), Escape = Cancel; Space / ↑ / ↓ keep working; off while a sheet is open (`upNextShortcutsOn`) |
| **J** | Motion | **You chose:** text countdown only, everywhere; no fade |
| **K** | Data fields | **You chose:** optional `cliffhanger` / `thumbnailUrl` on `SeriesEpisode`, filled by the data layer from a sample map; thumbnail → poster → tile; no line when missing |
| **L** | Reaching a last episode | **You chose:** no sample-data change; tests pass progress in, the browser check seeded `onstar.watchProgress` (and restored it) |
| **M** | Autoplay off | **You chose:** card without countdown, **Dismiss**; finished state regardless of the setting |
| **N** | Progress | **You chose:** unchanged (3.2-E) |
| O | Focus when nothing inside had it | Not moved (auto-play, Escape / Enter from the page). Auto-play can't happen with focus inside, since that holds the countdown |
| P | Label while held | `UP NEXT · PAUSED` for every hold (focus, sheet, menu, background), not only focus |
| Q | Player controls under the cover | Scrubber, play / pause, speed / CC / Auto, centre ▶ and the rail are hidden (the wireframe draws none); the top bar stays (Back and ⋯ reachable) |
| R | ← / → and Space under the cover | ← / → do nothing (the episode is over); Space = Watch again; ↑ / ↓ move as before |
| S | Narrow panel | Stage buttons stack below 300 px width (desktop 768–1000 px) |
| T | Desktop "Go to series page" | Left out; the panel is already on the Series page |
| U | Screen readers on web | Not detectable (react-native-web always answers true), so web counts down and relies on the focus hold |
| V | Focus helper | `moveFocus` / `focusWhenReady` moved to `src/lib/move-focus.ts`; `BottomSheet` uses it unchanged |
| W | ⋯ menu | Holds the countdown only; the video behaviour under the menu is 3.2's (unchanged) |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **81 suites, 690 tests passed** (632 on `main`; **58 new**: 15 rules, 15 hook, 11 overlay, 1 data, 3 `SeriesPlayer`, net +10 Player, net +3 desktop). Run 4 times after the last change: all green each time |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors |
| `npx expo export -p web` | `dist/player/` and `dist/series/`: 16 pages each (+ `[id].html`); no `<video>` in the static HTML |

Browser check (built-in browser; dev server on **8081** + video server on 8090). Episodes were finished quickly by seeking to the last 0.3 s. The pane was hidden for part of the check, so some steps were driven with DOM `click()`, `focus()` / `focusin` and real key presses, and read from the DOM.

| Check | Result |
| --- | --- |
| 375 px light, CEO Bride EP 3 | Card "Episode 4. Someone at the office already knows their secret."; label 5 → 4 → 3 → 2 sampled each second; announcement "Up next: Episode 4, playing in 5 seconds"; at 0 → `?ep=4`, EP 4 playing, history length unchanged. Screenshot matches the wireframe |
| Escape (real key) | Cancelled; still `?ep=5` after 6 s; Watch again / Next 167 / 165 × 52 |
| Space (real key) | Overlay gone, EP 5 playing from 0 (1.26 s after 1.2 s) |
| Focus on Play now | `UP NEXT · PAUSED`, "Countdown paused"; blur → `PLAYING IN 4` |
| Enter (real key, page focused) | `?ep=6` straight away, h1 EP 6, history unchanged |
| Hidden tab (simulated `visibilitychange`) | Held at 4 for 6 s (`UP NEXT · PAUSED`, URL unchanged); visible again → 3 |
| EP 12 (13 locked) | No overlay; dialog "EP 13 is locked" |
| Completed, last episode (Ghar Wapsi EP 45, seeded progress) | "You finished it" with focus on it; body "You've watched all 45 episodes of Ghar Wapsi."; Saas vs Bahu (same genre), Return of the Heiress, The Reborn Queen; no horizontal scroll |
| Ongoing, last released (Bengaluru Roommates EP 12), 375 dark | "You're all caught up" / "EP 13 of 40 is coming soon. Until then, try these:"; dark panel; buttons 311 × 44 stacked (screenshot) |
| Similar card | → `/series/shaadi-ka-jugaad` (Player stays underneath for Back) |
| 1440 light, Series page EP 5 | Panel 340 × 604, card 316 px; at 0 → `?ep=6` and EP 6 **playing** (played range 0 → 13.5, so from 0), then Up next for EP 7. No horizontal scroll |
| 768 px | Panel 202 × 359; Escape cancels; buttons stacked 178 × 52 (after the fix, §6); focus hold `UP NEXT · PAUSED` (with `focusin`). Page scrolls sideways by 72 px: the shared top bar (3.1 §10 item 2, unchanged) |
| 1440 dark, Ghar Wapsi EP 45 | "You finished it" in the panel, 3 posters, only **Watch again** |
| Console | No errors |
| Seeded progress | `onstar.watchProgress` put back to its value from before the check |
| **Not checked** | iOS / Android devices and dev builds (native focus moves, `screenReaderChanged`, app-background hold, safe areas); **VoiceOver / TalkBack** (no-countdown path, focus to Play now, announcements, the stage element under the cover); real touch swipes during Up next; keyboard focus with the pane visible (programmatic focus fires no events while the pane is hidden, so `focusin` was dispatched); a real hidden tab (simulated); Safari / Firefox; 768 px dark |

**Tests cover:**
- **Rules:** open / locked / last / autoplay off / screen reader outcomes; ticks 5 → 0 and never below; due only at 0; cancel; label, announcement and both finished copies; similar series (3, excludes current); Enter / Escape by focus, modifiers; the shortcut rule.
- **Hook (fake timers):** one tick a second, plays once at 0; one announcement; Play now; Cancel then Next; Watch again; holds for sheet / menu and background with seconds kept; focus hold + "Countdown paused"; leaving the screen cancels; moving episode drops it; screen reader (no countdown, focus to Play now); autoplay off; locked → Unlock; finished → focus heading; `onEnded` returns false.
- **Overlay:** label, card name and cliffhanger, named buttons, no progress bar, paused label, no-cliffhanger and tile fallback, Dismiss, ≥ 44 px, light / dark card, post-Cancel buttons, finished completed / ongoing, 3 links that open, desktop without Go to series page.
- **Player:** appearance (controls hidden, top bar stays), auto-play at 0 through the swipe path (once), Play now + focus to Episodes, Cancel + focus to Next, Watch again seeks 0 and plays, Next, ⋯ menu hold, swipe drops it, Reduce Motion, screen reader, autoplay off, locked → Unlock sheet, last episode completed (3 similar, same genre first, not itself, card and Go to series navigation) and ongoing.
- **Desktop:** Up next in the panel, auto-play with a play request, Cancel then EP ›, finished in the panel without Go to series page; locked end still opens the dialog.
- **3.1 / 3.2 / 3.3 / 2.2 suites:** all green.

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| The countdown could fire `onPlay` twice: a tick landing before React cleared the interval saw "0" again | The interval's own state ref is set to "none" the moment it comes due. Covered by "plays … once" |
| Tests were flaky: the screen tests mocked `UP_NEXT_TIMING.tickMs` with a getter, which Babel's object spread read once, before the variable was set, so the tick was `undefined` (~1 ms) and the card sometimes left before the test looked | Test-only: a plain mock object that tests change with `setTick`; 60 s by default, 10 ms only where a test waits for auto-play. Found with a stack trace on `goTo` |
| "Go to series page" wrapped onto two lines beside Watch again at 375 px | Finished buttons stacked full width |
| At 768 px the desktop panel is 202 px wide and "Watch again" / "Next: EP 9" were cut off | Stage buttons stack below 300 px (3.5-S) |
| Lint (React Compiler): `setState` in effects, refs read in render | Leaving-the-screen handled during render (as `SeriesPlayer` does), auto-play from the interval callback, refs passed as separate `*Ref` props |
| 3.2's "advance at once" tests (phone 4, desktop 1) failed by design | Replaced with Up next tests; 3.2's locked / last-episode checks kept inside them |
| `renderHook` and `fireEvent` are async in this RNTL version | Awaited in the new tests |
| Browser: focus events didn't fire while the pane was hidden (`document.hasFocus()` false), so a focus-hold check "failed" | Test-method artifact; re-checked with `focusin`, which React's `onFocus` listens to. No code change |
| Browser: an Escape pressed as the countdown reached 0 landed after auto-play | Timing of the check; re-run with Escape earlier |

## 7. Deviations from this brief (and why)

- **Wireframe draws Up next for a locked EP 13**; locked next keeps 3.2's Unlock sheet (3.5-A, your choice).
- **Player controls and rail hidden under the overlay**; the top bar stays (3.5-Q). ← / → do nothing and Space means Watch again while it shows (3.5-R).
- **Autoplay off:** "Dismiss" instead of "Cancel" (3.5-M).
- **Narrow layouts:** buttons stack (finished panel always; Up next below 300 px), not side by side as drawn.
- **Desktop finished state** has no "Go to series page" (3.5-T).
- **Focus** only moves when it was inside the overlay (3.5-O); on appear it moves only for native screen readers.
- **Screen readers on web** can't be detected (3.5-U).
- **Shared changes:** `SeriesPlayer` (`cover`, `onReplay`, `playRequest`, `playButtonRef`), `BottomSheet` (focus helper moved out), `PlayerTopBar` (`onMenuOpenChange`), `PlayerPage`, `SeriesDesktop`, `series-detail.ts` (4th argument), `SeriesEpisode` type. All suites green.
- **Extra files:** `use-up-next.ts`, `use-screen-reader.ts`, `move-focus.ts`, `mock-episodes.ts`.
- **Not committed**, as asked.

## 8. Supabase steps (manual)

Nothing has to run for 3.5 to work on sample data. When the catalogue API exists:

1. **Episode details:**
   ```sql
   alter table public.episodes
     add column if not exists cliffhanger text,
     add column if not exists thumbnail_url text;
   ```
   Both nullable; readable under the same RLS as `episodes`. Set per episode in Admin.
2. **Series detail payload:** the `/series/:id` response (3.1-A) returns `cliffhanger` and `thumbnail_url` per released episode as `cliffhanger` / `thumbnailUrl`. Only `fetchSeriesDetail` changes; `seriesDetailFrom`'s 4th argument already takes them.
3. **Thumbnails:** store in R2 next to the episode files (9:16, e.g. 360 × 640 WebP), and keep the series poster as the fallback.
4. **Autoplay preference (Settings 6.2):** `profiles.autoplay_next boolean not null default true`; RLS own row, client update allowed. Replace only the body of `useAutoplayNextSetting()`.
5. Still open from earlier: `watch_progress` + RPC (3.2 §8), `episode_unlocks` and the server-side lock rule (3.3 §8), the 1.5 migration.

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `main` at `fe0b67b` (#9 = 3.3, squashed). `git switch main` → `git pull --ff-only` → `git switch -c feat/up-next` |
| This branch | **Not committed** (as asked). Working tree: 14 modified, 10 new files incl. this report. Nothing from the videos folder or `dist/` |
| When you say so | `git add -A` → `git commit -m "feat(player): Up next (3.5) with countdown, You finished it and desktop panel"` → `git push -u origin feat/up-next` |
| Pull request | https://github.com/azonova-technologies/onstar-app/compare/main...feat/up-next → **Create pull request** → **Squash and merge** |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/up-next` |
| Still open | 1.5 docs PR (`docs/taste-picker-report`); merged remote branches (`feat/player`, `feat/genre-page`, `feat/series-page`, `feat/episodes-sheet`) can be deleted. The local `feat/episodes-sheet` branch is merged too |

## 10. Follow-up tasks

1. **Settings 6.2:** "Autoplay next episode" behind `useAutoplayNextSetting()` (§8 step 4); the ⋯ menu's "Autoplay settings" opens it.
2. **Real episode details:** cliffhanger lines and thumbnails from Supabase / R2 (§8 steps 1–3).
3. **Device checks:** iOS / Android (native focus moves, `screenReaderChanged`, app-background hold, safe-area padding under the card), **VoiceOver / TalkBack** (no countdown, focus to Play now, one announcement, the stage element under the cover), real touch swipes during Up next, keyboard focus with the pane visible, Safari / Firefox.
4. **Payments / Unlock:** when real unlocking exists, decide whether a locked next episode the viewer *can* pay for shows Up next with a price (3.5-A today: Unlock sheet).
5. **Top bar at 768–870 px** (3.1 §10 item 2, still open; 72 px sideways scroll at 768).
6. **Test noise:** pre-existing `act()` warnings in SignIn, TastePicker and `VirtualizedList` (none new from 3.5).
7. Carry-overs: `watch_progress` (3.2), R2 / HLS videos, catalogue API, 1.5 migration and docs PR.

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions |
| `npm start` / `npm run web` | Expo Go / web at `http://localhost:8081`; starts the local video server on 8090 too |
| `npm run videos` | The video server alone (`VIDEO_DIR` changes the folder) |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach the screen:** at phone width open `/player/ceo-secret-bride?ep=3` and drag the progress bar to the end (the reference clips are 9.6 s / 13.5 s). `?ep=12` shows the locked case. For "You finished it", the last episode needs to be unlocked: in the browser console, add a record to `onstar.watchProgress` (e.g. `ghar-wapsi` with `furthestEpisodeNumber: 45`), then open `/player/ghar-wapsi?ep=45`; `bengaluru-roommates` at 12 shows the ongoing copy.

**Check manually:**
- Let it count to 0; try Play now, Cancel → Watch again / Next, Escape, Enter, Space.
- Tab onto the buttons (countdown pauses), open the ⋯ menu (pauses), switch browser tabs (pauses).
- Swipe away during Up next; try dark mode; resize past 768 px (overlay inside the video panel; buttons stack near 768).

---

## Summary

✅ **What was built**
- Up next on the phone Player and inside the desktop video panel: a dimmed last frame, `UP NEXT · PLAYING IN 5`, the next episode's card with its cliffhanger line, Play now and Cancel.
- At 0, or on Play now, the next episode plays through 3.2's existing path: URL, announcement, progress and resume rules.
- After Cancel: Watch again and Next.
- A locked next episode still opens the Unlock sheet, exactly as before.
- The last episode shows "You finished it" (completed) or "You're all caught up" (ongoing), with 3 similar series that open their Series pages.
- The countdown holds for background, hidden tab, sheets, the ⋯ menu and focus on its buttons. It cancels when you leave the screen, and is dropped when you swipe away.
- Screen readers: one announcement, no countdown on VoiceOver / TalkBack, focus handled. Text only, so nothing to do for Reduce Motion.
- Enter, Escape and Space on web.
- Optional `cliffhanger` / `thumbnailUrl` episode fields through the data layer, with sample lines.
- 58 new tests (690 total, 4 green runs); lint, typecheck and export clean. Browser-checked at 375 px light and dark, 768 px, and 1440 px light and dark.

⚠️ **Assumptions made**
- No Up next for a locked next episode (the wireframe draws it for EP 13).
- Player controls and rail are hidden under the overlay; the top bar stays.
- Ongoing copy: "EP 21 of 50 is coming soon. Until then, try these:". Desktop has no "Go to series page".
- Focus only moves when it was on the overlay; web can't detect screen readers, so it relies on the focus hold.
- Buttons stack in narrow layouts; autoplay off shows "Dismiss".

🔲 **Follow-up tasks**
- Your go-ahead to commit, push and open the `feat/up-next` PR.
- Settings 6.2 autoplay switch; real cliffhangers and thumbnails (Supabase / R2).
- Device and screen-reader checks (iOS / Android, VoiceOver / TalkBack, touch, Safari / Firefox).
- Shared top bar at 768–870 px; pre-existing test warnings.
