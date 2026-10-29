# Feature 6.2 — Settings: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-29
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/settings`, cut from `main` at `a932d80` (6.1 is squash-merged as #14). **Nothing committed or pushed yet**, as asked (§9)
**Status:** Built and verified on web: tests (104 suites, 1,037 tests; 3 of 5 full runs green, the other 2 had one timing-sensitive Up next test fail, §5), lint, typecheck, static export, and a browser check at 375 px in light and dark, 768 px, and 1440 px in light and dark, as a guest, with no session and with a sample signed-in session (§5). **The two Supabase migrations have not been run**, so every profile read returns 400 and every toggle save is reverted (the fixed rule, working as designed). The success path is covered by tests and by device-only saves in the browser. Not run on iOS / Android devices or with VoiceOver / TalkBack (§5).

Decision letters restart at **A for 6.2**. Earlier decisions are written "6.1-M", "3.5-M" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **6.2 Settings** (PDF page 5) | `‹ Settings` with the title centred. Small-caps sections **PLAYBACK** (Autoplay ☑, Video quality `Auto ›`, Data saver ☐), **NOTIFICATIONS** (New episodes ☑, Rewards reminders ☑), **LANGUAGE** (App language `English ›`, Content languages `Hindi, English ›`), **ABOUT** (`Terms · Privacy · Refund policy ›`), **ACCOUNT** (Log out, **Delete account** in red). Footer `Version [x.y.z]`. Toggles drawn as square checkboxes. Notes: "Toggles save instantly to the profile; no Save button." · "Data saver caps video quality on mobile data." |
| Wireframes 6.1 / 6.5 (page 5), 3.2 / 3.5 (page 3), 5.3 (page 4), 1.3 / 1.5 (page 1), desktop pages 6–8 | Row style; 6.5 is its own screen (stubbed); Player chips `1.0× · CC · Auto`; Up next; notification types; "Editable later in Settings"; the desktop footer's Terms · Privacy · Refund policy |
| `docs/feature-6.1-profile-report.md` | Format; §10 item 1 (scope); 6.1-D (`/settings` stub); 6.1-M (focus return); 6.1-O (stack screens draw their own top bar); §10 item 8 (`retry: 1`) |
| 3.2 / 3.5 reports | `useAutoplayNextSetting()` (3.2-H) and **3.5-M** (autoplay off = card without countdown, **Dismiss**); 3.5 §8 step 4 (`profiles.autoplay_next`); 3.2 §10 item 3 (⋯ "Autoplay settings" opens Settings) |
| 5.3 report | §8 phase 2 step 4: `notify_new_episodes`, `notify_rewards`; which types each one gates |
| 1.3 / 1.5 reports | `/terms`, `/privacy` (`LegalScreen`), guests as anonymous users, 1.3 §10 item 1 (no-session launch), the 1.5 column grants |
| `TASKS.md`, codebase | Stub with `backFallback`, `useAuthStore`, `useProfilePreferences` / `useSavePreferences`, Taste picker edit mode, `TasteChip` Space handling, `BottomSheet` (3.3), `Breadcrumb`, `AppTopNav`, `useToast` + live region, `focusWhenReady`, persisted Zustand stores, `expo-constants` installed |
| Expo SDK 57 docs | `expo-network`: in Expo Go, `useNetworkState()`, `CELLULAR` / `WIFI` on phones, `UNKNOWN` on web. `Constants.expoConfig.version` for the app version |
| Your answers to Q1–Q18 | **All eighteen recommendations approved** (§4, marked) |

## 2. What was built

### Behaviour (phones, < 768 px)

| Action | Result |
| --- | --- |
| Open from Profile's Settings icon, the Player's ⋯ menu, or `/settings` | Stack screen: ‹ Back · "Settings" (h1, centred, 18 px). Five sections with level-2 headings drawn in small caps and read in normal case ("Playback"). No bottom tabs. Focus goes to the heading |
| First draw | The device's values (`onstar.settings`, or the defaults) at once; the profile's values replace them when they arrive. No spinner |
| Tap a toggle row (anywhere on the row) | Flips at once, announces once ("Data saver on"), writes that one column to the profile |
| A profile save fails (offline, 400, no row) | The toggle goes back to the last value the profile accepted; the toast says "Couldn't save Data saver. Please try again." |
| Fast repeat taps | One write per setting at a time; only the latest value is queued; nothing is sent if it ends up the same as what was saved |
| No session at all | Saved on the device only, no network call |
| **Autoplay next episode** off | Player and desktop Series page: Up next shows its card without a countdown, with **Play now** and **Dismiss** (3.5-M). Locked next episode → Unlock sheet; swipes and "You finished it" unchanged |
| **Video quality ›** | Bottom sheet "Video quality": Auto / 1080p / 720p / 480p (radio group, 48 px options) and the note "Data saver keeps videos at 480p on mobile data." A pick saves, closes and announces "Video quality: 720p"; × / backdrop / swipe / Escape close without saving |
| **Data saver** on | The Video quality row reads "Auto · 480p on mobile data" (any choice above 480p). On mobile data the Player's chip shows **480p**; on Wi-Fi, web and desktop there's no cap |
| Player quality chip | Shows the effective quality ("Auto", "720p", "480p"); tapping still says "Quality options are coming soon" |
| **New episodes / Rewards reminders** | Saved preference only (for push in phase 2). The in-app Notifications list and the bell count are unchanged |
| **App language ›** | Value "English"; tap → toast "More app languages are coming soon" |
| **Content languages ›** | Same value as Profile's Language row ("Hindi, English", "All languages" when none, nothing while loading or after an error). Opens `/taste-picker?mode=edit&section=languages`: "Content languages" (h1), language chips only, any number (none = all), Go back + Save; Save writes only `languages` and returns |
| **Terms · Privacy · Refund policy ›** | `/legal`: "Terms · Privacy · Refund policy" (h1) and three link rows → the existing `/terms`, `/privacy`, `/refund-policy` |
| **Log out** (signed in with Google) | Dialog "Log out?" · "You can sign in again with Google at any time. Your list and history stay on this device." · **Log out** / **Cancel**. Confirm → `signOut({ scope: 'local' })` → profile caches dropped → `/sign-in` (with Skip). A failure stays in the dialog: "We couldn't log you out. Please try again." |
| **Delete account** (signed in, red) | `/delete-account` stub; Back → Settings |
| Guest or no session | ACCOUNT shows **Sign in** (no Log out, no Delete account) → `/sign-in?from=settings`: no Skip; success and Back return to Settings |
| Footer | "Version 1.0.0" |
| ‹ Back / Android Back / Escape (web) | Back; with nothing behind → Profile. Escape closes an open dialog first |
| Back from any screen opened here | Focus returns to the row that opened it; Back to Profile puts focus on its Settings icon (6.1-M) |
| Relaunch after Log out | Splash → **Sign in** (6.2-M) |

### Unchanged

- **Profile, Notifications, My List, History, For You, Home, the Player, Up next, locks and toasts:** no behaviour change, apart from the items under "Changed on purpose".
- **Taste picker** first launch and Profile's full edit mode: unchanged (their suites pass untouched).
- **Sign in** from first launch and from Profile: unchanged.

### Changed on purpose (approved)

- `/settings` draws `SettingsScreen` instead of the stub; `PENDING_FEATURE_COPY.settings` → `deleteAccount`.
- `useAutoplayNextSetting()` reads the settings store (only its body changed; `PLAYER_DEFAULTS` removed).
- The Player's ⋯ **Autoplay settings** opens Settings instead of a coming-soon toast.
- The quality chip shows the effective quality.
- Profile reads (`useProfilePreferences`, the new settings read) retry once instead of three times.
- A returning user with no session launches into Sign in (1.3 §10 item 1).
- `/terms` and `/privacy` opened by URL fall back to `/legal` when signed in (Sign in otherwise).

### Desktop web (≥ 768 px, proposed, 6.2-O)

- Its own `AppTopNav` (Profile current), as Notifications does; `Home › Profile › Settings`; a 32 px title.
- Sections in a **720 px column** left-aligned at the 24 px gutter (x = 24 at 768; x = 257 at 1440, 7 px left of Profile's 264 because this page's scroll bar takes width); rows 12 px inside; hover tints a row (`#F0F0F3` light).
- The quality picker and the Log out confirmation open as a **centred 440 px dialog**.
- Keyboard: Tab through the rows; **Space or Enter** flips a switch; Escape closes a dialog, then goes Back.

### Data plumbing

- **`onstar.settings`** (Zustand persist): `{ values: AppSettings }`. `saving` (fields being written) is kept in memory only. Stored data is read field by field (`parseSettings`), so old, partial or unknown values fall back to the defaults.
- **Profile:** `useProfileSettings()` reads the five columns (`retry: 1`). `useSettingsSync()` (mounted once in the root layout) copies them into the store, skipping fields being saved, so the Player follows the account on any device. A failed read changes nothing.
- **Saving:** `useSaveSetting()` is the optimistic queue described above; on success it also updates the cached read.
- **Effective quality:** `effectiveQuality(setting, dataSaver, network)` (pure) and `useEffectiveQuality()` (store + `useNetworkKind()` from `expo-network`).
- **Log out:** `logOut()` → `removeQueries` for `profile-preferences` and `profile-settings` → `router.replace('/sign-in')`. Device stores (My List, History, Notifications, likes, progress, settings) stay (6.2-J).
- **New package:** `expo-network ~57.0.3` (`npx expo install`; in Expo Go, no config plugin, no dev build). Jest maps it to `src/test-support/expo-network-mock.ts` (its native listener isn't available in Jest), like `expo-video`.

### File map

| File | Purpose |
| --- | --- |
| `src/features/settings/SettingsScreen.tsx` (+ test) | **New.** Phone header / desktop top bar + breadcrumb, five sections, version, dialogs, toast |
| `src/features/settings/SettingsRows.tsx` | **New.** `SettingsSection`, `SettingsRow` (label · value ›, red variant), `SettingsToggleRow` (checkbox drawn, `role="switch"`, Space on web) |
| `src/features/settings/SettingsDialogs.tsx` | **New.** `QualityPicker` and `LogOutDialog` on 3.3's `BottomSheet` |
| `src/features/settings/use-settings.ts` | **New.** The screen hook: values, announcements, dialogs, Log out, navigation, focus return, Android Back, Escape |
| `src/features/settings/use-save-setting.ts` (+ test) | **New.** Instant save with revert and a per-field queue |
| `src/features/settings/settings-store.ts` (+ test) | **New.** `onstar.settings` |
| `src/features/settings/settings-actions.ts` (+ test) | **New.** Profile read / write, `logOut` |
| `src/features/settings/use-settings-sync.ts` | **New.** `useProfileSettings`, `useSettingsSync` |
| `src/features/settings/use-effective-quality.ts` | **New.** The Player chip's value |
| `src/features/settings/settings.ts` (+ test) | **New.** Pure rules: cap, row value, parsing, version line, account kind |
| `src/features/legal/LegalLinksScreen.tsx` (+ test), `src/app/legal.tsx` | **New.** `/legal` |
| `src/app/delete-account.tsx` | **New.** Stub, Back → Settings |
| `src/constants/settings.ts`, `src/types/settings.ts` | **New.** Defaults, qualities, columns, copy, layout, red colours · types |
| `src/hooks/use-network-kind.ts` | **New.** `expo-network` → `cellular` / `wifi` / `other` / `unknown` |
| `src/test-support/expo-network-mock.ts` | **New.** Jest stand-in |
| `supabase/migrations/20261029000000_profile_settings.sql` | **New.** Five columns, check constraint, column grant (§8) |
| `src/features/player/use-autoplay-next-setting.test.tsx` · `src/features/splash/read-has-session.test.ts` · `src/features/sign-in/SignInFromSettings.test.tsx` · `src/features/taste-picker/TastePickerLanguages.test.tsx` | **New tests** |
| `src/app/settings.tsx` | **Shared:** stub → screen |
| `src/app/_layout.tsx` | **Shared:** `<SettingsSync />` |
| `src/features/player/use-autoplay-next-setting.ts`, `constants/player.ts` | **Shared:** reads the store; `PLAYER_DEFAULTS` and `autoplaySoon` removed |
| `src/features/player/PlayerTopBar.tsx`, `PhonePlayer.tsx`, `features/series/use-series-navigation.ts` | **Shared:** `onOpenSettings` / `openSettings` |
| `src/features/player/SeriesPlayer.tsx`, `constants/series.ts` | **Shared:** effective quality on the chip; `qualityValueLabel` |
| Taste picker: `app/taste-picker.tsx`, `TastePickerScreen.tsx`, `use-taste-picker.ts`, `use-save-preferences.ts`, `save-preferences-action.ts`, `types/taste-picker.ts`, `constants/taste-picker.ts` | **Shared:** `section=languages` (title, no genres, no minimum, writes only `languages`, Back → Settings) |
| Sign in: `app/sign-in.tsx`, `SignInScreen.tsx`, `use-sign-in-actions.ts`, `types/auth.ts` | **Shared:** `settings` origin |
| Splash: `resolve-launch-route.ts`, `types/launch.ts` | **Shared:** no session → Sign in |
| `src/features/legal/LegalScreen.tsx` | **Shared:** fallback `/legal` when signed in |
| `src/hooks/use-profile-preferences.ts`, `src/lib/query-client.ts`, `constants/profile.ts` | **Shared:** `profileQueryRetry`, `PROFILE_QUERY_RETRY`, query key, columns |
| `constants/routes.ts`, `pending-features.ts`, `storage-keys.ts` | **Shared:** `legal`, `deleteAccount`, `languagesEditHref`, `signInFromSettingsHref`; stub copy; `onstar.settings` |
| `package.json`, `package-lock.json` | **Shared:** `expo-network`; Jest mapping |
| `TASKS.md` | 6.2 entry; 6.1 marked merged (#14) |

## 3. Layout and accessibility

- **Phones (< 768 px):** 56 px header; Back 44 × 44 at 8 px; title centred. Section headers 12 px, bold mono, letter-spaced, secondary colour, 20 px above / 6 px below. Rows full width, **52 px**, 16 px inside, hairline below, label 16 px, value 15 px secondary (one line, ellipsis), 16 px chevron. Toggle box 22 × 22, 1.5 px border, filled with a tick when on. Version 13 px, centred. Measured at 375: every row 375 × 52, no horizontal scroll (375 / 375).
- **Red:** `#C62A2F` on white (5.6 : 1) and `#FF6369` on black (7.2 : 1). Measured in dark: `rgb(255, 99, 105)`.
- **Themes:** `useTheme()` throughout. Measured at 375 dark: rows `rgb(0,0,0)`, hairline `#2E3135`, labels white, section headers and version `#B0B4BA`, checked box white with a black tick.
- **Headings:** "Settings" level 1; the five sections level 2; dialog headings level 2; "Terms · Privacy · Refund policy" and "Content languages" level 1 on their screens.
- **Names and roles:**
  - Toggles: `switch` with `aria-checked`, named by the label ("Autoplay next episode", on / off).
  - "Video quality, Auto" (button, opens a dialog); "App language, English" (button); "Content languages, Hindi, English" (link); "Terms, Privacy and Refund policy" (link); "Log out" (button); "Delete account" and "Sign in" (links). The visible label and value are hidden so they aren't read twice.
  - Quality picker: dialog named "Video quality", `radiogroup`, `radio` options with `aria-checked`. Log out: dialog named "Log out?".
  - Player chip: "Quality, coming soon" for Auto (unchanged), "Quality, 720p, coming soon" otherwise.
- **Announcements:** one per change through the always-mounted live region ("Data saver on", "Video quality: 720p"); a failure is a visible toast. While a dialog is open, its own copy of the toast reads instead.
- **Focus:** heading on open; into a dialog's heading on open and back to its row on close; back to the opening row after another screen; Profile's Settings icon after Back.
- **Web keyboard:** Space and Enter flip switches (checked with real keys; the page doesn't scroll); Escape closes a dialog, then goes Back.
- **Motion:** none added (dialogs follow `BottomSheet`'s Reduce Motion rule).

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| **A** | Where settings live | **You chose:** the profile is the source, with a device copy (`onstar.settings`) for instant values, offline use and no session. Five columns (`autoplay_next`, `video_quality`, `data_saver`, `notify_new_episodes`, `notify_rewards`) in a new migration. A failed or offline write reverts and says so; no session saves on the device only; guests write to their anonymous row |
| **B** | Toggle style | **You chose:** the wireframe's square checkbox, exposed as `role="switch"`, named by the label, read on / off |
| **C** | Autoplay off | **You chose:** keep 3.5-M (card, no countdown, Dismiss); swipes, locks and "You finished it" unchanged; ⋯ "Autoplay settings" opens Settings |
| **D** | Video quality | **You chose:** Auto / 1080p / 720p / 480p in a sheet (dialog on desktop); stored only until R2 / HLS; the Player chip shows the effective value and still says "coming soon"; choosing in the Player is later |
| **E** | Data saver | **You chose:** `expo-network` (new package); cap 480p only on `CELLULAR`; row "Auto · 480p on mobile data"; no cap on Wi-Fi, web or desktop |
| **F** | Notification toggles | **You chose:** preference only (push gating in phase 2); in-app list and bell unchanged |
| **G** | App language | **You chose:** the row toasts "More app languages are coming soon"; no column |
| **H** | Content languages | **You chose:** a languages-only edit mode for Settings; Profile keeps its full edit; both show the same value from one query |
| **I** | Terms · Privacy · Refund policy | **You chose:** `/legal` with three links to the existing pages; `LegalScreen`'s fallback works from Settings too |
| **J** | Log out | **You chose:** confirmation dialog; `signOut` clears the session and the profile caches; device stores kept; lands on Sign in; guests (and no session) see Sign in → `/sign-in?from=settings` instead |
| **K** | Delete account | **You chose:** `/delete-account` stub, red row, Back → Settings, hidden for guests |
| **L** | Version | **You chose:** `Constants.expoConfig.version` ("Version 1.0.0" everywhere); build number later (needs `expo-application`) |
| **M** | Splash after Log out | **You chose:** flag + no session → Sign in |
| **N** | Rewards reminders | **You chose:** shown and working while Rewards is coming soon |
| **O** | Desktop | **You chose:** own top bar, `Home › Profile › Settings`, 720 px column, hover tint, dialogs, Space / Enter, Escape |
| **P** | Loading | **You chose:** device values at once, no spinner; profile values replace them unless a save is in flight; `retry: 1` on both profile reads |
| **Q** | Supabase during the check | **You chose:** run both migrations before the check. They weren't run when I checked (still 400), so the browser shows the revert path; the success path is covered by tests and by device-only saves (§5) |
| **R** | Branch | **You chose:** `feat/settings` from `main` at `a932d80` |
| S | Player chip name | Auto keeps the old name "Quality, coming soon" (so the 3.x suites stay untouched); other values read "Quality, 720p, coming soon" |
| T | Retry rule | `profileQueryRetry(client)`: once, unless the client turns retries off (the tests do), so earlier suites don't wait a second |
| U | Log out scope | `signOut({ scope: 'local' })`: this device only; other devices stay signed in |
| V | Languages-only save | Its own write of the `languages` column (`saveLanguagePreferences`), so genres are never overwritten, even when they couldn't be read |
| W | Legal pages opened by URL | Back → `/legal` when there is a session, Sign in otherwise |
| X | Sign in origin | A third origin, `settings`, beside `launch` / `profile` |
| Y | Where the profile sync runs | A small `SettingsSync` in the root layout, so the Player gets the account's values without opening Settings |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **104 suites, 1,037 tests** (932 on `main`; **105 new**: 30 screen, 26 rules, 7 actions, 6 save queue, 4 store, 6 languages-only, 2 Sign in from Settings, 2 legal links, 1 legal fallback, 2 session read, 4 launch route, 2 Player, 1 autoplay hook, 1 Delete stub, plus the `it.each` cases). **5 full runs: 3 all green; 2 with one failure**, both the same test (below) |
| Flaky test | `SeriesScreen.test.tsx` › desktop › "at 0 the next episode plays": the Up next countdown runs at 10 ms a tick and the test waits 1 s for the next episode. It failed in 2 of 5 full runs on this branch, passed 2 of 2 alone and 3 of 3 in a 480-test subset (series, player, for-you, home, settings), and `main` was green in 2 of 2 full runs (932 tests, in a temporary worktree). Likely the extra load of ten more suites starving the timers, but not proven; **left unedited** (§10 item 1) |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors |
| `npx expo export -p web` | Builds; `dist/settings.html`, `legal.html`, `delete-account.html` present |

Browser check (built-in browser, dev server on **8081**). The stored session is an anonymous **guest**. "No session" and "signed in" were shown by putting a state into the **in-memory** auth store (through Metro's module registry); nothing was written to storage. `onstar.*` keys were backed up first and restored at the end (checked identical; the `onstar.watchProgress` key the Player check created was removed). **The Supabase session key was never touched**: Log out was checked with `supabase.auth.signOut` **stubbed in memory**, because a real `signOut` would have revoked the guest's refresh token on the server, and restoring the key afterwards wouldn't bring the account back.

| Check | Result |
| --- | --- |
| 375 light, guest | Matches the wireframe (screenshot): h1 "Settings", five h2 sections, toggles on / off / on / on, "Auto ›", "English ›", ACCOUNT shows Sign in, "Version 1.0.0". All rows 375 × 52, Back 44 × 44, focus on the heading, no horizontal scroll |
| Toggle, guest (real click) | Data saver flipped, "Data saver on" announced, row "Auto · 480p on mobile data"; the profile write returned 400 → reverted, toast "Couldn't save Data saver. Please try again." (screenshot); stored value unchanged |
| Toggle, no session | Stays on; stored in `onstar.settings` |
| Keyboard (real keys) | Space and Enter each flip Autoplay with one announcement; the page doesn't scroll |
| Video quality (real clicks) | Sheet with Auto checked, 48 px options, focus on its heading (screenshot); 720p → closed, "Video quality: 720p", focus back on the row, stored. Escape closes the sheet and stays on Settings |
| Profile reads | `profiles?select=autoplay_next,…` and `select=genres,languages` each tried twice (retry 1), both 400 (columns missing; the body couldn't be read in the pane). Content languages shows no value as a result |
| Autoplay off in the Player | `/player/ceo-secret-bride?ep=2` to the end: "UP NEXT", EP 3 card, **Play now** + **Dismiss**, no countdown, still EP 2 after 6 s (screenshot). On again → "UP NEXT · PLAYING IN 4", Cancel |
| Player chip | "720p" · "Quality, 720p, coming soon" with Data saver on: web reads `unknown`, so no cap (as designed) |
| ⋯ → Autoplay settings (real clicks) | Opens `/settings` showing Autoplay off |
| Signed in (sample) | Log out + red Delete account (screenshot). Delete → `/delete-account` stub, Back → focus on Delete account. Legal → `/legal` with three links → `/privacy` → back. Content languages → languages-only picker (no genres, Hindi + English) → Back, focus on the row. App language → "More app languages are coming soon" |
| Log out (stubbed sign-out, real clicks) | Dialog "Log out?" with focus on its heading (screenshot); failing stub → "We couldn't log you out. Please try again." and stays; succeeding stub → `/sign-in` with Skip; called with `{ scope: 'local' }`; device settings kept |
| Guest Sign in row | `/sign-in?from=settings`: Go back + Continue with Google, no Skip; Back → focus on Sign in |
| 375 dark | Colours as §3; red `rgb(255, 99, 105)` |
| 768 light | 720 px column at x = 24, rows 720 × 52, 12 px inside, 32 px title, breadcrumb Home › Profile. The page is **840 px wide**: the top bar's known 768–870 px issue (3.1 §10 item 2, 5.3 §10 item 7), not this screen |
| 1440 light | Top bar with Profile current, 720 px column at x = 257, no horizontal scroll; quality picker a centred 440 px dialog (screenshot); real Escape closes it with focus back on the row, a second Escape → Profile with **focus on the Settings icon**; real hover tints the row `rgb(240,240,243)` |
| 1440 dark | Screenshot: black rows, white text and boxes, hover tint visible |
| Console | Only Supabase 400s (missing columns) |
| **Not checked** | iOS / Android devices and dev builds (Android Back, native focus moves, the bottom sheet's swipe, safe areas); **VoiceOver / TalkBack**; **the cap on real mobile data** (web can't tell the type; covered by tests); a **real profile save** and a **real Log out** (needs the migrations and a session that can be ended); a real Google session; the desktop Series page with Autoplay off (tests only); Safari / Firefox; 768 dark |

Notes from the browser check:
- Every full page load took 20–60 s in the pane: the dev server took about 26 s to first byte and 22 s for the bundle. That's the machine and dev server under load (tests and the export were running too), not this screen. Client-side navigation was instant.
- A dialog opened by a script `click()` (no real focus on the row) returns focus nowhere on web, because the browser's modal hands focus back to whatever had it. With real clicks, focus returns to the row.

**Tests cover:**
- **Rules:** defaults; qualities; the cap for every quality × network with Data saver on and off; row value; parsing (app keys, columns, junk, field by field); version line; account kind; copy; network mapping.
- **Store:** merge, `applyRemote` skipping fields being saved, only `values` stored, rehydrating old data.
- **Save queue:** optimistic + write + cache update; revert on failure; fast taps (one write, latest only, nothing when equal); a queued write that fails goes back to the last accepted value; same value; no session.
- **Actions:** select / update / eq calls, errors, defaults, languages-only write, `signOut({ scope: 'local' })`.
- **Screen:** headings and order, names, roles, values, initial states, sizes, version, red in light and dark, dark colours, desktop breadcrumb / title / column / padding; each toggle (save + announcement), failure revert, no session, profile values; picker (open, pick, close, cap value, desktop dialog); App language toast; Content languages link and "All languages"; legal; Log out (cancel, success with caches and device settings, failure); Delete; guest / no session Sign in; Back and fallback; focus on open and on return.
- **Shared:** languages-only Taste picker; Sign in from Settings; legal links and fallback; Delete stub; launch route and session read; ⋯ → Settings and the chip in the Player; the autoplay hook.
- **Earlier suites:** all green. Test files changed, and why:
  - `PendingFeatureScreen.test.tsx`: the Settings stub case became the Delete account stub case (Settings is no longer a stub).
  - `LegalScreen.test.tsx`: mocks `@/lib/supabase` (the screen now reads the auth store) and adds the signed-in fallback test.
  - `PlayerScreen.test.tsx`: resets the settings store and network mock; adds the ⋯ → Settings and chip tests.
  - `resolve-launch-route.test.ts`, `SplashScreen.test.tsx`: mock `@/lib/supabase` with a stored session (the launch route now reads it); four launch-route tests added. Their existing expectations are unchanged.

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| `expo-network`'s hook crashed in Jest (no native listener) | Jest maps it to `src/test-support/expo-network-mock.ts`, like `expo-video` |
| React Compiler lint: refs read during render (the screen read refs through the hook's return object) and a self-calling `send` | Destructured the hook's values; real `useRef`s for the dialogs' return focus; the queue's recursion moved into an inner function |
| `retry: 1` on profile reads overrode the tests' "no retries" setting, so two older suites (`use-genre-rails`, `use-for-you-feed`) waited for a retry and failed | `profileQueryRetry(client)` keeps retries off when the client turns them off (6.2-T); those suites pass unedited |
| The launch-route session read first used a lazy `import()`, which Jest can't run, so it silently returned "unknown" in tests | A normal import; the two splash test files mock Supabase |
| A focus test printed a whole host node on failure and ran Jest out of memory | Compares by identity only |
| **Open:** the desktop Up next countdown test fails in some full runs (§5) | Not fixed; see §10 item 1 |
| `aria-checked` reaches native elements as `accessibilityState.checked` | Test helper reads both |
| Typed routes didn't know `/legal`, `/delete-account` | Regenerated by starting the dev server |

## 7. Deviations from this brief (and why)

- **No real profile save or real Log out in the browser:** the migrations aren't run, and a real `signOut` would end the guest's account on the server. Log out ran with a stubbed `signOut`; saves were shown failing (revert) and on the device (no session). Both success paths are covered by tests.
- **Signed-in and no-session states used the in-memory auth store** (as in 6.1).
- **Player chip name for Auto** stays "Quality, coming soon" (6.2-S).
- Not separate questions: 6.2-S to Y.
- **Not committed**, as asked.

## 8. Supabase steps (manual SQL)

Run in **Dashboard → SQL Editor**, in this order. Both are safe to run again.

1. **1.5 Taste picker** (still to run): `supabase/migrations/20261021000000_profile_taste_preferences.sql`. It turns on RLS, adds `genres` / `languages` and the own-row policies. This should also clear the 400s on the Language / Content languages reads.
2. **6.2 Settings:** `supabase/migrations/20261029000000_profile_settings.sql`:
   ```sql
   alter table public.profiles
     add column if not exists autoplay_next boolean not null default true,
     add column if not exists video_quality text not null default 'auto',
     add column if not exists data_saver boolean not null default false,
     add column if not exists notify_new_episodes boolean not null default true,
     add column if not exists notify_rewards boolean not null default true;
   -- plus a check constraint: video_quality in ('auto','1080p','720p','480p')
   grant update (autoplay_next, video_quality, data_saver, notify_new_episodes, notify_rewards)
     on public.profiles to authenticated;
   ```
3. **Check:** open Settings, flip Data saver, reload: it stays on, and in Table Editor → `profiles` the row (guest or Google) shows `data_saver = true`.
4. **Push (phase 2, 5.3 §8):** the sender reads `notify_new_episodes` (gates `newEpisodes` and `seriesComplete`) and `notify_rewards` (gates `rewardsReminder`) before sending.
5. **6.5 Delete account:** an Edge Function with the service role that deletes the `auth.users` row (cascades to `profiles` and the tables in 5.x §8), called after the DELETE confirmation; then the app signs out like Log out.
6. Still open from earlier: `notifications`, `saved_series`, `watch_progress` + `hidden_at`, `episode_unlocks`, episode details, `display_name` / `avatar_url` (6.1 §8).

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `git switch main` → `git pull --ff-only` (to `a932d80`, 6.1 as #14) → `git switch -c feat/settings` |
| This branch | **Not committed** (as asked). Working tree: 37 modified (incl. `TASKS.md`), 28 new files (14 in `src/features/settings/`) plus this report. Nothing from `dist/`. `docs/OnStar_Wireframes.pdf` is untracked (left as it was) |
| When you say so | `git add -A -- . ':!docs/OnStar_Wireframes.pdf'` → `git commit -m "feat(settings): Settings (6.2) with instant-save toggles, video quality and Data saver, languages, Log out and legal links"` → `git push -u origin feat/settings` |
| Pull request | https://github.com/azonova-technologies/onstar-app/compare/main...feat/settings → **Create pull request** → **Squash and merge** |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/settings` |
| Clean-up | `feat/profile` (in `main` as #14): `git branch -D feat/profile` and `git push origin --delete feat/profile`. Still listed in 6.1 / 5.3: local `feat/notifications`, `feat/history`, the 1.5 docs branch, merged remote branches |

## 10. Follow-up tasks

1. **Flaky desktop Up next test** (`SeriesScreen.test.tsx`, "at 0 the next episode plays", §5): find out whether this branch makes it slower or it's only load; if load, give its `waitFor` a longer timeout. Check before the PR's CI run.
2. **Run the two migrations** (§8 steps 1–2), then check a real save, a revert (offline) and a reload in the browser.
3. **6.5 Delete account** fills `/delete-account` (type DELETE, the Edge Function in §8 step 5, then sign out).
4. **Video quality for real** once R2 / HLS has renditions: pick the rendition from `useEffectiveQuality()`; a quality choice in the Player.
5. **Push (phase 2):** gate on the two `notify_*` columns.
6. **App language:** i18n, then a real picker and an `app_language` column.
7. **Build number** in the version line with `expo-application` when builds go through EAS.
8. **Guest → Google with `linkIdentity`** (6.1 §10 item 4): Sign in from Settings has the same separate-account behaviour today.
9. **Device checks:** iOS / Android (sheet swipe, Android Back, focus), **VoiceOver / TalkBack** (switch names and states, dialog focus), the cap on real mobile data, Safari / Firefox, 768 dark.
10. **Top bar at 768–870 px** (3.1 §10 item 2): still makes the page 840 px wide at 768.
11. Carry-overs from 6.1 §10 and 5.3 §10.

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions (now includes `expo-network`) |
| `npm start` / `npm run web` | Expo Go / web at `http://localhost:8081`; starts the local video server on 8090 too |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach the screen:** Profile → Settings icon, the Player's ⋯ → Autoplay settings, or `/settings`.

**See each state:**
- **Guest:** Skip at first launch; ACCOUNT shows Sign in.
- **Signed in:** Continue with Google; ACCOUNT shows Log out and Delete account.
- **Instant save:** needs the migrations (§8); without them each toggle reverts with "Couldn't save … Please try again."
- **Autoplay off:** turn it off, play an episode to the end: the Up next card has Dismiss and no countdown.
- **Data saver cap:** on a phone on mobile data, the Player chip reads 480p; the Settings row always shows "· 480p on mobile data" while it's on.

---

## Summary

✅ **What was built**
- The Settings screen (wireframe 6.2): five sections, checkbox-style switches that **save instantly** (one announcement each, revert with a message on failure), and the version.
- **Autoplay next episode** drives the Player and Up next (no countdown when off); the Player's ⋯ opens Settings.
- **Video quality** picker (Auto / 1080p / 720p / 480p) and **Data saver** (480p on mobile data, via `expo-network`), shown on the Player's chip.
- **New episodes / Rewards reminders** saved for push.
- **App language** ("coming soon"), **Content languages** (a languages-only picker, same value as Profile).
- **Terms · Privacy · Refund policy** links, **Log out** with a confirmation, a **Delete account** stub; guests get Sign in instead.
- After Log out, the next launch opens Sign in.
- Desktop: `Home › Profile › Settings`, 720 px column, centred dialogs. Light and dark, 52 px rows, full names, focus back where you were.
- 105 new tests (1,037 total); lint, typecheck and export clean. One older timing-sensitive test failed in 2 of 5 full runs (§5). Browser-checked at 375 px light and dark, 768 px, and 1440 px light and dark, as guest, no session and sample signed in.

⚠️ **Assumptions made**
- Settings live on the profile, with a copy on the device; nothing reaches the server until the migrations run.
- Video quality and Data saver change labels only until videos have renditions.
- Log out keeps this device's My List, History and Notifications.
- Rewards reminders is shown although Rewards isn't built.

🔲 **Follow-up tasks**
- Look at the flaky desktop Up next test; run the two migrations; then your go-ahead to commit, push and open the `feat/settings` PR.
- 6.5 Delete account; real quality switching with R2 / HLS; push gating; i18n.
- Device and screen-reader checks.
