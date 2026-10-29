# Feature 5.3 — Notifications: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-28
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/notifications`, cut from `main` at `3662fef` (5.2 is squash-merged as #12). **Nothing committed or pushed yet**, as asked (§9)
**Status:** Built and verified on web: tests (7 full runs; 6 green, 1 with an unrelated Series-page failure that didn't repeat, §5), lint, typecheck, static export, and a browser check at 375 px in light and dark, 768 px, and 1440 px in light and dark. Runs over **sample data** (a first-run sample of the three wireframe rows, plus rows worked out from My List). Locked episodes still only show the existing Unlock sheet. No push notifications (phase 2, §8). Not run on iOS / Android devices or with VoiceOver / TalkBack (§5).

Decision letters restart at **A for 5.3**. Earlier decisions are written "5.2-B", "5.1-D" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **5.3 Notifications** (PDF page 4) | A stack page with no tabs: **‹** · **Notifications** (centred) · **Mark all read**; rows with full-width separators: ● **New episodes** — [Series title] EP 61–70 are out · *2 h ago*; **Series complete** — [Series title] in your list has all episodes · *3 days ago*; **VIP renews tomorrow** — manage in your store account · *4 days ago*. Notes: "Opened from the bell on Profile; each row deep-links." · "Push notifications need a push service — phase 2." |
| Wireframe **6.1 Profile** (page 5) | The bell in the Profile header, left of the settings icon |
| Wireframe **6.2 Settings** (page 5) | "Notifications → New episodes" and "Rewards reminders" toggles (not built; they shape the types, §8) |
| Desktop pages 6–8 | Top bar, breadcrumb and column language; no desktop Notifications is drawn, so the layout is proposed (5.3-P) |
| `docs/feature-5.2-history-report.md` §10 item 1 | `relativeTime` to reuse; New episodes / Series complete from 5.1's rules and `last_seen_released_count` |
| `docs/feature-5.1-my-list-report.md` §8 item 2, 3.2 / 3.3 / 3.5 reports, `TASKS.md` | `savedMeta.seenReleasedCount` and `markSeen` (5.1-D), `myListStatus`, the lock rule (3.1-C / 3.2-F), the Unlock sheet, `useToast` live region, `focusWhenReady` (3.3-K), `pressableOpacity`, report format |
| Your answers to Q1–Q18 | All eighteen recommendations approved (§4, marked) |

## 2. What was built

### Behaviour (phones, < 768 px)

| Action | Result |
| --- | --- |
| Open `/notifications` (the bell on Profile, or the URL) | ‹ Back · "Notifications" (level 1, centred) · **Mark all read**; rows newest first. Focus goes to the heading |
| Row content | Unread dot (only on unread rows) · **Lead** — body, wrapping · relative time underneath ("2 h ago", 5.2-B rules) |
| First run | The three wireframe rows: **New episodes** — Bengaluru Roommates EP 11–12 are out · 2 h ago (unread) · **Series complete** — Ghar Wapsi in your list has all episodes · 3 days ago · **VIP renews tomorrow** — manage in your store account · 4 days ago |
| A saved, ongoing series gets more episodes | A new unread row on top: "New episodes — *Title* EP 16–20 are out · Just now" (or "EP 61 is out" for one) |
| A saved series is completed after it was saved | "Series complete — *Title* in your list has all episodes" |
| Tap **New episodes** | Marked read; My List marks the series' released episodes as seen; `/player/:id?ep=<first new>`. Locked → the Player's existing Unlock sheet ("Subscription feature is coming soon") |
| Tap **Series complete** | Marked read; seen as above; the Series page |
| Tap **VIP renews tomorrow** | Marked read; "Subscription feature is coming soon" toast; no navigation |
| Back from a deep link | Returns to Notifications (`router.push`), with focus on the row that was opened |
| **Mark all read** | Every dot goes, "All notifications marked as read" announced, the button greys out (disabled) and focus moves to the heading. No Undo |
| Nothing unread | Mark all read stays visible, disabled |
| Nothing at all | Bell icon, "No notifications yet" (level 2, gets focus), "New episodes and updates for series in your list show up here.", **Go to Home** |
| ‹ Back / Android Back / Escape (web) | Back; with nothing behind (opened by URL) → Profile |
| Series no longer in the catalogue | Its row is skipped and not counted as unread |
| **Bell** (Profile header) | 44 × 44; a red dot while anything is unread; name "Notifications, 2 unread" / "Notifications"; opens `/notifications` |

### Unchanged

- **My List, History, Continue watching, the Player, resume and locks:** no code changes. Their suites are green.
- **The saves store:** unchanged code; Notifications calls its existing `markSeen` (§ changed on purpose).
- **Unlock sheet / dialog** and every "coming soon" toast: unchanged.

### Changed on purpose (approved)

- **Opening a New-episodes or Series-complete row calls `markSeen`** (5.3-E), the same as tapping the card on My List: a "New EPs" card then reads `EP N / Total`. Checked in the browser: "Bengaluru Roommates, new episodes" → "episode 10 of 40. Resume."
- **Profile placeholder** has a header with the bell until 6.1 (5.3-L).

### Desktop web (≥ 768 px, proposed, 5.3-P)

- The shared top bar with the avatar shown as current (Profile).
- `Home › Profile › Notifications` breadcrumb (2.5's `Breadcrumb`), then a 32 px "Notifications" title with Mark all read on the right.
- Header and list up to **720 px**, left-aligned in the 960 px column at the 24 px gutter (as History, 5.2-K); rows have 12 px inside.
- Hover tints the row (`backgroundElement`, `#F0F0F3` light); `pressableOpacity` as everywhere.
- A New-episodes row opens `/player/:id?ep=11`, which on desktop is the Series page at EP 11 with its "EP 11 is locked" card (existing 3.2 behaviour); the Unlock window opens from there.
- No bell in the top bar (not drawn, 5.3-L). Desktop reaches it through the avatar → Profile → bell.

### Data plumbing

- **One source of truth (5.3-A):** the catalogue comes from Home's feed query (`useHomeFeed`), the saved list and seen counts from `useSavesStore`. No new query and no second merge.
- **Found once, then stored:** `deriveNotifications` works out what's new (5.3-B, C); `addFound` stores rows whose id isn't known yet, timed when found. A stored row survives `markSeen`, unsaving and recomputing. Known ids keep their read state and time.
- **New store `onstar.notifications`** (`notifications-store.ts`): `{ items: { [id]: { id, type, seriesId?, fromEpisode?, toEpisode?, createdAt, readAt } }, retiredIds }`. A new key, so **no migration**. First run starts with the sample; anything stored replaces it completely (like 5.1-N). Data without `retiredIds` loads too (tested).
- **Waits for storage:** nothing is worked out until both the notifications and saves stores have read their stored data (`useSyncExternalStore` on persist hydration), so the first-run sample list can't create rows for a viewer whose own list differs (5.3-S).
- **Shared hook:** `useNotificationFeed` (rows + unread count) is used by the screen and the bell, so both always agree.
- No new packages, no network calls, no `expo-notifications`.

### File map

| File | Purpose |
| --- | --- |
| `src/features/notifications/notifications.ts` (+ test) | **New.** Pure rules: ids, derivation, `addFound`, prune + retired ids, read / Mark all read, copy, deep-link targets, list order, unread count, time line, row and bell names, Escape |
| `src/features/notifications/notifications-store.ts` (+ test) | **New.** The persisted store (`onstar.notifications`), sample start, merge |
| `src/features/notifications/use-notifications.ts` | **New.** `useNotificationFeed` (shared) and `useNotifications` (screen: clock, focus, open, Mark all read, Back, Android Back, Escape) |
| `src/features/notifications/NotificationsScreen.tsx` (+ test) | **New.** Phone header / desktop top bar + breadcrumb, list, loading / error, toast and live region |
| `src/features/notifications/NotificationRow.tsx` | **New.** The row |
| `src/features/notifications/NotificationsEmpty.tsx` | **New.** Empty state |
| `src/features/notifications/NotificationBell.tsx` | **New.** The bell for 6.1's header |
| `src/components/icons/BellIcon.tsx` | **New.** Bell drawn with views |
| `src/constants/notifications.ts` | **New.** `NOTIFICATIONS_COPY`, `NOTIFICATIONS_LIMITS`, `NOTIFICATIONS_TIMING`, `NOTIFICATIONS_COLORS`, `NOTIFICATIONS_LAYOUT` |
| `src/types/notifications.ts` | **New.** `NotificationType`, `StoredNotification`, `NotificationMap`, `NotificationTarget`, `NotificationItem` |
| `src/data/mock-notifications.ts` | **New.** First-run sample (three wireframe rows, timed from app start) |
| `src/app/notifications.tsx` | **New.** The route (a stack screen outside `(tabs)`) |
| `src/app/(tabs)/profile.tsx` | **Shared:** passes `<NotificationBell />` to the placeholder |
| `src/components/PendingFeatureScreen.tsx` | **Shared:** optional `headerAction` (drawn at the right of the header) |
| `src/constants/routes.ts` | **Shared:** `ROUTES.notifications` |
| `src/constants/storage-keys.ts` | **Shared:** `STORAGE_KEYS.notifications` |
| `TASKS.md` | 5.3 entry; 5.2 marked merged (#12) |

## 3. Layout and accessibility

- **Phones (< 768 px):** 56 px header (Back 44 × 44 at 8 px, title 18 px bold centred, Mark all read 44 tall). Rows run the full width with 16 px inside and a hairline separator; a 24 px dot column (8 px dot centred on the first line); body 16 / 22 px with a bold lead; time 13 px secondary. Rows are at least 44 px (98 px measured). Safe areas top and bottom. No horizontal scroll (375 / 375).
- **Themes:** `useTheme()` throughout. Measured at 375 dark: row `rgb(0,0,0)`, separator `#2E3135`, time `#B0B4BA`, dot white. Light: row white, dot black, time `#60646C`. A disabled Mark all read uses the secondary colour. The bell's dot is `#D93036` in both, with a ring in the background colour.
- **Headings:** "Notifications" level 1 (the focus target, `tabIndex=-1`); "No notifications yet" level 2.
- **Names (one element per row, role link):**
  - "Unread. New episodes: Bengaluru Roommates episodes 11 to 12 are out. 2 hours ago."
  - "Series complete: Ghar Wapsi in your list has all episodes. 3 days ago."
  - "VIP renews tomorrow: manage in your store account. 4 days ago."
  - The visible text is hidden from screen readers, so it isn't read twice. Unread is spoken as well as drawn, so it's not shown by the dot alone.
- **Buttons:** Back; Mark all read "Mark all notifications as read" (`aria-disabled` when nothing is unread); the bell "Notifications, 1 unread" / "Notifications"; Go to Home.
- **Announcements:** one per action through the always-mounted live region: "All notifications marked as read"; VIP's "Subscription feature is coming soon".
- **Focus:** on open → the heading (the empty heading when there are no rows), once the list has loaded; after Mark all read → the heading; back from a deep link → the row that was opened (also after the browser's Back on web).
- **Web keyboard:** Tab order top bar (desktop) → breadcrumb → Back (phone) → Mark all read → rows. Enter opens a row. Escape goes back.
- **Motion:** none added.

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| **A** | Where rows come from | **You chose:** worked out from app state and stored once found (so `markSeen` can't erase them), plus a first-run sample of the three wireframe rows timed from app start; the sample's New-episodes row has the same id the rule finds, so it never shows twice |
| **B** | New-episodes rule | **You chose:** saved + ongoing + `released > seenReleasedCount`, without waiting for the viewer to watch them all (unlike 5.1-D; documented); no row for saves without a seen count; a newer release replaces an *unread* older row for the same series, a read one stays |
| **C** | Series-complete rule | **You chose:** saved + completed + all out + `seenReleasedCount < episodeCount`; the only row for that release; none for series saved complete |
| **D** | Types and copy | **You chose:** "EP 61–70 are out" / "EP 61 is out" (spoken "episodes 61 to 70" / "episode 61"); Series complete; VIP renews tomorrow; `rewardsReminder` and `vipRenewal` as types; `NOTIFICATIONS_COPY` |
| **E** | Deep links | **You chose:** `router.push`; read first; New episodes → Player at the first new episode (locked → Unlock sheet); Series complete → Series page; VIP → coming-soon toast; missing series skipped; New episodes and Series complete call `markSeen` if still saved |
| **F** | Store | **You chose:** `onstar.notifications` with `items` (`readAt: null` = unread); stable ids `new-eps:<id>:<released>`, `series-complete:<id>`, `vip-renewal:<key>`; no migration |
| **G** | Read styling | **You chose:** dot + "Unread." in the name; the lead bold on every row; the dot column kept on read rows |
| **H** | Mark all read | **You chose:** always shown, disabled with nothing unread; no Undo; one announcement; focus to the heading |
| **I** | Order and limits | **You chose:** newest first, no group headings; keep 50, drop rows older than 90 days when writing |
| **J** | Removing rows | **You chose:** none (not drawn) |
| **K** | Bell | **You chose:** `NotificationBell`, dot not count, count in its name, 44 × 44, pushes `/notifications` |
| **L** | Reaching it before 6.1 | **You chose:** the bell in the Profile placeholder's header; no bell in the desktop top bar |
| **M** | Route and Back | **You chose:** `src/app/notifications.tsx` outside `(tabs)`; no history → Profile; Android Back; Escape on web; focus back on the opened row |
| **N** | Empty state | **You chose:** bell icon, "No notifications yet" (h2, focused), body, Go to Home; Mark all read disabled |
| **O** | Relative time | **You chose:** 5.2's `relativeTime` imported as is; refreshed on focus and every 60 s; spoken in full |
| **P** | Desktop | **You chose:** top bar (Profile current), `Home › Profile › Notifications`, 32 px title with Mark all read on the right, ≤ 720 px list, hover tint |
| **Q** | Guest and push | **You chose:** same device list for guests; push documented only (§8), nothing installed |
| R | Pruned rows coming back | Ids dropped by pruning are kept in `retiredIds` (up to 200), so a condition that still holds after 90 days isn't announced again as new |
| S | Working out rows before storage is read | Waits for both the notifications and saves stores to finish loading from storage, so the in-memory first-run sample can't create rows |
| T | Focus timing | Focus waits until the list (or the empty state) is drawn. The opened row is remembered outside the component, because the browser's Back can draw the screen afresh (§6) |
| U | Rewards reminder target | Opens the Rewards tab. It's a type only today; no rows are created |
| V | Desktop locked episode | Lands on the Series page's "EP 11 is locked" card (the existing desktop behaviour for `/player` on wide screens) rather than opening the Unlock window straight away |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **89 suites, 868 tests passed** (809 on `main`; **59 new**: 32 rules, 7 store, 20 screen and bell). 7 full runs: the first had one failure in `src/features/series/SeriesScreen.test.tsx`, a 17 s suite this feature doesn't touch; it passed alone and in the 6 full runs after (4 before the last change, 2 after) |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors |
| `npx expo export -p web` | Builds; `dist/notifications.html` present |

Browser check (built-in browser, dev server on **8081**). The pane was hidden for most of the check, so later screenshots timed out. Those results were read from the DOM, and some steps used DOM `click()` and dispatched key / pointer events.

| Check | Result |
| --- | --- |
| 375 light, first run | 3 rows with the names in §3; dot on the first only; h1 focused; Mark all read 44 tall; rows 375 × 98; no horizontal scroll. Screenshot matches the wireframe |
| New episodes | → `/player/bengaluru-roommates?ep=11` with the Unlock sheet ("EP 11 is locked"); row read; `seenReleasedCount` 10 → 12. Back → Notifications, focus on that row, dot gone |
| My List after `markSeen` | "Bengaluru Roommates, new episodes" now reads "episode 10 of 40. Resume."; History's row unchanged |
| Series complete | → `/series/ghar-wapsi`; Back → Notifications |
| VIP | "Subscription feature is coming soon" (toast and live region); stays on Notifications (screenshot) |
| A new release (Monsoon Hearts seen set to 15) | Bell on Profile: "Notifications, 1 unread" (44 × 44, badge); opened from the bell: "Unread. New episodes: Monsoon Hearts episodes 16 to 20 are out. Just now." on top |
| Mark all read | 0 dots, "All notifications marked as read", `aria-disabled`, focus on the h1. Escape → Profile; bell "Notifications", no badge |
| Empty state | "No notifications yet" (h2, focused), body, Go to Home; Mark all read disabled |
| 375 dark | Colours as §3 |
| 1440 light | Top bar with Profile current; breadcrumb `Home › Profile › Notifications`; header and rows 720 px at x = 264 (column 240 + 24 gutter); title 32 px; Mark all read at the column's right; rows 12 px inside; hover `rgb(240,240,243)` (synthetic pointer event); Tab order as §3 |
| Desktop deep links | New episodes → `/series/bengaluru-roommates?ep=11` with "EP 11 is locked"; Series complete → `/series/ghar-wapsi`; browser Back → Notifications with focus on the opened row (after the §6 fix) |
| 1440 dark | Rows and top bar black, title white |
| 768 | Top bar; 720 px list at x = 24. The page scrolls sideways to 840 px because of the **shared top bar** (the open 3.1 §10 item 2); the notifications content fits |
| Console | Only Supabase auth 400s from the stored session token (not this feature) |
| Storage | Your `onstar.*` keys were backed up first, then cleared for a first-run check, and restored byte for byte afterwards (checked). The Supabase session key wasn't touched |
| **Not checked** | iOS / Android devices and dev builds (Android Back, native focus moves, safe areas); **VoiceOver / TalkBack** (row names, announcements, focus on open and return); real mouse hover and real key presses with the pane visible; screenshots at 768 / 1440 (the pane was hidden); Safari / Firefox; 768 dark; push notifications (not built) |

**Tests cover:**
- **Rules:** ids; derivation for each type and each reason it doesn't appear (up to date, not saved, no seen count, missing series, saved complete, completed but not all out); single vs range; Series complete in place of New episodes; `addFound` (known ids, no-op, unread replaced / read kept, other series, retired ids); prune (count, age, retired cap, unchanged); read / Mark all read; copy for every type; deep links incl. the locked first-new episode, VIP and Rewards; the `markSeen` → My List status interplay; list order, missing series, broken times; time line via 5.2's `relativeTime`; row and bell names; Escape.
- **Screen:** header (h1, Back, Mark all read); rows, names, dot, bold lead, time; taps → routes; read on tap; `markSeen`; row stays after `markSeen`; VIP toast + live region; missing series; a newly found row; Mark all read (dots, announcement, disabled, focus); disabled with nothing unread; empty state (h2, focus, Go to Home); Back with and without history; phone, dark and desktop layout; ≥ 44 px; the minute clock (fake timers).
- **Bell:** count in the name, badge, 44 × 44, opens Notifications, follows Mark all read, counts found rows; the Profile placeholder carries it.
- **Store:** sample start, read actions are no-ops when nothing changes, own key and stored shape, stored data replaces the sample, data without `retiredIds` loads (no migration), nothing stored keeps the sample.
- **Earlier suites:** all green, none changed.

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| The two "has the store loaded?" hooks were joined with `&&`, so the second hook could be skipped (breaks React's hook order) | Called separately, then combined. Found in review |
| React Compiler lint flagged the screen because the hook's result holds refs | The result is destructured at the top of the screen |
| Lint: `setState` inside an effect for the hydration flag | `useSyncExternalStore` on persist's hydration events |
| On open, focus went to the title before the list loaded, so the empty state's heading never got focus | Focus waits until loading has finished (5.3-T). Found by the screen tests |
| **Web desktop:** after the browser's Back, focus went to the heading instead of the opened row: the screen was drawn afresh and lost what was opened | The opened row is remembered outside the component (5.3-T). Found in the browser |
| The desktop list was centred in the window instead of left-aligned in the column like History | Column at full width with the gutter, inner box capped at 720 |
| Tests: no safe-area provider; badge, dot and toast are hidden from screen readers | Safe-area insets mocked as in the Series tests; queried with `includeHiddenElements` |

## 7. Deviations from this brief (and why)

- **Desktop locked episode:** lands on the Series page's lock card, not the Unlock window straight away (5.3-V, existing desktop behaviour).
- **Pruned ids are remembered** (5.3-R), and Rewards reminder opens the Rewards tab (5.3-U); neither was in the questions.
- **Browser check:** mostly read from the DOM because the pane was hidden; hover used a synthetic pointer event.
- **One full test run** had an unrelated Series-page failure that didn't repeat (§5).
- **Shared changes:** `PendingFeatureScreen` (`headerAction`), the Profile route, `ROUTES.notifications`, `STORAGE_KEYS.notifications`. No other shared file changed.
- **Not committed**, as asked.

## 8. Supabase steps (manual)

Nothing has to run for 5.3 to work on sample data. When accounts store notifications:

1. **Table:**
   ```sql
   create table if not exists public.notifications (
     id text not null,                       -- same stable ids as the app: new-eps:<series>:<released>, series-complete:<series>
     user_id uuid not null references auth.users (id) on delete cascade,
     type text not null check (type in ('newEpisodes', 'seriesComplete', 'vipRenewal', 'rewardsReminder')),
     series_id text,
     from_episode integer,
     to_episode integer,
     created_at timestamptz not null default now(),
     read_at timestamptz,
     primary key (user_id, id)
   );
   alter table public.notifications enable row level security;
   create policy "own notifications: read"   on public.notifications for select using (auth.uid() = user_id);
   -- Viewers may only set read_at; rows are created by the server (step 2).
   create policy "own notifications: mark read" on public.notifications for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
   revoke update on public.notifications from authenticated;
   grant update (read_at) on public.notifications to authenticated;
   create index if not exists notifications_user_created on public.notifications (user_id, created_at desc);
   create index if not exists notifications_user_unread on public.notifications (user_id) where read_at is null;
   ```
   Guests are anonymous `auth.users` rows (1.3), so the same policies cover them.
2. **Creating rows (server side):** when the catalogue publishes episodes (an `after update of released_episode_count, status` trigger on the series table, or the Admin's publish Edge Function), insert for every `saved_series` row of that series:
   - ongoing and `released_episode_count > last_seen_released_count` → `newEpisodes` with `from_episode = last_seen_released_count + 1`, `to_episode = released_episode_count`, id `new-eps:<series>:<released>`;
   - completed, all out, and `last_seen_released_count < episode_count` → `seriesComplete`, id `series-complete:<series>`.
   Use `insert … on conflict (user_id, id) do nothing`, and delete the same viewer's unread older `newEpisodes` row for that series (5.3-B). `saved_series.last_seen_released_count` is 5.1 §8's column; `markSeen` keeps updating it when a row or a My List card is opened.
3. **VIP renewal** rows come from the store's subscription webhooks once payments exist (out of scope now).
4. **Read state:** tap → `update notifications set read_at = now() where user_id = auth.uid() and id = $1`; Mark all read → `… where user_id = auth.uid() and read_at is null`.
5. **Pruning:** a daily `pg_cron` job deletes rows older than 90 days. A server table doesn't need 5.3-R's `retiredIds`, because rows are only created at release time.
6. **Switch-over:** keep `useNotificationsStore`'s API. `markRead` / `markAllRead` become optimistic updates followed by the updates above; `items` load from `select … order by created_at desc limit 50`. Drop `deriveNotifications` from the client and the first-run sample at the same time. On first sign-in, upload read times for ids that exist on the server, then clear `onstar.notifications`.
7. **Account deletion (6.5):** `on delete cascade` removes the rows.

### Phase 2: push notifications (document only, nothing installed)

1. **Package and permission:** `npx expo install expo-notifications expo-device`, its config plugin in `app.json`, a development build (it isn't in Expo Go's push path), and an EAS project id. Ask for permission in context (e.g. after the first save), not at launch.
2. **Tokens table:**
   ```sql
   create table if not exists public.push_tokens (
     user_id uuid not null references auth.users (id) on delete cascade,
     token text not null,                   -- ExponentPushToken[…]
     platform text not null check (platform in ('ios', 'android', 'web')),
     updated_at timestamptz not null default now(),
     primary key (user_id, token)
   );
   alter table public.push_tokens enable row level security;
   create policy "own tokens" on public.push_tokens for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
   ```
3. **Sending:** an Edge Function triggered by inserts on `notifications` (database webhook) sends through the Expo Push API (`https://exp.host/--/api/v2/push/send`) with `data: { id, url }`, where `url` is the same deep link as 5.3-E. It deletes tokens that come back `DeviceNotRegistered`.
4. **Settings 6.2 toggles:** store them on `profiles` (e.g. `notify_new_episodes boolean default true`, `notify_rewards boolean default true`). "New episodes" gates `newEpisodes` and `seriesComplete`; "Rewards reminders" gates `rewardsReminder`. The sender checks them before sending. Whether the in-app list also hides gated types is for 6.2 to decide.
5. **Opening a push:** `Notifications.addNotificationResponseReceivedListener` → mark it read and `router.push(url)`, so it behaves like tapping the row.
6. Still open from earlier: `watch_progress` + RPC and `hidden_at` (3.2 §8, 5.2 §8), `saved_series` (5.1 §8, which this builds on), `episode_unlocks` and the server-side lock rule (3.3 §8), episode details (3.5 §8), the 1.5 migration.

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `main` was behind `origin/main` by #12 (5.2, squashed). `git switch main` → `git pull --ff-only` (to `3662fef`) → `git switch -c feat/notifications` |
| This branch | **Not committed** (as asked). Working tree: 5 modified (incl. `TASKS.md`), 16 new files incl. this report. Nothing from the videos folder or `dist/` |
| When you say so | `git add -A` → `git commit -m "feat(notifications): Notifications (5.3) with read state, Mark all read, deep links and Profile bell"` → `git push -u origin feat/notifications` |
| Pull request | https://github.com/azonova-technologies/onstar-app/compare/main...feat/notifications → **Create pull request** → **Squash and merge** |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/notifications` |
| Still open | Local `feat/history` holds the pre-squash 5.2 commit (in `main` as #12): `git branch -D feat/history`. 1.5 docs PR (`docs/taste-picker-report`); merged remote branches (`feat/player`, `feat/genre-page`, `feat/series-page`, `feat/episodes-sheet`, `feat/up-next`, `feat/my-list`, `feat/history`) can be deleted |

## 10. Follow-up tasks

1. **6.1 Profile places `NotificationBell`** in its header, left of the settings icon, and drops the placeholder's `headerAction` use.
2. **6.2 Settings toggles** ("New episodes", "Rewards reminders") gate notification types (§8 phase 2 step 4); decide whether they also hide in-app rows.
3. **Push, phase 2** (§8): `expo-notifications`, `push_tokens`, the sending Edge Function, opening a push → deep link.
4. **Supabase:** the `notifications` table and server-side creation (§8) together with `saved_series` (5.1 §8).
5. **Rewards reminders:** define when they're created once Rewards (04) exists.
6. **Device checks:** iOS / Android (Android Back with no history, focus on open / return), **VoiceOver / TalkBack** (row names, "Unread.", announcements), Safari / Firefox, 768 px dark, real hover.
7. **Top bar at 768–870 px** (3.1 §10 item 2, still open): it makes the page 840 px wide at 768.
8. Carry-overs from 5.2 / 5.1: Continue watching and finished series; `watch_progress.hidden_at`; payments / unlocking; pre-existing `act()` warnings; R2 / HLS, catalogue API, 1.5 migration and docs PR.

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions |
| `npm start` / `npm run web` | Expo Go / web at `http://localhost:8081`; starts the local video server on 8090 too |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach the screen:** Profile tab → bell (phones), avatar → Profile → bell (desktop), or `/notifications` directly.

**Reach every row type and state** on a device or browser with nothing stored yet:
- **New episodes** (unread, "2 h ago"): Bengaluru Roommates EP 11–12 → the Player at EP 11 with the Unlock sheet (desktop: the Series page's lock card).
- **Series complete** (read, "3 days ago"): Ghar Wapsi → the Series page.
- **VIP renews tomorrow** (read, "4 days ago") → the coming-soon toast.
- **A newly found row ("Just now"):** in the browser console run
  `s = JSON.parse(localStorage.getItem('onstar.savedSeries')); s.state.savedMeta['monsoon-hearts'].seenReleasedCount = 15; localStorage.setItem('onstar.savedSeries', JSON.stringify(s))`, reload and open Notifications: "Monsoon Hearts EP 16–20 are out". (This needs a stored My List: save or unsave anything first if `onstar.savedSeries` is missing.)
- **Read / unread:** tap a row (its dot goes) or **Mark all read**; the bell's dot and name follow.
- **Empty state:** `localStorage.setItem('onstar.notifications', JSON.stringify({ state: { items: {}, retiredIds: [] }, version: 0 }))` and reload (with no saved series showing new episodes).

**To reset:** `localStorage.removeItem('onstar.notifications')` and reload: the three sample rows come back, with only New episodes unread. Opening New episodes also moved Bengaluru Roommates' seen count; `localStorage.removeItem('onstar.savedSeries')` brings back the sample My List (and its "New EPs"). On a device, clear the app's storage.

---

## Summary

✅ **What was built**
- The Notifications screen (wireframe 5.3): ‹ Back, "Notifications", **Mark all read**, and rows with an unread dot, a bold lead, wrapping text and "2 h ago".
- New episodes and Series complete rows worked out from My List and kept once found, plus a first-run sample of the three wireframe rows.
- Each row deep-links: New episodes → the first new episode (locked → the existing Unlock sheet), Series complete → the Series page, VIP → "Subscription feature is coming soon". Opening a series row also clears My List's "New EPs". Back returns to the list, focused on that row.
- Read on tap, Mark all read with one announcement, an empty state with **Go to Home**, and Back / Android Back / Escape with a Profile fallback.
- A reusable `NotificationBell` (dot, "Notifications, 2 unread"), already in the Profile placeholder.
- Desktop: top bar, `Home › Profile › Notifications`, a 720 px list. Light and dark, 44 px targets, full row names.
- 59 new tests (868 total); lint, typecheck and export clean. Browser-checked at 375 px light and dark, 768 px, and 1440 px light and dark.

⚠️ **Assumptions made**
- New episodes doesn't wait for the viewer to have watched everything (unlike My List's "New EPs").
- Rows are timed when the app first notices them (no release dates in the catalogue yet).
- Pruned ids are remembered so they aren't announced again; Rewards reminder is a type only and opens the Rewards tab.
- On desktop a locked episode lands on the Series page's lock card.

🔲 **Follow-up tasks**
- Your go-ahead to commit, push and open the `feat/notifications` PR.
- 6.1 Profile places `NotificationBell`; 6.2 toggles gate types; push in phase 2.
- Supabase `notifications` table and server-side creation, with `saved_series`.
- Device and screen-reader checks; the shared top bar at 768–870 px.
