# Feature 6.4 — Feedback: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-30
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/feedback`, cut from `main` at `a5c0b1c` (6.3 is squash-merged as #16). **Nothing committed or pushed yet**, as asked (§9)
**Status:** Built and verified on web: tests (115 suites, 1,233 tests; 3 of 3 full runs green on the final code), lint, typecheck, static export, and a browser check at 375 px in light and dark, 768 px, and 1440 px in light and dark, with no session and with a sample signed-in session (§5). **The new migration has not been run** (nor the 1.5, 6.2 and 6.3 scripts), and **the Slack Edge Function is not deployed** and has no webhook yet. So on the live project a send fails with "Couldn't send your feedback. Please try again." The send path was checked in the browser against an **in-memory stand-in for `rest/v1/feedback`** in that tab, and by tests. **Nothing was written to the real database and no Slack message was sent.** Not run on iOS / Android devices or with VoiceOver / TalkBack (§5).

Decision letters restart at **A for 6.4**. A–Q are your brief; your answers to my questions are written "Q1"–"Q11" (the form) and "N1"–"N6" (the Slack notification); R–Z are mine. Earlier decisions are written "6.3-V", "6.2-O" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **6.4 Feedback** (PDF page 5) | `‹` · "Feedback" (centred), an empty body, and one outlined **Give Feedback** button pinned at the bottom. No notes |
| Your brief | Decisions A–Q: form on the page, Topic + Message, categories, message limits and copy, the email checkbox, attached device details, guests, the insert-only table, server checks and the 10-a-day limit, success / failure / offline, discard, entry point, desktop, button label, quality bar, file layout, migration name |
| `docs/feature-6.3-edit-profile-report.md` | Format; 6.3-G (guest card, Sign in origin), 6.3-O (desktop), 6.3-V (Escape on keyup, capture phase), 6.3-Y (iOS swipe-back), 6.3-T (`''` vs `NULL` contact email), the discard dialog, the in-memory stand-in approach (§5), §8 pending scripts |
| `docs/feature-6.2-settings-report.md` | 6.2-O desktop pattern; 6.2-L app version (`Constants.expoConfig.version`, "1.0.0"); 6.2's error red; `expo-network` (6.2-E) |
| `docs/feature-6.1-profile-report.md` | 6.1-D (the `/feedback` stub), 6.1-M (focus return), Profile's Feedback row |
| `TASKS.md`, codebase | `useProfileDetails`, `returnToProfile(target, message)`, `GuestSignInCard`, `BottomSheet`, `DiscardDialog`, `Breadcrumb`, `AppTopNav`, `useToast` + live region, `focusWhenReady`, `TasteChip`, `useErrorColor`, the `expo-network` Jest stand-in |
| Expo SDK 57 docs | `expo-network`: `getNetworkStateAsync()` / `useNetworkState()` on Android, iOS and web. On web the type is `UNKNOWN` when online and `NONE` when offline (the source sets `isConnected` from `navigator.onLine`) |
| Your answers | Q1–Q11 and N1–N6: **all recommendations approved**, including the Slack notification through a Database Webhook (§4, marked) |

## 2. What was built

### Behaviour (phones, < 768 px)

| Action | Result |
| --- | --- |
| Open from Profile's **Feedback** row, or `/feedback` | Stack screen: ‹ Back · "Feedback" (h1, centred, 18 px). No bottom tabs. Focus goes to the heading |
| The form | **Topic**: five chips (Bug · Playback · Content · Suggestion · Other), one at a time. **Message**: a ~6-line box, placeholder "Tell us what happened or what you'd like to see.", counter "n / 1000" under it on the right. **"You can email me about this"** with the address under it, ticked. Helper "We'll include your app version and device type." **Give Feedback** pinned at the bottom, above the keyboard |
| **Give Feedback** state | Dimmed (0.4) and read as disabled until a topic is picked and the message is valid, **but still pressable**: pressing it then shows every problem and moves focus to the first (6.4-R) |
| **Message** rules | Trimmed; 10–1000 characters, counted as the database counts (6.4 Q2). Errors on blur and on Give Feedback: "Tell us a bit more (at least 10 characters)." / "Use 1000 characters or fewer." Typing past 1000 is allowed; the counter turns red (Q3). **Enter adds a new line**; it never sends |
| **Topic** rule | "Choose a topic." on Give Feedback; picking one hides it |
| The checkbox | Shown only when an address exists: the saved receipts email (`profiles.contact_email`), else the Google sign-in email, lowercased (Q4). It appears once the profile read has finished (usually cached from Profile); a failed read uses the Google email |
| Sending | Spinner and "Sending…" on the button (`aria-busy`), the form `aria-busy`, chips / message / checkbox locked; Back, Escape and a second press are ignored |
| Sent | One insert (no `.select()`). Back to Profile (Profile replaces this screen when nothing is behind), which shows and announces **"Thanks for your feedback"** and puts focus on its **Feedback** row |
| Not sent | Stays; everything kept; Give Feedback enabled again; a message above the form in its own live region, hidden by the next edit: "Couldn't send your feedback. Please try again." |
| Offline (`expo-network`) | "You're offline. Connect and try again." No request is made |
| 11th in 24 h | "You've sent a lot of feedback today. Try again tomorrow." (the server's limit, 6.4-J) |
| Retry | The same message keeps its id, so a send that timed out but arrived isn't stored twice; a "duplicate" answer counts as sent (Q6). Any edit makes it a new message (new id) (6.4-U) |
| Topic picked or text typed + ‹ Back / Android Back / Escape (web) / breadcrumb | "Discard feedback?" · "Your feedback won't be sent." · **Discard** / **Keep editing**. Escape inside the dialog keeps editing. iOS swipe-back is off meanwhile |
| Nothing entered (spaces only, or just the checkbox changed) + Back | Leaves at once; focus on Profile's Feedback row; nothing behind → Profile (Q11) |
| Guest or no session | A Sign in card: "Sign in to send feedback" (h2), "Guests can't send feedback. Sign in with Google to send it.", **Sign in** → `/sign-in?from=feedback` (no Skip; success and Back return to Feedback). No form, no button |
| Session restoring | A small spinner in place of the form |

### Unchanged

- **Profile, Edit profile, Settings, Notifications, My List, History, For You, Home, the Player:** no behaviour change, apart from the items under "Changed on purpose".
- **Sign in** from first launch, Profile, Settings and Edit profile: unchanged (their suites pass untouched).
- **The Taste picker's chips** still act as checkboxes (their suites pass untouched).

### Changed on purpose (approved)

- `/feedback` draws `FeedbackScreen` instead of the stub; `PENDING_FEATURE_COPY.feedback` and its stub test case removed (6.4-N).
- **Sign in** has a fifth origin, `feedback` (`?from=feedback`, 6.4-H).
- **`returnToProfile`** is reused as is: it already takes a focus target, and `'feedback'` was already one of Profile's targets (6.4-K). Nothing duplicated.
- **`DiscardDialog`** takes optional `title`, `body`, `testID` (Edit profile's wording stays the default, 6.4-X).
- **`TasteChip`** takes optional `role` (`'radio'` for Topic; `'checkbox'` by default), `chipRef`, `testID` (6.4-W).
- **`characterCount`** in `edit-profile.ts` is exported for Feedback; its comment now says what it counts (code points, like Postgres `char_length`).
- **`tsconfig.json`** leaves out `supabase/functions/*/index.ts` (Deno code, 6.4-Z).

### Desktop web (≥ 768 px, 6.4-O)

- Its own `AppTopNav` (Profile current), `Home › Profile › Feedback`, a 32 px title.
- The form in a **480 px column** at the 24 px gutter (x = 24 at 768; x = 264 at 1440, level with Profile).
- **Give Feedback at the end of the form** (no pinned bar). The outlined style is kept, as in the wireframe.
- "Discard feedback?" opens as a **centred 440 px dialog**.
- Keyboard: Tab order Profile crumb → Bug → Playback → Content → Suggestion → Other → Message → checkbox → Give Feedback; **Space** toggles a chip or the checkbox (no page scroll); **Enter in the message adds a line**; Escape asks / goes back, and closes the dialog first.

### Data plumbing

- **Table `public.feedback`** (migration `20261031000000_feedback.sql`, §8): `id` (client UUID), `user_id` (server: `auth.uid()`, deleted with the account, Q5), `created_at` (server), `category`, `message`, `contact_ok`, `contact_email` (`''` unless allowed, Q4), `app_version`, `platform`, `os_version`, `app_language`.
- **Server rules:** check constraints (topic list; message trimmed, 10–1000 `char_length`; email `''` when not allowed, else lowercase / valid / ≤ 254; short text ≤ 64); RLS on, **insert only**, only for signed-in non-anonymous users (Q1); insert granted on every column **except `user_id` and `created_at`**, so nobody can send as someone else or backdate past the limit (Q9); a BEFORE INSERT trigger (security definer) refuses the 11th row in the last 24 h with SQLSTATE **PT429** and message `feedback_rate_limited` (PostgREST answers HTTP 429). It takes a per-user lock, so two quick sends can't both slip under the limit, and it lets a retry of an already-stored id reach the primary key (so the app sees "duplicate" = sent, not "limit").
- **Rules** (`feedback.ts`, pure): message length / errors, topic error, validity, dirty, contact email, device details, the row, the UUID, offline from `expo-network`'s state, error kinds and messages.
- **Send** (`feedback-actions.ts`): offline check → `insert(row)` (no `.select()`) → duplicate = sent; PT429 = limit; offline after a network error = offline; anything else = failed.
- **Attached (6.4-G, Q8):** `app_version` = `Constants.expoConfig.version` (as Settings, "1.0.0"); `platform` = `ios` / `android` / `web`; `os_version` = iOS `Platform.Version`, Android `Platform.constants.Release` (API level if missing), `''` on web (not the user agent); `app_language` = `'en'`. No new packages.
- **UUID (Q7):** `crypto.randomUUID()` where present (web, recent Hermes), else v4 from `crypto.getRandomValues`, else `Math.random`. No new package.
- **Slack (N1–N6):** a Database Webhook on INSERT into `public.feedback` calls the **`feedback-notify` Edge Function** (Deno) with a shared-secret header. The function posts topic, the message (cut at 500 characters, Slack markup escaped so it can't `@channel` or add links), app / device, the reply email **only when allowed**, and the row id. Never the user id. A Slack failure is only logged; the row is already stored.

### File map

| File | Purpose |
| --- | --- |
| `src/features/feedback/FeedbackScreen.tsx` (+ test) | **New.** Phone header and pinned button / desktop top bar, breadcrumb and end button; guest card, restoring, form, send error, discard dialog, toast |
| `src/features/feedback/FeedbackFields.tsx` | **New.** `TopicChips` (radio group), `MessageField` (textarea, counter, linked error), `ContactCheckbox`, `FeedbackHelper`, `SendButton` |
| `src/features/feedback/use-feedback.ts` | **New.** The screen hook: form, validation display, send, retries / ids, discard, Back / Android Back / Escape, focus |
| `src/features/feedback/feedback.ts` (+ test) | **New.** Pure rules (above) |
| `src/features/feedback/feedback-actions.ts` (+ test) | **New.** Offline check and the insert |
| `src/features/feedback/feedback-notify.test.ts` | **New.** Tests for the Edge Function's Slack message and secret check |
| `src/constants/feedback.ts`, `src/types/feedback.ts` | **New.** Topics, limits, error codes, copy, layout · types |
| `src/features/sign-in/SignInFromFeedback.test.tsx` | **New test** |
| `supabase/migrations/20261031000000_feedback.sql` | **New.** Table, checks, RLS, grant, limit trigger (§8) |
| `supabase/functions/feedback-notify/index.ts` | **New.** Edge Function (Deno): secret check → Slack |
| `supabase/functions/feedback-notify/slack-message.ts` | **New.** Its pure part: payload → Slack message, escaping, cut, secret compare |
| `src/app/feedback.tsx` | **Shared:** stub → screen |
| Sign in: `app/sign-in.tsx`, `use-sign-in-actions.ts`, `types/auth.ts`; `constants/routes.ts` | **Shared:** `feedback` origin, `signInFromFeedbackHref` |
| `src/constants/pending-features.ts`, `src/components/PendingFeatureScreen.test.tsx` | **Shared:** stub copy and its test case removed |
| `src/features/edit-profile/EditProfileDialogs.tsx`, `edit-profile.ts` | **Shared:** dialog copy props; `characterCount` exported |
| `src/features/taste-picker/TasteChip.tsx` | **Shared:** `role`, `chipRef`, `testID` |
| `src/features/profile/ProfileScreen.test.tsx`, `ProfileAfterEdit.test.tsx` | **Shared:** "Feedback opens the Feedback screen"; the thanks message + focus on the Feedback row |
| `tsconfig.json` | **Shared:** excludes the Deno entry file |
| `TASKS.md` | 6.4 entry; 6.3 marked merged (#16) |

## 3. Layout and accessibility

- **Phones (< 768 px):** 56 px header; Back 44 × 44 at 8 px; title centred. Labels 14 px bold. Chips 44 px tall (Taste picker style, 1.5). Message box **156 px** min (about six 22 px lines), 1.5 px border, 10 px radius, 16 px text, 343 px wide at 375. Helper / counter / errors 13 px. Checkbox row 44 px, box 22 px. Give Feedback 52 px, outlined, in an 84 px bar at the bottom. Measured at 375: no horizontal scroll (375 / 375).
- **Keyboard-avoiding:** `KeyboardAvoidingView` (iOS padding) holds the scroll view **and** the bottom bar, so the button rides above the keyboard; Android resizes by default. `keyboardShouldPersistTaps="handled"`.
- **Colours:** `useTheme()` throughout. Selected chip filled with the text colour; message border the text colour, 6.2's red when invalid (`#C62A2F` light, `#FF6369` dark); helper / counter secondary text; the counter turns red past 1000. Measured at 375 dark: page and button black, text, borders and the checked box white, helper `rgb(176, 180, 186)`, error `rgb(255, 99, 105)`.
- **Headings:** "Feedback" level 1; the dialog heading and the guest card's title level 2.
- **Names and roles:**
  - Topic: `radiogroup` named "Topic", five `radio`s with `aria-checked`; when invalid, `aria-invalid` and `aria-describedby` → "Choose a topic." (web; the hint on phones).
  - Message: a real `<textarea>` named "Message", `aria-describedby` → error (when shown), counter ("n of 1000 characters"), helper; `aria-invalid` when invalid. On phones the same text is its hint. Visible labels are hidden so they aren't read twice.
  - Checkbox: `checkbox` with `aria-checked`, named "You can email me about this, priya@…".
  - "Give Feedback" (button) with `aria-disabled` until ready and `aria-busy` while sending; "Go back"; breadcrumb links. The dialog is named by its heading.
- **Announcements:** the send failure in its own live region above the form; "Thanks for your feedback" through Profile's live region. The counter is linked to the field, not announced on every key.
- **Focus:** the heading on open; the first problem after an early Give Feedback (first chip, or the message); the dialog's heading and back; Sign in after coming back from it; Profile's Feedback row after Back, Discard or a send.
- **Motion:** none added (the dialog follows `BottomSheet`'s Reduce Motion rule).

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| **A** | Form placement | **You chose:** on the page; Give Feedback is its submit, pinned at the bottom on phones (above the keyboard), at the end of the form on desktop |
| **B** | Fields | **You chose:** Topic (required) + Message (required); no rating |
| **C** | Topics | **You chose:** single-select chips in the 1.5 style: Bug · Playback · Content · Suggestion · Other; stored lowercase |
| **D** | Screenshot | **You chose:** none (follow-up) |
| **E** | Message | **You chose:** trimmed, 10–1000, counter "n / 1000"; the two error messages and "Choose a topic." |
| **F** | Email checkbox | **You chose:** "You can email me about this", on by default, only when an address exists; label shows it; `contact_ok` + a snapshot `contact_email` |
| **G** | Attached | **You chose:** app version, platform, OS version, app language; no new packages; the helper line |
| **H** | Guests | **You chose:** can't send; Sign in card; a `feedback` Sign in origin |
| **I** | Table | **You chose:** `public.feedback`, insert-only RLS; insert without `.select()`; client-side id |
| **J** | Server limits | **You chose:** check constraints and a 10-per-24 h trigger with a recognisable error; the "lot of feedback today" message |
| **K** | Success | **You chose:** back to Profile with "Thanks for your feedback", focus on the Feedback row; `returnToProfile` reused |
| **L** | Failure / offline | **You chose:** stay, keep input, inline live-region message hidden on the next edit; the offline message; spinner and locked fields while sending |
| **M** | Leaving | **You chose:** 6.3's dialog with "Discard feedback?" / "Your feedback won't be sent."; same coverage as 6.3 |
| **N** | Entry point | **You chose:** Profile's Feedback row; stub removed |
| **O** | Desktop | **You chose:** 6.2-O / 6.3-O pattern; the Tab order; Enter adds a line |
| **P** | Button | **You chose:** "Give Feedback", 0.4 until ready |
| **Q** | Team notification | **Replaced by N1–N6** (Slack through a Database Webhook) |
| **Q1** | Guests on the server | **You chose:** the same card; the insert policy also refuses anonymous users |
| **Q2** | Counting | **You chose:** code points, as 6.3 and Postgres `char_length` (👍 = 1, "कि" = 2, 👨‍👩‍👧 = 5), so app and server agree |
| **Q3** | Counter / over 1000 | **You chose:** trimmed count; no hard stop; red counter + error past 1000 |
| **Q4** | Contact email | **You chose:** unticked → `contact_ok = false`, `''`; a cleared receipts email falls back to Google's; the checkbox waits for the profile read, a failed read uses Google's |
| **Q5** | Account deletion | **You chose:** `on delete cascade` |
| **Q6** | Retries | **You chose:** the same id across retries; duplicate key = sent |
| **Q7** | UUID | **You chose:** `crypto.randomUUID` → `getRandomValues` → `Math.random`; no package |
| **Q8** | Device values | **You chose:** `ios` / `android` / `web`; iOS version, Android release, `''` on web; `'en'` |
| **Q9** | Limit contract | **You chose:** PT429 + `feedback_rate_limited`; rolling 24 h; `user_id` / `created_at` server-only |
| **Q10** | Visible text | **You chose:** labels "Topic" / "Message"; the placeholder; counter right under the box; helper under the checkbox |
| **Q11** | When to ask | **You chose:** a topic or non-space text; spaces or the checkbox alone leave at once |
| **N1** | Channel | **You chose:** Slack incoming webhook |
| **N2** | Trigger | **You chose:** a Dashboard Database Webhook set up by hand (no URL or secret in the migration) |
| **N3** | Protection | **You chose:** shared secret header; deploy with `--no-verify-jwt`; secrets via `supabase secrets set` |
| **N4** | Message content | **You chose:** topic, message cut at 500, app / device, row id; email only when allowed; never the user id |
| **N5** | Failure | **You chose:** the user still sees thanks; the row is the record; failures only logged |
| **N6** | Code / checks | **You chose:** thin Deno handler + pure formatter tested in Jest; deploy and a real Slack post are yours (§8) |
| R | Give Feedback before it's ready | Dimmed and `aria-disabled`, but **pressable**: pressing shows the errors and moves focus. Otherwise "Choose a topic." could never appear (chips have no blur) |
| S | `aria-disabled` on the web | react-native-web's `Pressable` writes its own `disabled` into `aria-disabled`, and the other route also sets the `<button>`'s `disabled` (no clicks). So the attribute is set on the element itself after each render (§6) |
| T | Offline on the web | Only `NONE`, or not connected on a known type, counts as offline; `UNKNOWN` never does |
| U | Ids after an edit | An edit makes a new message (new id), so an edited message is never mistaken for the earlier one |
| V | Session restoring | A small spinner (the form has nothing to load, unlike 6.3's skeleton) |
| W | Topic chips | `TasteChip` with `role="radio"` inside a `radiogroup`; Tab moves chip to chip (no arrow-key roving) |
| X | Dialog copy | `DiscardDialog` takes `title` / `body` / `testID`, Edit profile's wording by default |
| Y | Checkbox timing | Shown once the profile read settles (cached → at once; live project today → about a second, after one retry) |
| Z | Deno code | `tsconfig.json` excludes `supabase/functions/*/index.ts`; the pure `slack-message.ts` is type-checked and tested through its Jest test |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **115 suites, 1,233 tests** (110 / 1,142 on `main` at `a5c0b1c`, as the 6.3 report's final count; **92 new**, in five new files and one existing one: 53 rules / actions / Slack, 36 screen, 2 Sign in, 1 Profile; one stub case removed). **Final code: 3 full runs, all green** (73–83 s each). One earlier full run during the build was green too, before the §6 button fix |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors |
| `npx expo export -p web` | Builds; `dist/feedback.html` present |

Browser check (built-in browser, dev server on **8081**). The pane's storage had **no `onstar.*` keys and no Supabase session** at the start ("no session"). "Signed in" was shown by putting a sample Google session into the **in-memory** auth store (through Metro's module registry). The tab's `fetch` was **stubbed in memory**: `rest/v1/feedback` answered from a call log (success, 500, PT429 / 429, 23505 / 409, or held), and **any other write to Supabase was refused** in the stub (none was attempted). The profile read went to the live project and returned **406** (the 6.3 columns don't exist yet), so the checkbox fell back to the Google email, as designed. Offline was shown by making `navigator.onLine` false in that tab. At the end the stub, `navigator.onLine` and the auth store were restored, and the one `onstar.*` key the app created (`onstar.notifications`) was removed, so storage matched the empty backup (checked). **No sign-out was called and the Supabase session key was never touched** (there was none).

| Check | Result |
| --- | --- |
| 375 light, no session | ‹ · "Feedback" · Sign in card ("Sign in to send feedback"), no form, no button; focus on the h1; no horizontal scroll |
| 375 light, signed in | Screenshot matches the wireframe with the brief's form: Topic chips, Message box, ticked checkbox with `priya.sharma@gmail.com` (from the Google email, the profile read being 406), helper, outlined **Give Feedback** pinned at the bottom (343 × 52 in an 84 px bar). Back 44 × 44, chips 44 tall, message 343 × 156 `<textarea>`, checkbox row 44, `radiogroup` "Topic" of `radio`s, no horizontal scroll |
| Give Feedback early (real click) | **First found not working on the web** (§6); after the fix: "Tell us a bit more…" in `rgb(198, 42, 47)`, `aria-invalid`, `aria-describedby` = error + counter + helper, focus on the message, no request. With no topic (1440 dark): "Choose a topic." in `rgb(255, 99, 105)`, the group `aria-invalid` and described by it, focus on Bug |
| Typing (real keys) | "  Video stops" · **Enter** · "at 2:10 every time. नमस्ते 👍  " → two lines, nothing sent; counter "40 / 1000" (trimmed, code points); button ready, `aria-disabled="false"` |
| Offline (real click) | "You're offline. Connect and try again." in the live region above the form; **no request**; input kept |
| Failure (stand-in 500) | One `POST /rest/v1/feedback`, no request for the row back, body `{ id: <uuid>, category: "bug", message: "Video stops\nat 2:10 every time. नमस्ते 👍", contact_ok: true, contact_email: "priya.sharma@gmail.com", app_version: "1.0.0", platform: "web", os_version: "", app_language: "en" }`; "Couldn't send your feedback. Please try again." (screenshot); input kept |
| Daily limit (stand-in 429 / PT429) | "You've sent a lot of feedback today. Try again tomorrow."; the retry **reused the same id** |
| Sending (held) | "Sending…" with a spinner, `aria-busy` on the button and form, chips / checkbox `aria-disabled`, textarea read-only, the old error gone (screenshot); a real **Escape** was ignored |
| Success | Released → Profile **replaced** Feedback (nothing behind); "Thanks for your feedback" in Profile's live region (recorded with a DOM observer; gone after 3 s, as designed); **focus on the Feedback row** (screenshot) |
| Discard (real keys / clicks) | From Profile's row: typed "x", **Escape in the textarea** → "Discard feedback?" with focus on its heading (screenshot); Escape → keeps editing, text kept; ‹ Back → **Discard** → Profile, focus on Feedback, nothing sent. Nothing typed + ‹ Back → Profile at once, focus on Feedback |
| Duplicate (stand-in 409 / 23505) | Counted as sent: the screen left |
| 375 dark | Screenshot: black page, white chips / borders / text, error `rgb(255, 99, 105)`, helper `rgb(176, 180, 186)`, checked box white |
| 768 light | Screenshot: top bar, `Home › Profile › Feedback`, 32 px title, 480 px column at x = 24, button at the end of the form (480 × 52), no pinned bar. The page is **840 px wide**: the top bar's known 768–870 px issue (3.1 §10 item 2), not this screen |
| 1440 light | Column at x = 264, no horizontal scroll; Tab order (real keys) Profile crumb → five chips → Message → checkbox → Give Feedback → top bar; **Space** on the checkbox toggled it off and on, no scroll |
| 1440 dark | Screenshot: Home crumb with a topic picked → "Discard feedback?" as a **centred dialog** (440 px at x = 500); Discard → Home, nothing sent |
| Console / server | Only the 406s from the sample session's real profile reads; no server errors |
| **Not checked** | iOS / Android devices and dev builds (the keyboard lifting the pinned button, Android Back, native focus moves, the iOS swipe-back setting, `Platform.constants.Release`, `crypto.randomUUID` on Hermes); **VoiceOver / TalkBack**; **a real insert, RLS, the check constraints and the 10-a-day trigger on Supabase** (the table doesn't exist yet; §8 steps 4–6 are the checks); **the Edge Function, the webhook and a real Slack post** (§8 steps 7–10); a real Google session; the guest (anonymous) state in the browser (no guest session in the pane, and Skip would create a real anonymous user; covered by tests); Safari / Firefox; 768 dark |

**Tests cover:**
- **Rules:** topics and order; empty start; message trimming, code-point counting, every boundary (9 / 10 / 1000 / 1001, emoji, Hindi); errors and copy; validity; dirty (spaces, checkbox); contact email (receipts, cleared, unreadable, guest, none, invalid); OS version for each platform; device cut to 64; the row (ticked, unticked, no address, no topic); UUIDs (each source, v4 shape, uniqueness); error kinds; offline from each network state.
- **Actions:** the insert (table, row, no `.select()`); offline → no request; duplicate = sent; PT429; other errors; a network error that turns out offline; a thrown error; a failed network check.
- **Slack message:** layout; every topic label; no email unless allowed; never the user id; quoting; the 500 cut (emoji-safe); escaping `<!channel>`; non-INSERT / other table / other schema / no record ignored; missing fields; the secret check (match, mismatch, length, missing, not configured).
- **Screen:** layout, names, roles, sizes; dimmed button; desktop; dark red; single topic; counter and red past 1000; errors on blur and as the hint; early press (errors, no send, focus to the first problem); checkbox (Google, receipts, waits for the read, cached, none); send (row, email snapshot, device, thanks, focus target, replace); unticked; sending state; failure + hide on edit; retry id / new id after an edit; duplicate; offline; limit; live region; leaving (nothing, spaces / checkbox, nothing behind, dialog, Android Back, Home crumb, after a send); guest, no session, restoring; focus.
- **Shared:** Profile's Feedback row opens Feedback; back from Feedback shows the thanks once with focus on the Feedback row; Sign in from Feedback.
- **Earlier suites:** all green. Test files changed, and why: `PendingFeatureScreen.test.tsx` (Feedback is no longer a stub), `ProfileScreen.test.tsx` (the Feedback row's test name), `ProfileAfterEdit.test.tsx` (one new test).

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| **Give Feedback couldn't be pressed on the web while dimmed** (browser, real clicks): react-native-web draws it as a `<button>`; passing `aria-disabled` was dropped (its `Pressable` writes its own `disabled` value there), and passing `accessibilityDisabled` set the button's native `disabled` too, which blocks clicks | The attribute is set on the element after each render (6.4-S). Found with real clicks; the Jest tests (native) passed throughout |
| On phones, `disabled={false}` overrode `aria-disabled` (React Native's `Pressable` gives `disabled` priority), so the dimmed button read as enabled | `disabled` is passed only while sending |
| A field's own cap (`maxLength`) counts UTF-16 units, so "1000 + 200" would have stopped 1000 emoji at 600 | The field's cap is 4000 units (only stops huge pastes); the 1000 rule is the counter's and the server's |
| Offline on the web: `expo-network` may report `isConnected: false` with type `UNKNOWN` | `UNKNOWN` never counts as offline (6.4-T); verified in its web source and in the browser |
| Tests: the dimmed-button focus test saw two focus moves (the heading's delayed one on open, then the chip) | The test checks the last move (chip, then the message) |
| Tests: the email under the checkbox is hidden from screen readers (the checkbox's name already has it) | `includeHiddenElements` in those queries |
| Browser check: queries read a hidden copy of the screen (an earlier Feedback still in the stack) | Re-read the visible one; not an app issue |

## 7. Deviations from this brief (and why)

- **Brief Q ("no team notification")** is replaced by your later choice: a Slack message through a Database Webhook and an Edge Function (N1–N6).
- **No real insert in the browser:** the table doesn't exist yet. The real code ran against an **in-memory stand-in for `rest/v1/feedback`** in that tab (§5); tests cover the same paths.
- **No Edge Function run:** it needs your Supabase login, two secrets and a Slack URL. Its message builder and secret check are tested in Jest; §8 has the deploy and a one-row test.
- **Give Feedback is pressable while dimmed** (6.4-R), so "Choose a topic." can show; it reads as disabled.
- **The desktop button stays outlined** (the wireframe's style), where 6.3's desktop Save was filled.
- **No guest (anonymous) state in the browser** (as 6.3): covered by tests.
- **Not separate questions:** 6.4-R to Z.
- **Not committed**, as asked.

## 8. Supabase steps (manual)

Run in **Dashboard → SQL Editor**, in this order. All SQL scripts are safe to run again. Steps 1–3 are still pending from earlier features; 6.4's table doesn't depend on them, but the app's Profile / Settings / Edit profile do.

1. **1.5 Taste picker** (still to run): `supabase/migrations/20261021000000_profile_taste_preferences.sql`.
   **Check:** Table Editor → `profiles` has `genres`, `languages`; Authentication → Policies shows `profiles_select_own`, `profiles_update_own`.
2. **6.2 Settings** (still to run): `supabase/migrations/20261029000000_profile_settings.sql`.
   **Check:** open Settings, flip Data saver, reload: it stays on; the row shows `data_saver = true`.
3. **6.3 Edit profile** (still to run): `supabase/migrations/20261030000000_profile_edit.sql`, then `supabase/migrations/20261030000001_avatars_storage.sql` (or the Storage UI, as 6.3 §8 step 4).
   **Check:** as 6.3 §8 steps 3–4 (three constraints; bucket `avatars` with three policies). After this, the Feedback checkbox shows the saved receipts email instead of the Google one.
4. **6.4 Feedback:** `supabase/migrations/20261031000000_feedback.sql`:
   ```sql
   create table if not exists public.feedback (
     id uuid primary key default gen_random_uuid(),
     user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
     created_at timestamptz not null default now(),
     category text not null, message text not null,
     contact_ok boolean not null default false, contact_email text not null default '',
     app_version text not null default '', platform text not null default '',
     os_version text not null default '', app_language text not null default ''
   );
   -- checks: category list; message trimmed 10–1000; contact_email '' unless contact_ok; short text ≤ 64
   alter table public.feedback enable row level security;
   revoke all on public.feedback from anon, authenticated;
   grant insert (id, category, message, contact_ok, contact_email, app_version, platform, os_version, app_language)
     on public.feedback to authenticated;
   -- policy feedback_insert_own: user_id = auth.uid() and not anonymous
   -- trigger feedback_rate_limit (security definer): the 11th row in 24 h → PT429 'feedback_rate_limited'
   ```
   **Check:** `select conname from pg_constraint where conrelid = 'public.feedback'::regclass order by 1;` lists `feedback_category_check`, `feedback_contact_email_check`, `feedback_message_check`, `feedback_pkey`, `feedback_short_text_check`, `feedback_user_id_fkey`; Authentication → Policies shows **only** `feedback_insert_own` on `feedback`; Database → Triggers shows `feedback_rate_limit`.
5. **Check a real send** (signed in with Google, web or phone): Profile → Feedback → Bug, "The video stops at 2:10." → Give Feedback → Profile says "Thanks for your feedback". Table Editor → `feedback` has the row with your `user_id`, `contact_email` and `app_version = 1.0.0`. Untick the box and send again: `contact_ok = false`, `contact_email = ''`.
6. **Check the limits:** send 10 in a row (any short valid text); the 11th shows "You've sent a lot of feedback today. Try again tomorrow." In the SQL Editor, `select count(*) from public.feedback where user_id = '<your id>' and created_at > now() - interval '24 hours';` returns 10. As a guest, sending isn't offered; a direct insert with the guest's token is refused by `feedback_insert_own`. Afterwards you can delete the test rows in the Table Editor (admins can; users can't).
7. **Slack:** in Slack, **Apps → Incoming Webhooks → Add to Slack**, pick the team channel, copy the webhook URL (`https://hooks.slack.com/services/…`). Keep it secret.
8. **Deploy the Edge Function** (from the project folder; logs in once, links the project, then deploys):
   ```bash
   npx supabase@latest login
   ```
   ```bash
   npx supabase@latest link --project-ref <your-project-ref>
   ```
   ```bash
   npx supabase@latest secrets set FEEDBACK_WEBHOOK_SECRET=<a long random value> SLACK_FEEDBACK_WEBHOOK_URL=<the Slack URL>
   ```
   ```bash
   npx supabase@latest functions deploy feedback-notify --no-verify-jwt
   ```
   **Check:** Dashboard → Edge Functions lists `feedback-notify`; its Secrets show both names.
9. **Database Webhook:** Dashboard → **Database → Webhooks → Create a new hook**: name `feedback_notify`; table `public.feedback`; events **Insert** only; type **Supabase Edge Functions**; function `feedback-notify`; method POST; timeout 5000 ms; HTTP headers: add `x-webhook-secret` = the same value as `FEEDBACK_WEBHOOK_SECRET` (keep `Content-Type: application/json`). Create. (If Webhooks asks to enable the `pg_net` extension, allow it.)
10. **Check Slack:** send one feedback from the app (step 5): within a few seconds the channel shows "New feedback · Bug", the quoted message, "OnStar 1.0.0 · web · en · Reply to: …" and the row id. Edge Functions → `feedback-notify` → Logs shows a 200. A wrong or missing header gives 401 in the logs and no message.
11. Still open from earlier: `notifications`, `saved_series`, `watch_progress` + `hidden_at`, `episode_unlocks`, episode details (5.x §8); 6.5's delete Edge Function (6.2 §8 step 5), which also deletes `avatars/{uid}/`. Feedback rows go with the account automatically (`on delete cascade`).

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `git switch main` → `git pull --ff-only` (to `a5c0b1c`, 6.3 as #16) → `git switch -c feat/feedback` |
| This branch | **Not committed** (as asked). Working tree: 14 modified (incl. `TASKS.md`, `tsconfig.json`), 15 new files (9 in `src/features/feedback/`, 2 in `supabase/functions/feedback-notify/`, the migration) plus this report. Nothing from `dist/` |
| When you say so | `git add -A` → `git commit -m "feat(feedback): Feedback (6.4) with topic, message, reply email, device details, insert-only table with daily limit and Slack notification"` → `git push -u origin feat/feedback` |
| Pull request | `gh pr create --base main --head feat/feedback --title "feat(feedback): Feedback (6.4)" --body-file docs/feature-6.4-feedback-report.md`, or https://github.com/azonova-technologies/onstar-app/compare/main...feat/feedback → **Create pull request** → **Squash and merge** |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/feedback` |
| Clean-up | `feat/edit-profile` (in `main` as #16): `git branch -D feat/edit-profile` and `git push origin --delete feat/edit-profile`. Still listed in 6.3: local `feat/settings`, `feat/notifications`, `feat/history`, `feat/episodes-sheet`, the 1.5 docs branch, merged remote branches |

## 10. Follow-up tasks

1. **Screenshot attachment** (6.4-D): a picker like 6.3's, a private `feedback` bucket, a `screenshot_path` column, and the Slack message linking a signed URL.
2. **Admin "Support tickets"**: a staff screen reading `public.feedback` (admin role or service role), with status / assignee columns and replies to `contact_email` when `contact_ok`.
3. **Run the SQL scripts and set up Slack** (§8 steps 1–10), then the real checks (steps 5, 6, 10).
4. **Device checks:** iOS / Android (the keyboard lifting the pinned button, Android Back, the swipe-back setting, `os_version`, the UUID source); **VoiceOver / TalkBack** (the radio group, the textarea's hint, the checkbox, the dimmed button, the dialog, "Thanks for your feedback").
5. **Thanks after a non-Profile return:** if Feedback is ever opened from somewhere other than Profile, the thanks message waits for Profile's next visit (same as 6.3's "Profile saved"). Today Feedback only opens from Profile.
6. **Topic arrow keys** (6.4-W): roving focus with ← / → inside the radio group, if wanted.
7. **Top bar at 768–870 px** (3.1 §10 item 2): still makes the page 840 px wide at 768.
8. Carry-overs from 6.3 §10 (mobile number + OTP, 6.5 Delete account, `linkIdentity`, the Settings suite linger).

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions (no new packages in 6.4) |
| `npm start` / `npm run web` | Expo Go / web at `http://localhost:8081`; starts the local video server on 8090 too |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |
| `npx supabase@latest functions deploy feedback-notify --no-verify-jwt` | Deploy the Slack function (§8 step 8) |

**Reach the screen:** Profile → **Feedback**, or `/feedback`.

**See each state:**
- **Guest / no session:** the Sign in card.
- **Signed in:** the form; sending needs the §8 step 4 script (until then: "Couldn't send your feedback. Please try again.").
- **Errors:** press Give Feedback with nothing entered; type more than 1000 characters.
- **Offline:** turn off Wi-Fi / mobile data (or the browser's offline mode) and press Give Feedback.
- **Discard:** pick a topic, then ‹ / Escape / Android Back.
- **Slack:** after §8 steps 7–9, every send posts to the channel.

---

## Summary

✅ **What was built**
- The Feedback screen (wireframe 6.4 with your form): **Topic** chips, a **Message** box with a live counter, **"You can email me about this"** with the reply address, and **Give Feedback** pinned at the bottom on phones.
- Clear rules (10–1000 characters, a topic), errors on blur and when pressing Give Feedback early; app version and device type attached automatically.
- Sent → back to Profile with "Thanks for your feedback"; not sent → nothing lost, with the reason (problem, offline, or the 10-a-day limit). Retries never store a message twice.
- "Discard feedback?" on ‹ Back, Android Back, Escape and the breadcrumb. Guests get a Sign in card.
- Supabase: an insert-only `feedback` table with server checks and a 10-per-24 h limit; users can't read, change or delete rows.
- **Slack:** an Edge Function posts every new feedback to the team channel through a Database Webhook (email only when allowed, text escaped).
- Desktop: `Home › Profile › Feedback`, a 480 px form with the button at its end, centred dialog. Light and dark, 44 px targets, a radio group, a real textarea with linked errors.
- 92 new tests (1,233 total); lint, typecheck and export clean. Browser-checked at 375 px light and dark, 768 px, and 1440 px light and dark, with no session and a sample signed-in session.

⚠️ **Assumptions made**
- The reply address is the receipts email, else the Google email; it's stored only when the box is ticked.
- Character counts follow the database (code points), so a few combined emoji count as more than one.
- The send and the limit were checked against an in-memory stand-in and tests, not the real Supabase project; the Slack function wasn't deployed.

🔲 **Follow-up tasks**
- Run the SQL scripts, deploy the Slack function and add the webhook (§8); then your go-ahead to commit, push and open the `feat/feedback` PR.
- Screenshot attachment; the admin Support tickets screen.
- Device and screen-reader checks.
