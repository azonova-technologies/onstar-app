# Feature 6.5 — Delete account: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-11-02
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/delete-account`, cut from `main` at `0c74720` (6.4 is squash-merged as #17). committed as `517a7f2` and pushed for review at your go-ahead (§9)
**Status:** Built and verified on web: tests (121 suites, 1,334 tests; 3 full runs green before the last one-line Feedback fix, and a 4th full run green on the final code), lint, typecheck, static export, and a browser check at 375 px in light and dark, 768 px, and 1440 px in light and dark, with no session and with a sample signed-in session (§5). **The new migration has not been run** (nor the 1.5, 6.2, 6.3 and 6.4 scripts), and **the `delete-account` Edge Function is not deployed**. So on the live project, deleting fails with "Couldn't delete your account. Please try again." The whole flow was checked in the browser against an **in-memory stand-in for `functions/v1/delete-account`** in that tab, and by tests. **The real function was never called, no real user was deleted, and the Supabase session key was never touched** (there was none). The browser check found one real bug, fixed and covered by a test (§6): offline, TanStack Query paused the deletion and **ran it by itself once the connection came back**. Feedback (6.4) had the same bug; at your request it is fixed here too (§6). Not run on iOS / Android devices or with VoiceOver / TalkBack (§5).

Decision letters restart at **A for 6.5**. A–Q are your brief; your answers to my questions are written "Q1"–"Q12"; R–W are mine. Earlier decisions are written "6.4-S", "6.2-O" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **6.5 Delete account** (PDF page 5) | `‹` · "Delete account" (centred); red warning triangle in a red circle; "Delete your account?"; "This permanently removes:" and three bullets; the bordered VIP note; "Type DELETE to confirm" with a `DELETE` placeholder; filled red **Delete my account** near the bottom, **Cancel** under it. Notes: "Required in-app by both the App Store and Google Play." · "Button stays disabled until DELETE is typed." |
| Your brief | Decisions A–Q: entry point, content, the confirm rule, the button, colours, leaving, guests, the deleting state, the Edge Function, the migration, the client call and errors, success, desktop, phones, the web route, the quality bar, no commit |
| `docs/feature-6.4-feedback-report.md` | Format; 6.4-R (dimmed but pressable), 6.4-S (`aria-disabled` on the web), 6.4-T (`UNKNOWN` isn't offline), 6.4-Z / N6 (thin Deno handler + pure tested module), the in-memory stand-in approach (§5), §8 pending scripts |
| 6.3 / 6.2 / 6.1 reports | 6.3-G (guest card, Sign in origin), 6.3-V (Escape on keyup, capture phase), 6.3-Y (iOS swipe-back), the `avatars/{uid}/` layout (6.3-I); 6.2-K (the Delete row and stub), 6.2-O (desktop), 6.2-U (`signOut` scope local), 6.2's error red; 6.1-M (focus return) |
| `TASKS.md`, codebase | The stub and its test case, Settings' `lastUsed` / `openPage`, `GuestSignInCard`, the Sign in origins, `useToast` + live region, `useErrorColor` / `SETTINGS_COLORS`, `AppTopNav`, `Breadcrumb`, `isOffline` / `isOfflineState`, `focusWhenReady`, the six persisted stores, the query client |
| Migrations + reports §8 | Every table holding user data and its foreign key (§2 Data plumbing) |
| Supabase docs | `auth.admin.deleteUser(id, shouldSoftDelete = false)` (server only, service role); Storage objects must be removed with the Storage API, not SQL (`remove` takes at most 1000 paths); Edge Functions get `SUPABASE_URL` and the legacy `SUPABASE_SERVICE_ROLE_KEY` by default, or `SUPABASE_SECRET_KEYS` with the new keys; `verify_jwt = true` is the default for user-facing functions |
| supabase-js 2.118 source | `getClaims(token)` falls back to `getUser(token)` for this project's HS256 keys (so a deleted user's token reads as "user not found"); `signOut({ scope: 'local' })` removes the local session even when the server call fails; `functions.invoke` uses the global `fetch` at call time |
| Your answers | Q1–Q12: **all recommendations approved** (§4, marked) |

## 2. What was built

### Behaviour (phones, < 768 px)

| Action | Result |
| --- | --- |
| Open from Settings' **Delete account** row, or `/delete-account` | Stack screen: ‹ Back · "Delete account" (centred, 18 px). No bottom tabs. Focus goes to the h1 "Delete your account?" |
| The page | Red triangle in a red-outlined 72 px circle (decorative). **"Delete your account?"** (h1, 24 px, centred). "This permanently removes:" and four bullets: the wireframe's three plus **"Your profile, photo and preferences"** (6.5-B). The bordered VIP note (static). "Type DELETE to confirm" and the field (`DELETE` placeholder). **Delete my account** (filled red, white text) and **Cancel** pinned at the bottom, above the keyboard |
| The field | Capitals by default, no autocorrect, no spell check, no autofill; paste allowed. **Matches when the trimmed text is exactly `DELETE`** (`" DELETE "` yes; `delete`, `Delete`, `DE LETE` no). **Enter** presses the button |
| **Delete my account** before a match | Dimmed (0.4) and read as disabled, but **still pressable** (as 6.4-R): pressing shows **"Type DELETE to confirm."** under the field (red border, linked to the field) and moves focus to the field. No request |
| Deleting | Spinner and "Deleting…" on the button (`aria-busy`), the form `aria-busy`, field read-only, Cancel locked. ‹ Back, Android Back, Escape, the breadcrumb, a second press and iOS swipe-back are all ignored. No second confirmation |
| Deleted | Signs out on this device; clears what the app kept here **except "seen the intro"**; replaces the whole stack with **Sign in** (‹ there goes to the intro slides, as on a first launch), which shows and announces **"Your account has been deleted."** until you press a button. **Skip** still works as a guest |
| Not deleted | Stays; field kept; button usable again; a message above the form in its own live region, hidden by the next edit: **"Couldn't delete your account. Please try again."** |
| Offline (`expo-network`) | **"You're offline. Connect and try again."** No request, and nothing runs later when the connection returns (§6) |
| Session expired (401) | **"Your session has expired. Sign in again to delete your account."** with a **Sign in** button → `/sign-in?from=delete-account`; after Google you're back here |
| Cancel / ‹ Back / Android Back / Escape (web) | Leave at once, no dialog. Back to Settings with **focus on its Delete account row**; with nothing behind, Settings replaces this screen and still focuses the row (6.5-R) |
| Guest or no session | A Sign in card: **"Sign in to delete your account"** (h2), "Sign in with the Google account you want to delete.", **Sign in** → `/sign-in?from=delete-account` (no Skip; success and Back return here). The screen name "Delete account" is the h1. No form, no buttons |
| Session restoring | A small spinner in place of the form |

### Unchanged

- **Settings, Profile, Edit profile, Feedback, Notifications, My List, History, For You, Home, the Player:** no behaviour change, apart from the items under "Changed on purpose".
- **Sign in** from first launch, Profile, Settings, Edit profile and Feedback: unchanged (their suites pass untouched).
- **Feedback's Give Feedback button:** same behaviour; its web `aria-disabled` workaround now lives in a shared hook.

### Changed on purpose (approved)

- `/delete-account` draws `DeleteAccountScreen` instead of the stub; `PENDING_FEATURE_COPY.deleteAccount` and its stub test case removed (6.5-A).
- **Sign in** has a sixth origin, `deleteAccount` (`?from=delete-account`, 6.5-G). The origin table in `app/sign-in.tsx` is now a lookup instead of nested conditions.
- **Sign in** can show a one-time notice from the screen before (`showOnSignIn`, Q2), announced through a silent toast live region.
- **Settings** exports `returnToSettings(target)`: the row Settings focuses when it shows next, also when it is drawn afresh (6.5-R).
- **`useWebAriaDisabled`** (new hook) holds 6.4-S's workaround; Feedback's `SendButton` and both Delete account buttons use it (Q10).
- **`supabase/config.toml`:** `[functions.delete-account] verify_jwt = true`.
- **Feedback (6.4) offline:** its send now uses `networkMode: 'always'` too, so offline says "You're offline. Connect and try again." at once and nothing is sent later by itself (§6).
- `tsconfig.json`: **no change needed**. 6.4's `supabase/functions/*/index.ts` exclude already covers the new entry file.

### Desktop web (≥ 768 px, 6.5-M)

- Its own `AppTopNav` (Profile current), **`Home › Profile › Settings › Delete account`**, a 32 px h1 "Delete your account?" (the screen name "Delete account" is the current crumb).
- The page in a **480 px column** at the 24 px gutter (x = 24 at 768; x = 264 at 1440, level with Profile). The icon sits at the start of the column, in line with the left-aligned title.
- **Delete my account and Cancel at the end of the form** (no pinned bar).
- Keyboard: Tab order **Home → Profile → Settings → field → Delete my account → Cancel**; Enter in the field presses the button; Escape leaves (ignored while deleting).

### Data plumbing

**Every table and file that holds user data (audit), and how it goes:**

| Data | Defined in | Link to the user | Deleted by |
| --- | --- | --- | --- |
| `profiles` (coins, VIP, taste, settings, name, receipts email, photo URL) | Dashboard (1.2 / 1.3, `handle_new_user`); not in the repo | `id` → `auth.users` (rule unknown) | Cascade: **the 6.5 migration makes it so**, whatever it is today |
| `feedback` | 6.4 migration (not run) | `user_id` → `auth.users`, cascade | Cascade |
| `watch_progress` (+ `hidden_at`) | 3.2 / 5.2 §8 (not created) | `user_id` → `auth.users`, cascade | Cascade |
| `saved_series` | 5.1 §8 (not created) | cascade | Cascade |
| `notifications`, `push_tokens` | 5.3 §8 (not created) | cascade | Cascade |
| `episode_unlocks` | 3.1 §8 step 3 / 3.3 (not created) | `user_id references auth.users` with **no delete rule** (= NO ACTION, would **block** the deletion) | Cascade once the migration is re-run after it exists (§8 step 5) |
| Likes | 2.2: an idea only | — | — |
| Photos `avatars/{uid}/{epoch-ms}.jpg` | 6.3 bucket | folder name = user id | The Edge Function (Storage API), before the user |

- **Migration** `20261101000000_account_deletion.sql` (6.5-J, Q6): one `DO` block finds **every FK in `public` that points at `auth.users` or `public.profiles` and isn't cascading**, and recreates it with the same name, columns and target as `ON DELETE CASCADE` (keeping `DEFERRABLE` if set). Tables that don't exist yet aren't found, so it's safe before the 5.x tables and safe to re-run; **run it again after creating any new user table**. It prints a notice per changed FK. The check query is in the file and in §8.
- **Edge Function `delete-account`** (6.5-I, Q7, Q8):
  - `index.ts` (Deno, thin): answers the browser's CORS check (OPTIONS); POST only; builds a service-role client (`SUPABASE_SERVICE_ROLE_KEY`, else the `default` key in `SUPABASE_SECRET_KEYS`); reads the caller with **`auth.getClaims(token)`**; wires Storage `list` / `remove` and `auth.admin.deleteUser` into the core.
  - `core.ts` (pure, Jest-tested): no token / no `sub` / a `sub` that isn't a UUID → **401** `unauthorized` (an empty `sub` would otherwise name the whole bucket); `is_anonymous` → **403** `anonymous`; list `avatars/{uid}/` in pages of 100 (following folders three deep, skipping `..`), remove in chunks of 1000; then `deleteUser(uid)` (hard delete). **"User not found" counts as success**, both from the token check and from `deleteUser`, so a retry after a lost answer says ok. A storage failure stops **before** the user is deleted (**500** `storage_failed`); a user failure is **500** `delete_failed`; missing env → **500** `not_configured`. It never throws. Answers are JSON with CORS headers: `{"ok":true}` or `{"error":"<code>"}`.
  - **Logs:** the step plus the error's status / code / name only; never its message, the email or the user id.
- **Client call** (`delete-account-actions.ts`, 6.5-K): offline check (`UNKNOWN` never counts, 6.4-T) → session check (none → "expired") → `supabase.functions.invoke('delete-account', { method: 'POST', body: {} })`. A 401 → expired; a network error that turns out offline → offline; anything else → failed. The mutation uses **`networkMode: 'always'`** (§6).
- **Clearing the device** (`clear-account-data.ts`, 6.5-L, Q4, Q5): `signOut({ scope: 'local' })` (errors ignored: the tokens are dead and supabase-js drops the local session anyway); the six account stores (`onstar.likedSeries`, `savedSeries`, `recentSearches`, `watchProgress`, `notifications`, `settings`) **reset in memory and in storage** (resetting only storage would let the in-memory state write it straight back); a sweep removes any other `onstar.*` key **except `onstar.hasSeenOnboarding`**; `queryClient.clear()` (6.5-V); Settings' remembered row forgotten. First-run samples (the sample My List, notifications) come back, as on a fresh install. Other apps' keys and the Supabase key are left to `signOut`.

### File map

| File | Purpose |
| --- | --- |
| `src/features/delete-account/DeleteAccountScreen.tsx` (+ test) | **New.** Phone header and pinned buttons / desktop top bar, breadcrumb and end buttons; guest card, restoring, the page, the error region |
| `src/features/delete-account/DeleteAccountFields.tsx` | **New.** `WarningBadge`, `RemovesList`, `VipNote`, `ConfirmField`, `DeleteButtons` (+ Cancel) |
| `src/features/delete-account/use-delete-account.ts` | **New.** The screen hook: field, early press, the deletion, success navigation, leaving, Back / Android Back / Escape, focus |
| `src/features/delete-account/delete-account.ts` (+ test) | **New.** Pure rules: match, access, failure kinds and messages, invoke status |
| `src/features/delete-account/delete-account-actions.ts` (+ test) | **New.** Offline / session checks and the function call |
| `src/features/delete-account/clear-account-data.ts` (+ test) | **New.** Sign-out, stores, keys, caches |
| `src/features/delete-account/delete-account-function.test.ts` | **New.** Tests for the Edge Function's core |
| `src/constants/delete-account.ts`, `src/types/delete-account.ts` | **New.** Copy, the confirm word, colours, layout · types |
| `src/components/icons/WarningIcon.tsx` | **New.** The triangle with "!" (drawn with views, like the other icons) |
| `src/hooks/use-web-aria-disabled.ts` | **New.** 6.4-S's workaround as a hook |
| `src/features/sign-in/sign-in-notice.ts` | **New.** One-time Sign in notice |
| `src/features/sign-in/SignInFromDeleteAccount.test.tsx` | **New test** (the origin and the notice) |
| `supabase/functions/delete-account/index.ts` | **New.** Edge Function (Deno): CORS, env, clients → core |
| `supabase/functions/delete-account/core.ts` | **New.** Its pure part |
| `supabase/migrations/20261101000000_account_deletion.sql` | **New.** Every user FK → `ON DELETE CASCADE` (§8) |
| `src/app/delete-account.tsx` | **Shared:** stub → screen |
| Sign in: `app/sign-in.tsx`, `SignInScreen.tsx`, `use-sign-in-actions.ts`, `types/auth.ts`; `constants/routes.ts` | **Shared:** `deleteAccount` origin, `signInFromDeleteAccountHref`, the notice |
| `src/features/settings/use-settings.ts`, `SettingsScreen.test.tsx` | **Shared:** `returnToSettings`; the row's test name; a focus-return test |
| `src/features/feedback/FeedbackFields.tsx` | **Shared:** uses `useWebAriaDisabled` |
| `src/features/feedback/use-feedback.ts`, `FeedbackScreen.test.tsx` | **Shared:** `networkMode: 'always'` on the send; a test for offline as TanStack Query sees it |
| `src/constants/pending-features.ts`, `src/components/PendingFeatureScreen.test.tsx` | **Shared:** stub copy and its test case removed |
| `supabase/config.toml` | **Shared:** `verify_jwt = true` for `delete-account` |
| `TASKS.md` | 6.5 entry; 6.4 marked merged (#17) |

## 3. Layout and accessibility

- **Phones (< 768 px):** 56 px header; Back 44 × 44 at 8 px; title centred. Icon circle 72 px, 2 px red border, triangle 34 px. h1 24 px. Body 16 / 22 px. VIP note 1.5 px border, 10 px radius. Label 14 px bold. Field 48 px tall, 1.5 px border, 10 px radius, 16 px text, 343 px wide at 375. Hint 13 px. **Delete my account 343 × 52**, Cancel 343 × 44, in a bar at the bottom. Measured at 375: no horizontal scroll (375 / 375).
- **Keyboard-avoiding:** `KeyboardAvoidingView` (iOS padding) holds the scroll view **and** the bottom bar, so the buttons ride above the keyboard; Android resizes by default. `keyboardShouldPersistTaps="handled"`.
- **Colours (6.5-E, Q1):** the button is **`#C62A2F` with white text in both themes** (5.57 : 1; against the black page the red is 3.77 : 1, above the 3 : 1 rule for a control's edge). White on `#FF6369` would be 2.90 : 1, so the dark red isn't used for the fill. The icon, its circle, the hint and the error use the theme's red (`#C62A2F` light 5.57 : 1, `#FF6369` dark 7.24 : 1). Measured at 375 dark: button `rgb(198, 42, 47)` with white text, circle `rgb(255, 99, 105)`, title white, note border `rgb(46, 49, 53)`.
- **Headings:** "Delete your account?" level 1 (signed in); "Delete account" level 1 for guests / no session (the phone header's name isn't a heading while the form shows, so there's one h1); the guest card's title level 2.
- **Names and roles:**
  - Icon: `aria-hidden`.
  - "This permanently removes:" then a `list` of four `listitem`s.
  - Field: a real `<input>` named "Type DELETE to confirm", `autocapitalize="characters"`, `autocorrect="off"`, `spellcheck="false"`, `autocomplete="off"`, `enterkeyhint="done"`; when the hint shows, `aria-invalid` and `aria-describedby` → it (web), or the hint (phones). The visible label is hidden so it isn't read twice.
  - "Delete my account" (button) with `aria-disabled` until matched and `aria-busy` while deleting; "Cancel" (button, `aria-disabled` while deleting); "Go back"; breadcrumb links.
- **Announcements:** failures in their own live region above the form; "Your account has been deleted." through Sign in's silent toast live region (iOS VoiceOver announcement included).
- **Focus:** the h1 on open; the field after an early press; Sign in (card or the expired message) after coming back from Sign in; Settings' Delete account row after leaving.
- **Motion:** none added.

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| **A** | Entry | **You chose:** Settings' row → `/delete-account`; stub, pending copy and test case removed |
| **B** | Content | **You chose:** the wireframe copy plus "Your profile, photo and preferences"; the VIP note as static text |
| **C** | Confirmation | **You chose:** trimmed value === "DELETE" (case-sensitive); capitals, no autocorrect / spell check, paste allowed; Enter = press |
| **D** | Button | **You chose:** "Delete my account", red; dimmed and `aria-disabled` but pressable; the early-press hint and focus; no second dialog |
| **E** | Colours | **You chose:** 6.2's red; 4.5 : 1 text in both themes (Q1) |
| **F** | Leaving | **You chose:** at once, no dialog; Settings with focus on the row; nothing behind → Settings |
| **G** | Guests / no session | **You chose:** the Sign in card, new `delete-account` origin, no Skip; restoring → spinner |
| **H** | Deleting state | **You chose:** spinner + "Deleting…", `aria-busy`, field locked; Back, Escape, Cancel and a second press ignored |
| **I** | Server | **You chose:** Edge Function `delete-account`, `verify_jwt` on; refuse guests; avatars first, then `deleteUser`; "not found" = success; no ids in logs; small JSON; thin handler + pure tested module |
| **J** | Migration | **You chose:** `20261101000000_account_deletion.sql`, idempotent, every user FK cascading, safe with missing tables, no secrets |
| **K** | Client call | **You chose:** `functions.invoke`; offline first; the three messages; above the form, hidden on edit, input kept |
| **L** | Success | **You chose:** local sign-out; clear every key and cache except the onboarding flag; Sign in with nothing behind; the notice; Skip works |
| **M** | Desktop | **You chose:** 6.2-O / 6.3-O / 6.4-O; `Home › Profile › Settings › Delete account`; buttons at the end; the Tab order |
| **N** | Phones | **You chose:** pinned bar above the keyboard; 44 px targets; h1 / h2; decorative icon; focus on the title |
| **O** | Web route | **You chose:** works signed in on a browser; doubles as Google Play's deletion URL (§8 step 8) |
| **P** | Quality bar | **You chose:** as 6.4 (§5) |
| **Q** | Git | **You chose:** not committed or pushed (§9) |
| **Q1** | Button colour | **You chose:** `#C62A2F` + white in both themes; icon and circle in the theme's red |
| **Q2** | Success notice | **You chose:** a one-time in-memory notice (not a URL parameter), visible until an action, announced once |
| **Q3** | Sign in afterwards | **You chose:** the first-launch kind (Skip; ‹ → intro slides) |
| **Q4** | Clearing | **You chose:** all six account keys (plus any other `onstar.*` except the onboarding flag); samples return as on a fresh install |
| **Q5** | Sign-out failure | **You chose:** not fatal; continue to Sign in |
| **Q6** | Migration scope | **You chose:** a sweep of every FK to `auth.users` / `public.profiles`, not a fixed list |
| **Q7** | Order | **You chose:** Storage first, then the user |
| **Q8** | Identity | **You chose:** `getClaims(token)` on top of `verify_jwt`; a gone user = ok |
| **Q9** | Server 403 | **You chose:** the general message |
| **Q10** | `aria-disabled` | **You chose:** a shared hook, used by Feedback too |
| **Q11** | Guests | **You chose:** no deletion for anonymous users (the card) |
| **Q12** | Play Console | **You chose:** `https://<web domain>/delete-account` once hosted (§8 step 8, §10) |
| R | Focus after Cancel with nothing behind | `returnToSettings('deleteAccount')` before `replace`, so a freshly drawn Settings still focuses the row |
| S | CORS | The function answers OPTIONS and adds CORS headers (the web app calls it from the browser; 6.4's webhook didn't need this) |
| T | iOS swipe-back | Off while deleting (`gestureEnabled: false`, as 6.3-Y) |
| U | Field details | `autoComplete="off"`, `importantForAutofill="no"`, `returnKeyType="done"`, `submitBehavior="blurAndSubmit"`, a 32-character cap (stops huge pastes only) |
| V | Caches | `queryClient.clear()` rather than removing keys one by one |
| W | Never wait for the network | The deletion runs with `networkMode: 'always'`: our own offline check decides, and a paused deletion can never run by itself later (§6) |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **121 suites, 1,334 tests** (115 / 1,233 on `main` at `0c74720`, as the 6.4 report's final count; **102 new**, in six new files and two existing ones: 23 rules, 12 actions, 6 clearing, 24 Edge Function, 29 screen, 6 Sign in, 1 Settings, 1 Feedback; one stub case removed). **3 full runs green** on the code before the Feedback fix (1,333), and **a 4th full run green on the final code** (1,334). One earlier full run during the build was green too, before the §6 offline fix (1,332 then) |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors |
| `npx expo export -p web` | Builds; `dist/delete-account.html` present |

Browser check (built-in browser, dev server on **8081**). The pane's storage had **no `onstar.*` keys and no Supabase session** at the start ("no session"). "Signed in" was shown by putting a sample Google session into the **in-memory** auth store (through Metro's module registry). The tab was given in-memory stand-ins: **`fetch`** answered `functions/v1/delete-account` from a call log (ok, 401, 500, or held) and **refused any other write to Supabase** (none was attempted); `supabase.auth.getSession` returned the in-memory session, and `supabase.auth.signOut` recorded its call and cleared the in-memory session. Before any press, one direct `functions.invoke` proved the stand-in caught the call (the sample token arrived in it; supabase-js reads the global `fetch` at call time). Offline was shown by making `navigator.onLine` false **and firing the `offline` event** in that tab. To show the clearing, sample `onstar.*` keys were written first. At the end the stand-ins, `navigator.onLine` and the auth store were restored and every `onstar.*` key was removed, so storage matched the empty backup (checked). **The real function was never called, no user was deleted, no sign-out reached Supabase, and the Supabase session key was never touched** (there was none).

The pane closed once midway (it was also being clicked in from your side). Its stand-ins went with it; the dev server was restarted, storage was re-checked (still empty), the stand-ins were reinstalled and the affected checks were redone.

| Check | Result |
| --- | --- |
| 375 light, signed in | Screenshot matches the wireframe with the 4th bullet: circle 72 × 72 at x = 152, h1 "Delete your account?", list of four, VIP note, field 343 × 48 `<input>`, **Delete my account** 343 × 52 (`<button>`, `aria-disabled="true"`, opacity 0.4, `rgb(198, 42, 47)` with white text), Cancel 343 × 44, Back 44 × 44; focus on the h1; no horizontal scroll |
| Early press (real click) | "Type DELETE to confirm." in `rgb(198, 42, 47)`, field `aria-invalid="true"`, `aria-describedby` → the hint, red border, **focus on the field**, no request (screenshot) |
| Typing (real keys) | `delete` → still dimmed; ` DELETE ` → ready (`aria-disabled="false"`) |
| Failure (stand-in 500, real Enter) | One `POST …/functions/v1/delete-account` with `Bearer <sample token>`; "Couldn't delete your account. Please try again." in the live region above the form (screenshot); field kept; button usable; no sign-out. An edit hid it |
| Expired (stand-in 401) | "Your session has expired. Sign in again to delete your account." with a **Sign in** button (screenshot) |
| Offline | **First found not working** (§6). After the fix: "You're offline. Connect and try again." at once, **no request**, and **still none** after going back online (screenshot) |
| Deleting (held) | "Deleting…" with a spinner (screenshot); button `aria-busy` and `aria-disabled`, form `aria-busy`, field read-only, Cancel `disabled`. A real **Escape**, a click on Cancel and a second click on the button were all ignored: still one call, still on the page |
| Success (released) | → `/sign-in` with **"Your account has been deleted."** (screenshot), announced once through the live region (recorded with a DOM observer), **Skip** shown; `signOut` called once with `{ scope: 'local' }`; the in-memory session gone; storage left with **only `onstar.hasSeenOnboarding`** (the sample `recentSearches`, `likedSeries` and an unknown `onstar.sampleLater` all gone); no refused writes. ‹ on Sign in → the intro slides, not the deleted account's screens |
| 375 light, no session | ‹ · "Delete account" (h1, focused) · the Sign in card (h2 "Sign in to delete your account"), no form, no buttons (screenshot); Sign in → `/sign-in?from=delete-account` with no Skip; ‹ → back here with **focus on Sign in** |
| 375 dark | Screenshot: black page, white text, circle `rgb(255, 99, 105)`, button `rgb(198, 42, 47)` with white text, note border `rgb(46, 49, 53)` |
| 768 light | Screenshot: top bar, `Home › Profile › Settings › Delete account` (current page marked), 32 px h1, 480 px column at x = 24, buttons at the end of the form (480 × 52 and 480 × 44), no pinned bar. The page is **840 px wide**: the top bar's known 768–870 px issue (3.1 §10 item 2), not this screen |
| 1440 light | Column at x = 264, icon at the column's start, no horizontal scroll (screenshot); Tab order (real keys) **Home → Profile → Settings → field → Delete my account → Cancel** |
| 1440 dark | Screenshot. Opened from Settings' row (real click), a real **Escape** → Settings with **focus on its Delete account row** |
| Feedback offline (after the §6 fix, real clicks) | Bug + a message typed, offline (`navigator.onLine` false + the `offline` event) → **Give Feedback**: "You’re offline. Connect and try again." at once, no spinner, **no write**; back online → still no write. Writes to Supabase were refused by a stand-in in that tab (none was attempted); storage unchanged |
| Console / server | No errors from this screen |
| **Not checked** | iOS / Android devices and dev builds (the keyboard lifting the pinned bar, Android Back, native focus moves, the iOS swipe-back setting, capitals on a phone keyboard); **VoiceOver / TalkBack**; **the real Edge Function, the migration, Storage removal and `deleteUser` on Supabase** (§8 steps 5–7 are the checks); a real Google session; the guest (anonymous) state in the browser (Skip would create a real anonymous user; covered by tests); Safari / Firefox; 768 dark |

**Tests cover:**
- **Rules:** the match rule (spaces, tabs, newlines, case, partial, doubled, empty); access (restoring, Google, guest, none); failure kinds for each status / offline combination; the three messages; reading the status from a `FunctionsHttpError`; the four bullets.
- **Actions:** the call (name, POST, body); offline → no request; `UNKNOWN` isn't offline; no session → expired, no request; 401; 403 / 405 / 500; a network error that turns out offline; a network error online; a thrown error; a failed network check.
- **Clearing:** local sign-out; every `onstar.*` key gone except the onboarding flag, other keys untouched; all six stores back to their first-run state in memory; caches cleared; Settings' row forgotten; a thrown or failed sign-out doesn't stop the rest.
- **Edge Function core:** order (list → remove → deleteUser); empty folder; paging and 1000-path chunks; nested folders and `..`; guests 403 with nothing touched; 401 for no token / no `sub` / empty / non-UUID / the anon key / a refused token; "not found" = ok (token check and `deleteUser`); a list or remove failure stops before `deleteUser`; a user failure; nothing throws; **logs hold no id or email**; `bearerToken`, `serviceKeyFrom` (legacy first, new keys), `errorDetail`, JSON + CORS responses.
- **Screen:** layout, names, roles, sizes; the field's settings; colours in both themes; dimmed but pressable; early press (hint, red border, focus, no call); Enter; the deleting lock (second press, Cancel, ‹, Android Back, typing, swipe-back); success (sign-out, `dismissAll` before `replace`, notice, caches, keys, Settings' row); no stack to dismiss; no guest-card flash; offline; **offline as TanStack Query sees it, and nothing later** (§6); server error, hide on edit, retry; the live region; 401 + Sign in; 403; leaving (Cancel, ‹, nothing behind, Android Back); guest, no session, restoring; desktop layout, crumbs and their lock; guest on desktop; focus.
- **Shared:** Sign in from Delete account (no Skip, back / nothing behind); the notice (shown, announced, used once, hidden by Skip / Google, Skip still signs in as a guest); Settings focuses the Delete row when drawn afresh after `returnToSettings`.
- **Earlier suites:** all green. Test files changed, and why: `PendingFeatureScreen.test.tsx` (Delete account is no longer a stub), `SettingsScreen.test.tsx` (the row's test name, one new test), `FeedbackScreen.test.tsx` (one new test: offline as TanStack Query sees it; it fails without the fix).

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| **Offline, the deletion hung on "Deleting…" and then ran by itself once the connection returned** (browser, real clicks, with the `offline` event fired). TanStack Query's default `networkMode: 'online'` pauses a mutation while the browser says it's offline and resumes it later, so our own offline check never ran, and on a working server the account would have been **deleted later without a fresh press** | `networkMode: 'always'` on the deletion (6.5-W). A new test sets TanStack's `onlineManager` offline: it **fails without the fix** and passes with it. 6.4's browser check made `navigator.onLine` false without firing the event, which is why it wasn't seen there |
| **Feedback (6.4) had the same bug**: offline, "Sending…" stayed and the feedback went out by itself later | At your request: `networkMode: 'always'` on its send too, plus the same kind of test (fails without the fix, passes with it); confirmed in the browser with real clicks (§5) |
| A quick second press, Back or Cancel right after **Delete my account** could slip through: the mutation's pending state reaches the screen one render later (seen as a timing failure in the tests) | A synchronous `busy` ref, set the moment the deletion starts (as Sign in's `isStartingRef`) |
| Signing out after the deletion briefly turned the page into the guest card | The page keeps its "Deleting…" look until Sign in replaces it |
| React Compiler lint: reading refs through the hook's result object, and `setState` inside Sign in's effect | Destructured hook result with callback-ref setters (as Feedback); the notice is read on the first draw (`peekSignInNotice`) and used up and announced in an effect through `useToast` (as Profile) |
| Desktop: the icon was centred while the title and text are left-aligned | The icon sits at the column's start on desktop (centred on phones) |
| Tests: `jest.requireMock` in the Supabase stand-in made a fake copy of the auth store | `jest.requireActual` |
| Browser check: Enter blurs the field (`blurAndSubmit`), so later key presses had no target; the pane also closed once (§5) | Click into the field first; reinstall and redo |
| Not fixed (not this feature): an intermittent React `act(...)` warning in the existing `SignInScreen.test.tsx`, seen once in a parallel run; 3 runs with and 3 without this feature's Sign in change showed none | — |

## 7. Deviations from this brief (and why)

- **No real deletion in the browser:** the function isn't deployed and the tables don't exist yet. The real code ran against an **in-memory stand-in for `functions/v1/delete-account`** in that tab (§5); tests cover the same paths. The function's core is tested in Jest; §8 has the deploy and a throwaway-account test.
- **`tsconfig.json` unchanged:** 6.4's exclude (`supabase/functions/*/index.ts`) already covers the new entry file.
- **Guests' h1:** with no form, the screen name "Delete account" is the h1 (the brief's "title h1" is "Delete your account?" when signed in).
- **The icon is left-aligned on desktop** (centred on phones), to line up with the desktop title.
- **`networkMode: 'always'`** (6.5-W) wasn't in the brief; it's needed for 6.5-K to work and to never delete without a fresh press. The same one-line fix went into Feedback (6.4) at your request.
- **Not separate questions:** 6.5-R to W.
- **Committed and pushed only at your go-ahead**, as asked.

## 8. Supabase steps (manual)

Run in **Dashboard → SQL Editor**, in this order. All SQL scripts are safe to run again. Steps 1–4 are still pending from earlier features.

1. **1.5 Taste picker:** `supabase/migrations/20261021000000_profile_taste_preferences.sql`.
   **Check:** Table Editor → `profiles` has `genres`, `languages`; Authentication → Policies shows `profiles_select_own`, `profiles_update_own`.
2. **6.2 Settings:** `supabase/migrations/20261029000000_profile_settings.sql`.
   **Check:** open Settings, flip Data saver, reload: it stays on; the row shows `data_saver = true`.
3. **6.3 Edit profile:** `supabase/migrations/20261030000000_profile_edit.sql`, then `supabase/migrations/20261030000001_avatars_storage.sql` (or the Storage UI, as 6.3 §8 step 4).
   **Check:** as 6.3 §8 steps 3–4 (three constraints; bucket `avatars` with three policies).
4. **6.4 Feedback:** `supabase/migrations/20261031000000_feedback.sql` (and, when you want Slack, 6.4 §8 steps 7–10).
   **Check:** as 6.4 §8 step 4.
5. **6.5 Account deletion:** `supabase/migrations/20261101000000_account_deletion.sql`. The Messages tab lists each FK it changed (none is fine if all already cascade).
   **Check** (every row must say `CASCADE`):
   ```sql
   select c.conrelid::regclass as "table", c.conname as "constraint", c.confrelid::regclass as "references",
          case c.confdeltype when 'c' then 'CASCADE' when 'a' then 'NO ACTION' when 'r' then 'RESTRICT'
                             when 'n' then 'SET NULL' when 'd' then 'SET DEFAULT' end as on_delete
   from pg_constraint c
   where c.contype = 'f'
     and c.connamespace = 'public'::regnamespace
     and (c.confrelid = 'auth.users'::regclass or c.confrelid = to_regclass('public.profiles'))
   order by 1, 2;
   ```
   Today you should see at least `profiles` → `auth.users` and `feedback` → `auth.users`. **Run step 5 again** after creating any of the 5.x tables (`notifications`, `saved_series`, `watch_progress`, `episode_unlocks`, `push_tokens`), and re-run the check.
6. **Deploy the Edge Function** (from the project folder; logs in once, links the project, then deploys). **Keep JWT verification on**: no `--no-verify-jwt` here (`supabase/config.toml` says `verify_jwt = true`). It needs no secrets of its own: the project's URL and service key are provided to every function.
   ```bash
   npx supabase@latest login
   ```
   ```bash
   npx supabase@latest link --project-ref <your-project-ref>
   ```
   ```bash
   npx supabase@latest functions deploy delete-account
   ```
   **Check:** Dashboard → Edge Functions lists `delete-account` with **Verify JWT** on. A call without a user token is refused (401) and deletes nothing:
   ```bash
   curl -i -X POST https://<your-project-ref>.supabase.co/functions/v1/delete-account
   ```
7. **Safe real test with a throwaway Google account** (never your own; web or phone):
   1. Create a new Google account just for this. In the app, **Continue with Google** with it.
   2. Make some data: Profile → **Edit** → set a name and **Change photo** → Save; Profile → **Feedback** → send one.
   3. In the SQL Editor, note its id: `select id from auth.users where email = '<throwaway email>';`
   4. In the app: Profile → Settings → **Delete account** → type `DELETE` → **Delete my account**. You land on Sign in with "Your account has been deleted."
   5. Check everything is gone (each returns **0**):
      ```sql
      select count(*) from auth.users where id = '<id>';
      select count(*) from public.profiles where id = '<id>';
      select count(*) from public.feedback where user_id = '<id>';
      select count(*) from storage.objects where bucket_id = 'avatars' and name like '<id>/%';
      ```
      Storage → `avatars` has no `<id>` folder. Edge Functions → `delete-account` → Logs shows a 200 and no email or id.
   6. Optional: at https://myaccount.google.com/connections, remove OnStar's access for the throwaway account, then delete that Google account.
8. **Store listings** (6.5-O):
   - **Google Play:** Play Console → **App content → Data safety** → "Delete account URL": `https://<your web domain>/delete-account` once the web app is hosted (it isn't yet, 2.2 Q). Until then you can give a page explaining the steps (Profile → Settings → Delete account). Signed-in visitors can delete there; others see "Sign in to delete your account".
   - **App Store:** no URL is needed; in the App Review notes, say where it is: **Profile → Settings → Delete account** (guideline 5.1.1(v)).
9. Still open from earlier: `notifications`, `saved_series`, `watch_progress` + `hidden_at`, `episode_unlocks` (**create it with `on delete cascade`**, or re-run step 5 after), episode details (5.x §8); 6.4's Slack set-up.

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `git switch main` → `git pull --ff-only` (to `0c74720`, 6.4 as #17) → `git switch -c feat/delete-account` |
| This branch | Committed at your go-ahead as `517a7f2` (36 files), then this report's Git notes; pushed and opened as a pull request. Contents: 15 modified (incl. `TASKS.md`, `supabase/config.toml`, two Feedback files), 20 new files (11 in `src/features/delete-account/`, 2 in `supabase/functions/delete-account/`, the migration, the icon, the hook, the Sign in notice and its test, constants and types) plus this report. Nothing from `dist/` |
| Done | `git add -A` → `git commit -m "feat(delete-account): Delete account (6.5) with DELETE confirmation, Edge Function, cascading user data and device clean-up"` → `git push -u origin feat/delete-account` |
| Pull request | `gh pr create --base main --head feat/delete-account --title "feat(delete-account): Delete account (6.5)" --body-file docs/feature-6.5-delete-account-report.md`, or https://github.com/azonova-technologies/onstar-app/compare/main...feat/delete-account → **Create pull request** → **Squash and merge** |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/delete-account` |
| Clean-up | `feat/feedback` (in `main` as #17): `git branch -D feat/feedback` and `git push origin --delete feat/feedback`. Still listed in 6.4: `feat/edit-profile`, local `feat/settings`, `feat/notifications`, `feat/history`, `feat/episodes-sheet`, the 1.5 docs branch, merged remote branches |

## 10. Follow-up tasks

1. **30-day grace period / undo:** mark the account for deletion (a `deletion_requested_at` column), sign out, let a sign-in within 30 days cancel it, and have a daily job call the same core after 30 days. Today deletion is immediate.
2. **VIP "Manage subscription":** once in-app purchases exist, deep-link the VIP note to the App Store (`https://apps.apple.com/account/subscriptions`) and Google Play (`https://play.google.com/store/account/subscriptions`) subscription pages, and show it only to subscribers.
3. **Re-authentication for old sessions:** ask for a fresh Google sign-in when the session is older than, say, 10 minutes (check the token's `iat` in the function and return a code the app turns into "Sign in again to confirm").
4. **Revoke Google's access** on deletion (Google's token revocation endpoint with the provider token, which needs `provider_token` kept at sign-in).
5. **Device checks:** iOS / Android (the keyboard lifting the pinned bar, Android Back, the swipe-back setting, capitals on the phone keyboard, `dismissAll`); **VoiceOver / TalkBack** (the h1 focus, the list, the hint, the dimmed button, "Deleting…", the Sign in notice).
6. **Other mutations and queries offline:** Settings' saves, the Taste picker and Edit profile also use TanStack's default network mode; check each the same way (offline with the `offline` event) and decide per screen.
7. **Payment records:** when purchase / coin-ledger tables arrive, decide which must be kept by law (anonymised) instead of cascading, and leave them out of the cascade on purpose.
8. **Deploy and test** (§8 steps 1–7), then the Play Console URL once the web app is hosted (§8 step 8).
9. **Top bar at 768–870 px** (3.1 §10 item 2): still makes the page 840 px wide at 768.

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions (no new packages in 6.5) |
| `npm start` / `npm run web` | Expo Go / web at `http://localhost:8081`; starts the local video server on 8090 too |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |
| `npx supabase@latest functions deploy delete-account` | Deploy the delete function (§8 step 6) |

**Reach the screen:** Profile → Settings → **Delete account** (signed in with Google), or `/delete-account`.

**See each state:**
- **Guest / no session:** the Sign in card.
- **Signed in:** the page; deleting needs §8 steps 5–6 (until then: "Couldn't delete your account. Please try again.").
- **The hint:** press Delete my account before typing DELETE.
- **Offline:** turn off Wi-Fi / mobile data (or the browser's offline mode) and press Delete my account.
- **Deleted:** only with a throwaway account (§8 step 7).

---

## Summary

✅ **What was built**
- The Delete account screen (wireframe 6.5 plus "Your profile, photo and preferences"): a red warning, what is removed, the VIP note, **Type DELETE to confirm**, and **Delete my account** + **Cancel** pinned at the bottom on phones.
- The button stays dimmed until `DELETE` is typed; pressing early says what to do. While deleting, nothing else can be pressed.
- Deleted: signed out, the device cleared (except "seen the intro"), and Sign in says "Your account has been deleted." Not deleted: nothing lost, with the reason (offline, session expired with Sign in, or a problem).
- Cancel, ‹, Android Back and Escape go straight back to Settings, on the Delete account row. Guests get a Sign in card.
- Supabase: the `delete-account` Edge Function (photos first, then the account; guests refused; safe to repeat; no ids in logs) and a migration that makes every user table delete with the account.
- Desktop: `Home › Profile › Settings › Delete account`, a 480 px column with the buttons at its end. Light and dark, 44 px targets, readable red (5.6 : 1), a real input with a linked hint.
- 102 new tests (1,334 total); lint, typecheck and export clean. Browser-checked at 375 px light and dark, 768 px, and 1440 px light and dark, with no session and a sample signed-in session. The check found and fixed a bug where an offline deletion would have run by itself later; the same fix went into Feedback.

⚠️ **Assumptions made**
- Deletion is immediate (no grace period) and permanent; an active store subscription must be cancelled in the store.
- `profiles` points at `auth.users`; the migration makes that link (and any other) cascade, whatever it is today.
- Everything was checked against an in-memory stand-in and tests, not the real Supabase project; the function isn't deployed.

🔲 **Follow-up tasks**
- Run the SQL scripts and deploy the function (§8), test with a throwaway Google account, then review and squash-merge the `feat/delete-account` PR.
- Check the other screens' saves offline the same way.
- Grace period, subscription links, re-authentication, revoking Google's access; device and screen-reader checks.
