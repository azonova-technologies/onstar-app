# Feature 6.1 — Profile: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-29
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/profile`, cut from `main` at `1a104c2` (5.3 is squash-merged as #13). **Nothing committed or pushed yet**, as asked (§9)
**Status:** Built and verified on web: tests (94 suites, 932 tests, 2 full runs green), lint, typecheck, static export, and a browser check at 375 px in light and dark, 768 px, and 1440 px in light and dark, in both the guest and signed-in states (§5). My wallet, Purchase history and Rewards only show coming-soon toasts (demo constraint). Log out waits for 6.2. Not run on iOS / Android devices or with VoiceOver / TalkBack (§5).

Decision letters restart at **A for 6.1**. Earlier decisions are written "5.3-L", "1.5-B" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **6.1 Profile** (PDF page 5) | **Profile** (left) · bell · sliders icon; PHOTO circle, **[Name]**, a secondary line, an outlined **Edit**; rows with full-width hairlines and chevrons: My wallet, Purchase history, Rewards, Language "Hindi ›", Feedback, Share OnStar; bottom tabs with Profile active. Note: "Guest view: same screen with a Sign in card instead of the name." |
| Your brief | The secondary line is the **signed-in Gmail address**, not `+91 98XXX XXX10`; no phone number and no OTP anywhere. My wallet / Purchase history / Rewards → "<Feature> is coming soon" toasts, rows fully visible and tappable. Log out waits for 6.2. Coins / balance are production-only |
| Wireframes **6.2 / 6.3 / 6.4** (page 5) | Settings (Log out, App language "English", Content languages "Hindi, English"), Edit profile (photo, name, email), Feedback: the destinations stubbed here (6.1-D) |
| Wireframe **5.3** (page 4) + `docs/feature-5.3-notifications-report.md` | `NotificationBell` to place (§10 item 1), dropping the placeholder's `headerAction` (5.3-L); guests get the same device list (5.3-Q); report format |
| Desktop pages 6–8 | Top bar with a round avatar on the right, breadcrumb style, 960 px column. No desktop Profile is drawn, so its layout is proposed (6.1-H) |
| Wireframes **1.3 / 1.5** (page 1) + their reports | Google is the only provider; Skip makes an anonymous Supabase user (`is_anonymous`); 1.3 §10 item 2 (Google while a guest creates a separate account); 1.5's languages on `profiles.languages`, "Editable later in Settings"; `TasteChipGroup`, `useSavePreferences` |
| 5.1 / 5.2 / 3.x reports, `TASKS.md` | `useToast` + always-mounted live region, `focusWhenReady` (3.3-K), `pressableOpacity`, `Breadcrumb` (2.5), 720 px desktop column (5.2-K), For You's share code (2.2) |
| Your answers to Q1–Q14 | **All fourteen recommendations approved** (§4, marked) |

## 2. What was built

### Behaviour (phones, < 768 px)

| Action | Result |
| --- | --- |
| Open the Profile tab (or `/profile`) | 56 px header: "Profile" (level 1, 22 px, left) · **bell** · **Settings** (sliders). Then the identity block and six rows. No forced focus on a tab switch, as on the other tabs |
| Signed in (Google) | 64 px photo circle (Google `avatar_url`), **name** (Google `full_name`), **email** underneath, **Edit** (outlined, 44 tall) |
| No Google photo, or it fails to load | Initials in a filled circle ("PS"), hidden from screen readers |
| No Google name | The email on the name line, no second line, initial from the email |
| Guest (anonymous) or no session | **Sign in card** instead of the name: person icon, "You're watching as a guest" (level 2), "Sign in with Google to keep your list, history and coins on every device.", a filled **Sign in** button. No Edit. All six rows and the bell stay |
| Session still restoring | A spinner where the identity goes ("Loading your profile"); the rows are drawn |
| **Bell** | Red dot while anything is unread; "Notifications, 1 unread"; opens `/notifications` (5.3) |
| **Settings** icon | `/settings` stub (6.2 fills it) |
| **Edit** | `/edit-profile` stub (6.3) |
| **Sign in** (guest) | `/sign-in?from=profile`: Back and **no Skip**; success returns to Profile (no Taste picker); Back / nothing behind → Profile |
| **My wallet** · **Purchase history** · **Rewards** | Toast and live region: "Wallet feature is coming soon", "Purchase history feature is coming soon", "Rewards feature is coming soon". No navigation |
| **Language** | Value on the right: the Taste picker's content languages in catalogue order ("Hindi, English"), "All languages" when none are saved, nothing while loading or after an error. Opens `/taste-picker?mode=edit` |
| Taste picker in edit mode | Starts from the saved picks (waits for them; the defaults after an error); **Go back** instead of Skip; **Save** instead of Continue; Save → back to Profile with the new value; a failed save stays, says "We couldn't save your changes. Please try again." and can be retried |
| **Feedback** | `/feedback` stub (6.4) |
| **Share OnStar** | Native share sheet on iOS / Android; on web the Web Share API, else copy the link. Message "Watch short dramas on OnStar: <url>", link to Home. "Link copied" / "Couldn't share OnStar." / nothing when cancelled |
| Back from any of those screens | Focus returns to the control that opened it (bell, Settings, Edit, Sign in, Language, Feedback) |
| Stubs opened by URL | Back → Profile |

### Unchanged

- **My List, History, Notifications, the Player, locks, toasts:** no behaviour change; all earlier suites green, none edited except where §2 "Changed on purpose" says.
- **Sign in and Taste picker from first launch:** unchanged (Skip, Taste picker, Home). Their original suites pass untouched.
- **For You's Share:** same API and copy; its suite passes untouched.

### Changed on purpose (approved)

- **Profile route** draws `ProfileScreen` instead of `PendingFeatureScreen` + `headerAction` (5.3-L → 6.1). `headerAction` is removed from `PendingFeatureScreen` (no other users) and `PENDING_FEATURE_COPY.profile` with it.
- **Sign in** takes an `origin` (`launch` | `profile`) from `?from=profile` (6.1-J).
- **Taste picker** takes a `mode` (`onboarding` | `edit`) from `?mode=edit` (6.1-C).

### Desktop web (≥ 768 px, proposed, 6.1-H)

- The shared top bar (drawn by the tabs layout) with the **avatar shown as current**; no top-bar link selected.
- `Home › Profile` breadcrumb (2.5's `Breadcrumb`), then a 32 px "Profile" title with the **bell and Settings on the right**.
- Identity and rows in a **720 px column**, left-aligned at the 24 px gutter (x = 264 at 1440, x = 24 at 768), rows 12 px inside; hover tints a row (`#F0F0F3` light).
- No bell in the top bar (not drawn); the top-bar avatar keeps its person icon until 6.3.

### Data plumbing

- **Identity** (6.1-A): `identityFor(session, status)` reads `useAuthStore`. Guest = no session or `user.is_anonymous`. Name = `user_metadata.full_name` → `name`; photo = `avatar_url` → `picture`; email = `user.email`. When 6.3 stores a name and photo on `profiles`, only `use-profile.ts` / `identityFor` change.
- **Language value**: `useProfilePreferences()` (1.5's query). The edit-mode Save goes through 1.5's `useSavePreferences`, which seeds that query, so Profile shows the new value without a refetch.
- **Share**: For You's Web Share / clipboard / textarea logic moved into `src/lib/share-link.ts` (`appLinkUrl`, `shareLink`, `shareLinkOnWeb`); `share-series.ts` keeps its exports and wraps it. `ShareResult` moved to `types/share` and is re-exported from `types/for-you`.
- No new store, no new storage key, no new query, no new packages, no network calls added.

### File map

| File | Purpose |
| --- | --- |
| `src/features/profile/ProfileScreen.tsx` (+ test) | **New.** Phone header / desktop breadcrumb + title, identity area, rows, toast and live region |
| `src/features/profile/ProfileIdentity.tsx` | **New.** Photo · name / email · Edit |
| `src/features/profile/ProfileAvatar.tsx` | **New.** Google photo or initials; falls back on error |
| `src/features/profile/GuestSignInCard.tsx` | **New.** The guest card |
| `src/features/profile/ProfileRow.tsx` | **New.** Label · value › row |
| `src/features/profile/profile.ts` (+ test) | **New.** Pure rules: identity, initials, language value, row names and roles |
| `src/features/profile/use-profile.ts` | **New.** The screen hook: identity, value, toasts, share, navigation, focus return |
| `src/constants/profile-screen.ts` | **New.** `PROFILE_ROWS`, `PROFILE_COPY`, `PROFILE_LAYOUT`, `ONSTAR_SHARE_PATH` (the existing `constants/profile.ts` stays for the Supabase table) |
| `src/types/profile.ts` · `src/types/share.ts` | **New.** `ProfileIdentity`, `ProfileRow`, `ProfileFocusTarget` · `ShareResult` |
| `src/components/icons/SlidersIcon.tsx` | **New.** Settings icon drawn with views |
| `src/lib/share-link.ts` (+ test) | **New.** Generic share, pulled out of For You |
| `src/app/settings.tsx` · `edit-profile.tsx` · `feedback.tsx` | **New.** Stubs on `PendingFeatureScreen`, Back → Profile |
| `src/app/(tabs)/profile.tsx` | **Shared:** draws `ProfileScreen` |
| `src/components/PendingFeatureScreen.tsx` (+ test) | **Shared:** `backFallback` added, `headerAction` removed |
| `src/components/icons/ChevronIcon.tsx` | **Shared:** `right` direction added |
| `src/features/notifications/NotificationBell.tsx` | **Shared:** optional `buttonRef` and `onOpen` (focus return) |
| `src/features/onboarding/OnboardingButton.tsx` | **Shared:** optional `buttonRef` (focus return to Sign in) |
| `src/app/sign-in.tsx`, `SignInScreen.tsx`, `use-sign-in-actions.ts`, `types/auth.ts` (+ new `SignInFromProfile.test.tsx`) | **Shared:** `origin` = `profile` hides Skip and returns to Profile |
| `src/app/taste-picker.tsx`, `TastePickerScreen.tsx`, `use-taste-picker.ts`, `types/taste-picker.ts`, `constants/taste-picker.ts` (+ new `TastePickerEdit.test.tsx`) | **Shared:** edit mode |
| `src/features/for-you/share-series.ts`, `src/types/for-you.ts` | **Shared:** wraps `share-link`; re-exports `ShareResult` |
| `src/constants/routes.ts` | **Shared:** `settings`, `editProfile`, `feedback`, `signInFromProfileHref`, `tastePickerEditHref` |
| `src/constants/pending-features.ts` | **Shared:** Settings / Edit profile / Feedback copy; `profile` removed |
| `TASKS.md` | 6.1 entry; 5.3 marked merged (#13) |

## 3. Layout and accessibility

- **Phones (< 768 px):** 56 px header (title at the 16 px gutter; bell and Settings 44 × 44, ending 4 px from the edge). Identity block 16 px inside: 64 px circle, name 18 px bold, email 14 px secondary (one line each, ellipsis), Edit 61 × 44. Guest card: 16 px radius, 1.5 px border, Sign in 52 tall. Rows: full width, **52 px** tall, 16 px inside, hairline below, label 16 px, value 15 px secondary (one line), 16 px chevron. Measured at 375: rows 375 × 52, no horizontal scroll (375 / 375).
- **Themes:** `useTheme()` throughout. Measured at 375 dark: rows `rgb(0,0,0)`, hairline `#2E3135`, title white, email `#B0B4BA`, initials circle `#212225`, Edit border white. Light: rows white, hairline `#E0E1E6`. Guest card border `backgroundSelected`; Sign in inverts (black on light, white on dark).
- **Headings:** "Profile" level 1; "You're watching as a guest" level 2.
- **Names:**
  - Header: bell "Notifications, 1 unread" / "Notifications"; "Settings".
  - Identity: photo "Profile photo" (role image); "Edit profile"; "Sign in".
  - Rows: "My wallet, coming soon", "Purchase history, coming soon", "Rewards, coming soon" (buttons); "Language, Hindi, English" and "Feedback" (links); "Share OnStar" (button). The visible label and value are hidden so they aren't read twice.
- **Announcements:** one per action through the always-mounted live region: the three coming-soon messages, "Link copied", "Couldn't share OnStar."
- **Focus:** none forced on opening the tab; after Back, to the control that opened the screen (remembered outside the component, used once).
- **Web keyboard:** Tab order (desktop) breadcrumb Home → bell → Settings → Edit / Sign in → the six rows.
- **Motion:** none added.

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| **A** | Identity data | **You chose:** the email (Gmail) on the second line, no phone number or OTP; name from Google `full_name` / `name`, photo from `avatar_url` / `picture`; **initials** as the photo fallback (also when the photo fails); 6.3 takes over the source later |
| **B** | Guest card | **You chose:** person icon, "You're watching as a guest" (h2), body, a filled Sign in → `/sign-in?from=profile`; no Edit; every row and the bell stay; no session shows the same card |
| **C** | Language row | **You chose:** content languages from 1.5, joined in catalogue order, "All languages" when none; the tap opens the Taste picker in edit mode (saved picks, Back + Save, returns) |
| **D** | Edit, Settings, Feedback | **You chose:** stub routes `/edit-profile`, `/settings`, `/feedback` on `PendingFeatureScreen`, Back → Profile |
| **E** | Share OnStar | **You chose:** native `Share`; Web Share → copy on web; link to Home (`ONSTAR_SHARE_PATH`); "Watch short dramas on OnStar: <url>"; "Link copied" / "Couldn't share OnStar." / nothing on cancel |
| **F** | Log out | **You chose:** nothing in 6.1; it comes with 6.2 (`/settings` stub) |
| **G** | Coming-soon copy | **You chose:** "Wallet feature is coming soon", "Purchase history feature is coming soon", "Rewards feature is coming soon"; the Rewards row toasting beside a Rewards tab is fine |
| **H** | Desktop | **You chose:** one 720 px column, `Home › Profile`, 32 px title with bell and Settings on the right, avatar as the way in; no bell in the top bar; top-bar avatar keeps its icon |
| **I** | Coins / balance | **You chose:** none on Profile; My wallet's toast covers it |
| **J** | Sign in from Profile | **You chose:** no Skip; success and Back return to Profile; first launch unchanged |
| **K** | Guest → Google upgrade | **You chose:** keep today's sign-in (it still creates a new account); `linkIdentity` is a follow-up (§10) |
| **L** | Missing Google name / photo | **You chose:** the email as the name line, initials from it |
| **M** | Focus | **You chose:** none on a tab switch; back to the opening control after Back |
| **N** | Branch | **You chose:** `feat/profile` from `main` at `1a104c2` |
| O | Top bar on desktop | Profile **doesn't draw its own** `AppTopNav`: on a tab screen the tabs layout already draws it (a second one was stacked under it at first, §6) |
| P | Edit-mode save failure | Stays on the picker with a message and can be retried (first launch still moves on to Home after 2.5 s, 1.5) |
| Q | Row roles | Rows that open a page (Language, Feedback) are links; rows that act in place (the coming-soon three, Share) are buttons |
| R | Placeholder `headerAction` | Removed with its only use (5.3-L ends here) |
| S | Share code | Pulled out of For You into `lib/share-link.ts` rather than copied |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **94 suites, 932 tests passed** (868 on `main`; **64 new**: 18 rules, 28 screen, 4 share, 4 Sign in from Profile, 6 Taste picker edit, 4 placeholder / stubs). 2 full runs, both green |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors |
| `npx expo export -p web` | Builds; `dist/profile.html`, `settings.html`, `edit-profile.html`, `feedback.html` present |

Browser check (built-in browser, dev server on **8081**). The pane was hidden for most of the check, so many results were read from the DOM, and some taps used DOM `click()`. The pane's stored session is an anonymous guest. The **signed-in state was shown by putting a sample Google session into the in-memory auth store** (through Metro's module registry); nothing was written to storage and the Supabase session key wasn't touched. A real Google sign-in wasn't done.

| Check | Result |
| --- | --- |
| 375 light, guest | Screenshot matches the wireframe with the guest card: h1 "Profile", h2 guest title, bell 44 × 44 "Notifications, 1 unread" with dot, Settings 44 × 44, Sign in 309 × 52, rows 375 × 52, no horizontal scroll |
| Coming-soon rows | Each shows its message in the toast and live region; URL stays `/profile` |
| Share OnStar | Real click: Web Share missing and clipboard refused in this pane → textarea copy of `http://localhost:8081/home` → "Link copied" toast (screenshot). A DOM `click()` (no user gesture) → "Couldn't share OnStar." |
| Settings / Edit / Feedback | `/settings`, `/edit-profile`, `/feedback` stubs with their headings; Back → Profile with focus on Settings / "Edit profile" / Feedback |
| Language | `/taste-picker?mode=edit`: Go back + Save, Hindi + English picked (the saved picks couldn't load, below, so the defaults); Back → focus on Language |
| Sign in | `/sign-in?from=profile`: "Sign in to keep watching", Go back and Continue with Google, **no Skip**; Back → focus on Sign in |
| Bell | `/notifications`; Back → focus on the bell |
| Signed in (sample session) | "Priya Sharma" · "priya.sharma@gmail.com" · Edit 61 × 44 · photo 64 × 64 drawn (zoomed screenshot); unreachable photo host → initials "PS" at once; no name → email on the name line, initial "P", no second line |
| 375 dark | Colours as §3 |
| 1440 light | One top bar (after the §6 fix), no tab selected, avatar shown as current; `Home › Profile`; header and rows 720 px at x = 264; title 32 px; bell and Settings at the column's right; rows 12 px inside; hover `rgb(240,240,243)` (synthetic pointer event); Home crumb → `/home`; avatar → `/profile`; DOM Tab order as §3 |
| 1440 dark | Top bar and rows black, title white, guest border `#2E3135`, Sign in white (after a reload, below) |
| 768 | After a reload: 720 px column at x = 24, no horizontal scroll (768 / 768) |
| Console | Only Supabase 400s from the stored guest token (seen in 5.3 too; not this feature) |
| Storage | `onstar.*` keys backed up first; nothing had to be cleared; unchanged at the end (checked). The Supabase session key wasn't touched |
| **Not checked** | iOS / Android devices and dev builds (native share sheet, Android Back, native focus moves, safe areas); **VoiceOver / TalkBack**; a real Google sign-in from the guest card (popup, return to Profile); the Language value in the browser (the guest token's profile read returns 400, so no value showed; covered by tests); a real Save in edit mode; **real key presses** (Enter on a row; the pane was hidden) and real mouse hover; screenshots at 768 / 1440 (the pane was hidden); Safari / Firefox; 768 dark |

Notes from the browser check:
- Changing the emulated width or theme in the hidden pane didn't always reach the app until a reload (the shared `useLayoutMetrics` / colour-scheme hooks used by every screen, not Profile).
- When the profile read fails, edit mode shows its spinner while React Query retries (default 3 retries, about 7 s) before starting from the defaults.
- The dev server never answers a request for a missing file, so a photo URL like `http://localhost:8081/missing.jpg` stays loading (no error event) and shows an empty circle. A real 404 or an unreachable host does fall back to initials.

**Tests cover:**
- **Rules:** identity for restoring / no session / anonymous / Google (name, `name`, `picture`, no name, nothing, non-text metadata); initials (two words, three words, one word, email, Devanagari, empty); language value (order, one, none, loading); row order, names, roles and toast copy.
- **Screen:** header (h1, bell count and badge, Settings; 44 × 44); bell and Settings targets; signed in (name, email, no "+91", Edit → stub, initials hidden, photo named, photo error → initials, no-name fallback); guest (card h2, body, no Edit, six rows, bell; Sign in → `?from=profile`; no session); restoring; each coming-soon row (toast + live region, no navigation); Language value, "All languages", no value while loading, edit-mode link; Feedback; Share (content, copied / failed / cancelled); focus return used once; phone, desktop and dark layout; the tab route.
- **Shared:** Sign in from Profile (no Skip, back to Profile with and without history, first launch unchanged); Taste picker edit (saved picks, Back + Save, save + cache + return, failure + retry, Back to Profile, waiting for picks, first launch unchanged); `backFallback`; the three stubs; `share-link` (app link, native sheet, cancel / fail, web share / copy / fail).
- **Earlier suites:** all green; none of their test files changed except `PendingFeatureScreen.test.tsx` (4 tests added).

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| **Desktop:** two top bars stacked (the tabs layout already draws one on wide tab screens, and Profile drew its own like Notifications does) | Profile no longer draws `AppTopNav` (6.1-O). Found in the browser at 1440 (content started at y = 130) |
| Focus return to Sign in pointed at a wrapper `View`, which can't take focus on web | `OnboardingButton` takes an optional `buttonRef`; the button itself is the target |
| `role="list"` on the rows container had no list items under it | Removed |
| The photo `View` with `role="img"` wasn't an accessibility element on native | `accessible` added |
| Typed routes didn't know the three new stub routes | Regenerated by starting the dev server; typecheck clean |
| Tests: RNTL has no `UNSAFE_getByType` / `level` filter here; `unmount` must be awaited | The image is found by test id with a native-shaped error event; heading level read from `aria-level`; `await screen.unmount()` |

## 7. Deviations from this brief (and why)

- **Signed-in browser check used a sample in-memory session** (§5), since a Google sign-in can't be completed in the pane.
- **No own top bar on desktop** (6.1-O): the plan said "the shared top bar"; it is shown, drawn once by the tabs layout.
- **Edit-mode failure stays and retries** (6.1-P), row roles (6.1-Q), `headerAction` removed (6.1-R) and the share code pulled out (6.1-S); none were separate questions.
- **Shared changes** beyond the plan's list: `OnboardingButton.buttonRef`, `NotificationBell.buttonRef` / `onOpen`, `ChevronIcon` `right` (all optional and additive).
- **Not committed**, as asked.

## 8. Supabase steps (manual)

Nothing has to run for 6.1 to work. Notes for what comes next:

1. **Content languages** come from `profiles.languages` (1.5's migration, still to be run once: `supabase/migrations/20261021000000_profile_taste_preferences.sql`). Edit mode writes the same columns through the same update grant, so no new policy is needed.
2. **Guest → Google upgrade (6.1-K follow-up):** turn on **Authentication → Sign In / Providers → Allow manual linking** in the dashboard. Then, for an anonymous user, call `supabase.auth.linkIdentity({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } })` instead of `signInWithOAuth`, so the user id (and its profile row, coins and picks) stays the same. If Google answers `identity_already_exists`, fall back to a normal sign-in and say the guest data stays on this device.
3. **Name and photo (6.3):**
   ```sql
   alter table public.profiles
     add column if not exists display_name text,
     add column if not exists avatar_url text;
   -- Let viewers edit only these two (plus the taste columns from 1.5).
   grant update (display_name, avatar_url) on public.profiles to authenticated;
   ```
   Fill them from `auth.users.raw_user_meta_data ->> 'full_name'` / `'avatar_url'` in `handle_new_user` (and on first Google link), then point `identityFor` at the profile row, keeping Google's values as the fallback. Photos go to a `avatars` storage bucket with a per-user folder policy (6.3's note: "Photo goes to storage; the profile keeps the URL").
4. Still open from earlier: `notifications`, `saved_series`, `watch_progress` + `hidden_at`, `episode_unlocks`, episode details, the 1.5 migration (5.3 §8 and before).

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `git switch main` → `git pull --ff-only` (to `1a104c2`, 5.3 as #13) → `git switch -c feat/profile` |
| This branch | **Not committed** (as asked). Working tree: 20 modified (incl. `TASKS.md`), 20 new files (9 of them in `src/features/profile/`) plus this report. Nothing from `dist/` |
| When you say so | `git add -A` → `git commit -m "feat(profile): Profile (6.1) with guest Sign in card, Language edit, Share OnStar and coming-soon rows"` → `git push -u origin feat/profile` |
| Pull request | https://github.com/azonova-technologies/onstar-app/compare/main...feat/profile → **Create pull request** → **Squash and merge** |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/profile` |
| Clean-up | Local `feat/notifications` (in `main` as #13): `git branch -D feat/notifications`. Still listed in 5.3: local `feat/history`, the 1.5 docs PR, merged remote branches |

## 10. Follow-up tasks

1. **6.2 Settings** fills `/settings`: Log out (with the session cleared and back to Sign in), Delete account (6.5), App language, Content languages (reuse the Taste picker's edit mode), the notification toggles (5.3 §10 item 2).
2. **6.3 Edit profile** fills `/edit-profile`: name and photo on `profiles` (§8 step 3), email shown read-only (no phone, no OTP); then `identityFor` reads the profile row and the top-bar avatar shows the photo / initials.
3. **6.4 Feedback** fills `/feedback`.
4. **Guest → Google with `linkIdentity`** (6.1-K, §8 step 2), with the `identity_already_exists` fallback; check it on a device and in the web popup.
5. **Share link:** swap `ONSTAR_SHARE_PATH` / `appLinkUrl` for the store or landing-page link once there is one.
6. **Production:** My wallet, Purchase history, Rewards (and the coin balance).
7. **Device checks:** iOS / Android (share sheet, Sign in from Profile, focus return), **VoiceOver / TalkBack** (row names, "coming soon", the guest card), Safari / Firefox, real hover and keys, 768 dark.
8. Shared hooks: emulated width / theme changes not reaching `useLayoutMetrics` / the colour scheme without a reload in the hidden pane (check in a real browser window); consider `retry: 1` for the profile query so edit mode doesn't wait about 7 s when the read fails.
9. Carry-overs from 5.3 §10.

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions |
| `npm start` / `npm run web` | Expo Go / web at `http://localhost:8081`; starts the local video server on 8090 too |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach the screen:** the Profile tab (phones), the avatar in the top bar (desktop), or `/profile`.

**See each state:**
- **Guest:** tap Skip on Sign in at first launch (an anonymous user), then Profile.
- **Signed in:** Continue with Google at first launch (needs Google set up in Supabase, 1.3 §8). From the guest card, Sign in creates a separate account until §10 item 4.
- **Language value:** needs the 1.5 migration and a working session; change it from the row and Save.
- **Coming-soon rows / Share / stubs:** tap them; every message shows in the toast.

---

## Summary

✅ **What was built**
- The Profile screen (wireframe 6.1): "Profile" with the **bell** (5.3) and a **Settings** icon; photo, name and the **signed-in email** (no phone number) with **Edit**; six rows with hairlines and chevrons.
- A **guest Sign in card** instead of the name; Sign in from Profile has no Skip and comes back to Profile.
- **My wallet, Purchase history, Rewards** show "… feature is coming soon" (toast and live region) and stay tappable.
- **Language** shows the content languages and opens the Taste picker in a new **edit mode** (saved picks, Save, back to Profile).
- **Share OnStar** through the native sheet or Web Share / copy link.
- Stub routes for **Settings, Edit profile, Feedback**, ready for 6.2–6.4.
- Desktop: `Home › Profile`, a 720 px column under the shared top bar. Light and dark, 44 px targets, full names, focus back on the opening control.
- 64 new tests (932 total); lint, typecheck and export clean. Browser-checked at 375 px light and dark, 768 px, and 1440 px light and dark, guest and (sample) signed in.

⚠️ **Assumptions made**
- Name and photo come from Google's sign-in data until 6.3 stores them.
- Signing in from the guest card still creates a new account (no `linkIdentity` yet).
- Share links point to this app's Home until store links exist.
- Edit mode keeps the 3-genre minimum and stays on the screen after a failed save.

🔲 **Follow-up tasks**
- Your go-ahead to commit, push and open the `feat/profile` PR.
- 6.2 Settings (Log out), 6.3 Edit profile (name / photo on `profiles`), 6.4 Feedback.
- Guest → Google with `linkIdentity`; device and screen-reader checks.
