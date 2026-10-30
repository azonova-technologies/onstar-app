# Feature 6.3 — Edit profile: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-30
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Repository:** https://github.com/azonova-technologies/onstar-app
**Branch:** `feat/edit-profile`, cut from `main` at `9a2e4cb` (6.2 is squash-merged as #15). **Nothing committed or pushed yet**, as asked (§9)
**Status:** Built and verified on web: tests (110 suites, 1,142 tests; 3 of 3 full runs green on the final code), lint, typecheck, static export, and a browser check at 375 px in light and dark, 768 px, and 1440 px in light and dark, with no session and with a sample signed-in session (§5). **The new migration and the Storage script have not been run** (nor the 1.5 and 6.2 ones), so on the live project the profile read returns 406 / 400 and the screen shows its "Couldn't load your profile" + Retry state. The save and upload paths were checked in the browser against an **in-memory stand-in for Supabase** in that tab, and by tests. **No real upload** to Supabase Storage was made. Not run on iOS / Android devices or with VoiceOver / TalkBack (§5).

Decision letters restart at **A for 6.3**. Earlier decisions are written "6.2-O", "6.1-M" and so on.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **6.3 Edit profile** (PDF page 5) | `‹` · "Edit profile" (centred) · **Save**; PHOTO circle with **Change photo** under it; **Name** `[Name]`; **Email (optional)** `you@example.com`; **Mobile number** `+91 98XXX XXX10` (greyed) and "Verified. Changing it needs a new OTP." Notes: "Email is used for receipts only." · "Photo goes to storage; the profile keeps the URL." |
| Your brief | Label just "Email"; the mobile box is a read-only placeholder that toasts "Mobile number verification is coming soon"; no OTP, phone column or phone provider. Save rules, discard dialog, validation, photo pipeline (`expo-image-picker`, square 512 JPEG, upload on Save, `avatars/{uid}/{timestamp}.jpg`, ArrayBuffer on RN, delete the old file), receipts email is **not** the auth email, desktop as 6.2-O, quality bar |
| `docs/feature-6.2-settings-report.md` | Format; 6.2-O (desktop pattern); 6.2-P / T (`retry: 1`); §8 pending migrations; §10 item 1 (flaky test) |
| `docs/feature-6.1-profile-report.md` | 6.1-D (`/edit-profile` stub), 6.1-M (focus return), 6.1-O (stack screens draw their own top bar), 6.1-A / L (Google name / photo, initials), §8 step 3 (`display_name`, `avatar_url`), §10 item 4 (`linkIdentity`) |
| 1.3 / 1.5 reports | Guests are anonymous Supabase users; RLS own-row policies; column-level `UPDATE` grants (1.5-K); `.single()` after an update (1.5-J) |
| `TASKS.md`, codebase | `useProfile` / `identityFor`, `ProfileAvatar`, `GuestSignInCard`, `BottomSheet`, `Breadcrumb`, `AppTopNav`, `useToast` + live region, `focusWhenReady`, `profileQueryRetry`, Settings' Escape / Android Back / dialog patterns, the Jest mocks for `expo-video` and `expo-network` |
| Expo SDK 57 docs | `expo-image-picker`: in Expo Go; `allowsEditing` on Android / iOS only (iOS always square; no crop on web); camera and library work on web but must be opened from a click; permissions do nothing on web; `canAskAgain`. `expo-image-manipulator`: `ImageManipulator.manipulate(uri).crop().resize().renderAsync()` → `saveAsync({ format, compress, base64 })` (`manipulateAsync` is deprecated); web supported |
| Your answers to Q1–Q18 | **All eighteen recommendations approved** (§4, marked) |

## 2. What was built

### Behaviour (phones, < 768 px)

| Action | Result |
| --- | --- |
| Open from Profile's **Edit**, or `/edit-profile` | Stack screen: ‹ Back · "Edit profile" (h1, centred, 18 px) · **Save** (text, right). No bottom tabs. Focus goes to the heading |
| First draw | The cached profile values at once when Profile has read them; otherwise a **skeleton** (grey circle and fields, "Loading your profile"), no full-screen spinner. A fresher read replaces cached values **only while nothing has been touched** (6.3-W) |
| Read fails | "Couldn't load your profile." with **Retry**; Save stays off |
| Nothing saved yet (Google user) | Name = Google `full_name`, Email = the Google sign-in email (lowercased), photo = Google `picture`. The email pre-fill counts as a change, so Save is on and one Save stores it (6.3-C) |
| **Save** state | Off until something changed **and** everything is valid; dimmed (0.4) when off; a spinner (`aria-busy`) while saving, fields locked, Back ignored |
| Save succeeds | Writes **only the changed columns**, trimmed / lowercased; updates the cached profile; back to Profile (or Profile replaces this screen when nothing is behind), which shows "Profile saved" (toast + live region) and puts focus on **Edit** |
| Save fails | Stays, keeps every input, shows "Couldn't save your profile. Please try again." above the fields (live region); typing again hides it |
| **Name** | Trimmed; required; 1–50 characters (a Hindi letter or emoji counts as one). Errors on blur, on Enter, or on Save: "Enter your name." / "Use 50 characters or fewer." |
| **Email** | Trimmed, lowercased; may be empty (6.3-A); otherwise a valid format, ≤ 254 characters: "Enter an email like you@example.com." / "Use 254 characters or fewer." Helper "Used for receipts only." Stored in `profiles.contact_email`; `auth.updateUser` is never called |
| **Mobile number** | Greyed, read-only box "Add mobile number", helper "Mobile number sign-in is coming soon."; tapping anywhere → toast "Mobile number verification is coming soon". No OTP, no phone column |
| **Change photo** (phones) | A sheet: **Take photo** · **Choose from library** · **Remove photo** (only when a photo is shown) · Cancel. The picker's square editor, then a centred square crop → 512 × 512 → JPEG 0.8. The preview shows at once ("New photo ready. Save to keep it." is announced). Nothing is uploaded before Save |
| Permission refused | "Allow photo access to change your photo." / "Allow camera access to take a photo." under the photo; **Open settings** when the system won't ask again |
| Unusable file (GIF, unreadable) | "Couldn't use that photo. Try another one." Photo unchanged |
| **Remove photo** | Initials at once ("Photo removed. Save to keep it."); Save stores `avatar_url = ''` and deletes our old file. Google's photo is not shown again (6.3-K, T) |
| Photo Save | Upload `avatars/{uid}/{timestamp}.jpg` (ArrayBuffer, `image/jpeg`, no upsert) → write `avatar_url` (public URL) → delete the previous file **only if it is ours** (never Google's). If the row write fails, the new file is deleted again |
| Unsaved changes + ‹ Back / Android Back / Escape (web) / breadcrumb | "Discard changes?" · "Your changes to your profile won't be saved." · **Discard** / **Keep editing**. Escape inside the dialog keeps editing. The iOS swipe-back gesture is off while there are unsaved changes |
| Nothing changed + Back | Leaves at once; focus on Profile's Edit (6.1-M); nothing behind → Profile |
| Guest or no session | A Sign in card: "Sign in to edit your profile" (h2), "Guests can't change their name or photo. Sign in with Google to set up your profile.", **Sign in** → `/sign-in?from=edit-profile` (no Skip; success and Back return to Edit profile). No form, no Save, nothing read |
| Session restoring | The skeleton |

### Unchanged

- **Profile, Settings, Notifications, My List, History, For You, Home, the Player, Up next:** no behaviour change, apart from the items under "Changed on purpose".
- **Sign in** from first launch, Profile and Settings: unchanged (their suites pass untouched).
- **Profile's second line** stays the sign-in email (6.1-A), not the receipts email.

### Changed on purpose (approved)

- `/edit-profile` draws `EditProfileScreen` instead of the stub; `PENDING_FEATURE_COPY.editProfile` removed.
- **Profile** shows the saved name and photo first, Google's when nothing is saved or the row can't be read (6.3-D, E), and shows a message another screen leaves for it ("Profile saved").
- **The desktop top-bar avatar** shows the same photo / initials as Profile (person icon for guests), from the same query (6.3-P).
- **Sign in** has a fourth origin, `editProfile` (`?from=edit-profile`).
- **`SeriesScreen.test.tsx`**: the flaky "at 0 the next episode plays" test waits up to 5 s instead of 1 s (6.3-Q, §5).

### Desktop web (≥ 768 px, 6.3-O)

- Its own `AppTopNav` (Profile current), `Home › Profile › Edit profile`, a 32 px title.
- The form in a **480 px column**, left-aligned at the 24 px gutter (x = 24 at 768; x = 264 at 1440, level with Profile).
- **Save is a filled button at the end of the form** (no header Save). **Change photo opens the browser's file window directly**; **Remove photo** sits beside it when there's a photo.
- "Discard changes?" opens as a **centred 440 px dialog**.
- Keyboard: Tab order Home → Profile → Change photo → Remove photo → Name → Email → Mobile number → Save; **Enter** in a field saves when Save is on (shows the errors when it isn't); **Escape** asks / goes back, and closes a dialog first.

### Data plumbing

- **`useProfileDetails()`** (new): reads `display_name, contact_email, avatar_url` (`retry: 1`), idle for guests and without a session. Used by Edit profile, Profile, and `ProfileAvatarProvider` (root layout) for the top bar.
- **Meaning of values (6.3-T):** `NULL` = never set → Google's name / photo / sign-in email fill in; `''` = cleared on purpose (`contact_email`, `avatar_url`) → no fallback.
- **Rules** (`edit-profile.ts`, pure): normalizing, validation, `baselineFor` (Google pre-fill), `changedColumns`, `isDirty`, `isUntouched`, `previewPhotoUrl`, `avatarPath`, `ownAvatarPath` (only this user's files in our bucket, never `..`), `squareCrop`.
- **Save** (`saveProfileDetails`): upload → `update(changed).eq(id).select().single()` → delete previous; rollback of the upload when the row write fails. The previous file is recognised by the bucket's own public-URL prefix (`getPublicUrl('')`), not an env variable.
- **Photo** (`pickPhoto`, `preparePhoto`): permissions on phones only; `allowsEditing` on phones; centred square crop on every platform; a 0 × 0 size from the gallery is read from the image first.
- **Upload body:** `base64ToArrayBuffer` (`src/lib/base64.ts`, no package) from the manipulator's base64 output, on every platform.
- **Focus / message back to Profile:** `returnToProfile(target, message?)` (in `use-profile.ts`).
- **New packages:** `expo-image-picker ~57.0.20`, `expo-image-manipulator ~57.0.21` (`npx expo install`; both in Expo Go). `app.json` has the picker's config plugin with photo and camera permission messages and **no microphone** (used by development / store builds only). Jest maps both to stand-ins in `src/test-support/`, like `expo-video` / `expo-network`.

### File map

| File | Purpose |
| --- | --- |
| `src/features/edit-profile/EditProfileScreen.tsx` (+ test) | **New.** Phone header with Save / desktop top bar, breadcrumb and end Save; skeleton, load error, guest card, form, dialogs, toast |
| `src/features/edit-profile/EditProfileFields.tsx` | **New.** `PhotoPicker`, `TextField` (labelled, error linked), `MobileNumberBox`, `FormSkeleton`, error red |
| `src/features/edit-profile/EditProfileDialogs.tsx` | **New.** `PhotoSheet` and `DiscardDialog` on 3.3's `BottomSheet` |
| `src/features/edit-profile/use-edit-profile.ts` | **New.** The screen hook: form, validation display, Save, photo, discard, Back / Android Back / Escape, focus |
| `src/features/edit-profile/edit-profile.ts` (+ test) | **New.** Pure rules (above) |
| `src/features/edit-profile/profile-details-actions.ts` (+ test) | **New.** Read, save (upload / update / delete / rollback) |
| `src/features/edit-profile/pick-photo.ts` (+ test) | **New.** Picker + manipulator pipeline |
| `src/hooks/use-profile-details.ts` | **New.** The shared query |
| `src/features/profile/ProfileAvatarProvider.tsx`, `profile-avatar-context.ts` | **New.** The top bar's avatar, without `AppTopNav` importing Supabase (6.3-U) |
| `src/components/TopNavAvatar.tsx` | **New.** Photo / initials / person icon inside the top bar's Profile button |
| `src/lib/base64.ts` | **New.** Base64 → ArrayBuffer |
| `src/constants/edit-profile.ts`, `src/types/edit-profile.ts` | **New.** Columns, limits, bucket, image settings, copy, layout · types |
| `src/test-support/expo-image-picker-mock.ts`, `expo-image-manipulator-mock.ts`, `profile-supabase-fake.ts` | **New.** Jest stand-ins and an in-memory Supabase (one row + the bucket + a call log) |
| `src/features/profile/ProfileAfterEdit.test.tsx`, `src/features/sign-in/SignInFromEditProfile.test.tsx` | **New tests** |
| `supabase/migrations/20261030000000_profile_edit.sql` | **New.** Columns, checks, grant (§8) |
| `supabase/migrations/20261030000001_avatars_storage.sql` | **New.** Bucket and Storage policies (§8) |
| `src/app/edit-profile.tsx` | **Shared:** stub → screen |
| `src/app/_layout.tsx` | **Shared:** `<ProfileAvatarProvider>` |
| `src/components/AppTopNav.tsx` | **Shared:** `TopNavAvatar` instead of the person icon |
| `src/features/profile/profile.ts` | **Shared:** `googleProfile`, `effectivePhotoUrl`; `identityFor(session, status, details?)` |
| `src/features/profile/use-profile.ts` | **Shared:** reads `useProfileDetails`; `returnToProfile` + pending message |
| `src/features/profile/GuestSignInCard.tsx` | **Shared:** optional `title`, `body`, `testID` |
| Sign in: `app/sign-in.tsx`, `use-sign-in-actions.ts`, `types/auth.ts` | **Shared:** `editProfile` origin |
| `src/constants/routes.ts`, `pending-features.ts`, `profile.ts` | **Shared:** `signInFromEditProfileHref`; stub copy removed; `profile-details` query key |
| `src/components/PendingFeatureScreen.test.tsx` | **Shared:** the Edit profile stub case removed (it's no longer a stub) |
| `src/features/series/SeriesScreen.test.tsx` | **Shared:** 5 s timeout on two waits (6.3-Q) |
| `package.json`, `package-lock.json`, `app.json` | **Shared:** two packages, Jest mappings, picker config plugin |
| `TASKS.md` | 6.3 entry; 6.2 marked merged (#15) |

## 3. Layout and accessibility

- **Phones (< 768 px):** 56 px header; Back 44 × 44 at 8 px; title centred; Save 51 × 44 ending 8 px from the edge. Photo 96 px, Change photo 44 tall. Labels 14 px bold; fields **48 px** tall, 1.5 px border, 10 px radius, 16 px text, at the 16 px gutter (343 px wide at 375). Helpers / errors 13 px. Measured at 375: no horizontal scroll (375 / 375).
- **Colours:** `useTheme()` throughout. Fields: text colour border on the page background; the mobile box `backgroundElement` with a `backgroundSelected` border and secondary text; errors and an invalid field's border in 6.2's red (`#C62A2F` light, `#FF6369` dark). Measured at 375 dark: page black, field text and border white, mobile box `rgb(33, 34, 37)`, helpers `rgb(176, 180, 186)`; error `rgb(255, 99, 105)` at 1440 dark.
- **Headings:** "Edit profile" level 1; dialog headings and the guest card's title level 2.
- **Names and roles:**
  - Fields: real `<input>`s named "Name" and "Email" (`type="email"`), `aria-invalid` and `aria-describedby` → the error and helper on the web; on phones the error and helper are the field's hint. The visible labels are hidden so they aren't read twice.
  - "Mobile number, coming soon" (button); its visible label, placeholder and helper are hidden.
  - "Profile photo" (image) when a photo is shown; initials are hidden. "Change photo", "Remove photo", "Save" (with `aria-disabled`, `aria-busy`), "Go back" (buttons). Breadcrumb links.
  - Dialogs named by their headings ("Profile photo", "Discard changes?").
- **Announcements:** through the always-mounted live region: "Mobile number verification is coming soon", "New photo ready. Save to keep it.", "Photo removed. Save to keep it.", the photo problems, and "Profile saved" on Profile. The save failure is its own live region above the fields.
- **Focus:** the heading on open; into a dialog's heading and back; Sign in after coming back from it; Profile's Edit after Back, Discard or Save (Profile's Sign in for guests).
- **Keyboard (web):** as §2 desktop. Escape is heard in the **capture phase on keyup** (6.3-V).
- **Keyboard-avoiding:** `KeyboardAvoidingView` (iOS padding) around the scroll view; taps on buttons work while the keyboard is up (`keyboardShouldPersistTaps="handled"`).
- **Motion:** none added (dialogs follow `BottomSheet`'s Reduce Motion rule).

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| **A** | Email required? | **You chose:** optional (empty allowed); validated when filled in |
| **B** | Column | **You chose:** `profiles.contact_email`, separate from `auth.users.email` |
| **C** | Email pre-fill | **You chose:** the Google sign-in email when `contact_email` is empty; it counts as a change, so one Save stores it |
| **D** | Google name / photo | **You chose:** used when `display_name` / `avatar_url` are empty, everywhere; Google's photo URL is kept, not copied; only our own uploads are ever deleted |
| **E** | One source | **You chose:** `useProfileIdentity`-style shared query, built as `useProfileDetails()` (`retry: 1`); `identityFor` reads it first; Save updates the cache |
| **F** | Mobile box | **You chose:** "Add mobile number", greyed; helper "Mobile number sign-in is coming soon." |
| **G** | Guests | **You chose:** no editing; a Sign in card on `/edit-profile` (`?from=edit-profile`, no Skip, back to Edit profile) |
| **H** | Server-side block | **You chose:** Storage policies refuse anonymous users; no guest block on the profile columns |
| **I** | Bucket | **You chose:** public `avatars`, write / delete only in your own folder |
| **J** | Camera | **You chose:** phones: a sheet (Take photo / Choose from library / Remove photo / Cancel); web and desktop: the file window at once plus a Remove photo button |
| **K** | Remove photo | **You chose:** yes; stores none; initials, not Google's photo |
| **L** | Format | **You chose:** square, 512 × 512, JPEG 0.8; bucket 2 MB, JPEG / PNG / WebP; GIF or unreadable → "Couldn't use that photo." |
| **M** | Permission denied | **You chose:** inline message; Open settings on phones when the system won't ask again |
| **N** | Save order | **You chose:** upload → row → delete old (ignored if it fails); row failure deletes the new upload; a new file name per save |
| **O** | Desktop | **You chose:** 6.2-O pattern, 480 px form, Save at its end, centred dialogs |
| **P** | Top-bar avatar | **You chose:** photo / initials from the same data; person icon for guests |
| **Q** | Flaky test | **You chose:** `{ timeout: 5000 }` on its two waits (done, §5) |
| **R** | Migration | **You chose:** `20261030000000_profile_edit.sql`; `handle_new_user` unchanged |
| S | Save failure message | Shown above the fields in its own live region, kept until the next edit (a toast would vanish after 3 s) |
| T | "None" vs "never set" | `''` for a removed photo / emptied email, `NULL` for never set, so the Google fallback can tell them apart; the check constraints allow `''` |
| U | Top-bar avatar wiring | A React context filled in the root layout, so `AppTopNav` doesn't import the auth store / Supabase client (six older suites render the top bar without mocking Supabase and failed to load otherwise, §6) |
| V | Escape on web | Listened for on **keyup, in the capture phase**: the text field stops key events bubbling, and the dialog closes on Escape's keyup, so opening it on keydown closed it again at once (§6) |
| W | Fresher read | Replaces the cached starting values only while nothing has been typed or picked |
| X | Web file window | Doesn't lock Save / Change photo while open (a browser may never report a cancel); phones do lock |
| Y | iOS swipe-back | Off while there are unsaved changes (`Stack.Screen options={{ gestureEnabled }}`), so it can't skip "Discard changes?" |
| Z | Sign in origin | A fourth origin, `editProfile`, beside `launch` / `profile` / `settings` |

## 5. Verification

| Check | Result |
| --- | --- |
| `npm test` | **110 suites, 1,142 tests** (1,037 on `main`; **105 new** in six new files: 41 rules, 8 actions, 7 picker, 40 screen, 8 Profile / top bar, 2 Sign in; one stub case removed). **Final code: 3 full runs, all green.** Earlier during the build: run 1 had six older suites fail to load (fixed, §6); then 5 runs (4 green, 1 with one new test failing on timing, fixed, §6); then 3 runs green; the 3 final runs came after the browser fixes. The Series page test that used to flake passed in all 11 runs where its suite loaded (it was one of the six in that first run) |
| Flaky test (6.2 §10 item 1) | What I found before changing it: the test runs the real Up next countdown (5 ticks of 10 ms), then waits for the route change and the new player's `play()` with `waitFor`'s **default 1 s timeout** (no `asyncUtilTimeout` is set anywhere). It passed 3 of 3 runs on its own. In a full parallel run, timer delays plus the refetch can pass 1 s. With your approval (Q17) both waits now allow 5 s. It passed in all 11 full runs since (the row above) |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors |
| `npx expo export -p web` | Builds; `dist/edit-profile.html` present |

Browser check (built-in browser, dev server on **8081**). The pane's storage had **no `onstar.*` keys and no Supabase session** at the start, so the stored state was "no session". "Signed in" was shown by putting a sample Google session into the **in-memory** auth store (through Metro's module registry). The live project's profile read for that sample user returns **406** (no row), so for the save and photo checks the tab's `fetch` was **stubbed in memory**: `rest/v1/profiles` and `storage/v1/object/avatars` answered from an in-memory row and call log. Everything else (picker, manipulator, upload body, URL, delete) was the real app code. Nothing reached the real database or bucket. A file choice was simulated by giving the picker's hidden file input a generated JPEG (the pane can't use a real file window). At the end the two `onstar.*` keys the app created (`onstar.settings`, `onstar.notifications`, default values) were removed, so storage matched the empty backup (checked). **No sign-out was called and the Supabase session key was never touched** (there was none).

| Check | Result |
| --- | --- |
| 375 light, no session | Screenshot: ‹ · "Edit profile" · Sign in card ("Sign in to edit your profile"), no form, no Save |
| Real read (sample session) | 406 from the live project → "Couldn't load your profile." + **Retry**, Save off |
| 375 light, signed in (Retry with the stand-in) | Screenshot matches the wireframe with the brief's changes: Google name, pre-filled email, initials "PS", Save on (6.3-C). Back 44 × 44, Save 51 × 44, fields 343 × 48, no horizontal scroll, focus on the heading |
| Mobile box (real click) | Toast and live region "Mobile number verification is coming soon"; no request |
| Validation (real keys) | Name cleared + Tab → "Enter your name."; "priya@" + Tab → "Enter an email like you@example.com."; `aria-invalid`, `aria-describedby`, red `rgb(198, 42, 47)`, Save off (screenshot) |
| Enter to save (real keys) | "  Priya S " / " Priya.S@Example.COM" → one `PATCH {"display_name":"Priya S","contact_email":"priya.s@example.com"}` → Profile shows "Priya S", focus on Edit |
| Save (real click) and "Profile saved" | `PATCH {"display_name":"Priya Sharma"}` only; "Profile saved" in Profile's toast and live region for 3 s (recorded with a DOM observer; my first two checks read it after it had gone) |
| Photo, web (real click on Change photo) | File window opened once (`accept=image/*`); 1200 × 800 test image → preview `blob:` of a **512 × 512 JPEG (4.6 KB), centre square** (zoomed screenshot); "New photo ready…" announced; Remove photo appears; nothing uploaded |
| Upload failure | Stand-in upload returned 500 → "Couldn't save your profile. Please try again.", stays, preview kept, no row write (screenshot) |
| Upload success, twice | `upload avatars/{uid}/{timestamp}.jpg` (ArrayBuffer, 4,572 bytes) → `PATCH {"avatar_url":"https://…/object/public/avatars/{uid}/{timestamp}.jpg"}` → Profile updated at once; second save → `DELETE` of the first file. The real image then 404s (the file only exists in the stand-in), so Profile and the top bar fall back to initials, as designed |
| Discard (real keys) | Typed a letter, **Escape in the Name field** → "Discard changes?" with focus on its heading (screenshot, after the §6 fix); Escape → keeps editing with the text kept; ‹ Back → Discard → Profile (nothing behind), focus on Edit, nothing written |
| 375 dark | Screenshot: black page, white fields and text, mobile box `rgb(33, 34, 37)`, helpers `rgb(176, 180, 186)` |
| 768 light | Screenshot: top bar, `Home › Profile › Edit profile`, 32 px title, 480 px column at x = 24, one Save at the end. The page is **840 px wide**: the top bar's known 768–870 px issue (3.1 §10 item 2), not this screen |
| 1440 light | 480 px column at x = 264, no horizontal scroll; Change photo → file window, no sheet; Tab order as §2; Enter in Name saves; **top-bar avatar shows the saved photo** (zoomed screenshot) |
| 1440 dark | Screenshot: the fresher read replaced cached "Old name" with "Fresh name" and the photo (6.3-W); the photo in the form and the top bar; error `rgb(255, 99, 105)`; "Discard changes?" a centred 440 px dialog at x = 500 (screenshot) |
| Console / server | Only the 406s from the sample session's real reads; no server errors |
| **Not checked** | iOS / Android devices and dev builds (camera, the photo library, the crop editor, permission prompts and Open settings, Android Back, the keyboard-avoiding layout, native focus moves, the iOS swipe-back setting); **VoiceOver / TalkBack**; **a real upload, URL, delete and row write on Supabase** (the bucket, columns and policies don't exist yet; §8 step 6 is the check); a real Google session; the guest (anonymous) state in the browser (no guest session in the pane, and Skip would create a real anonymous user; covered by tests); Safari / Firefox; 768 dark; files larger than 2 MB against the bucket limit |

**Tests cover:**
- **Rules:** name (required, trimmed, 50 characters, Hindi / emoji); email (optional, formats, 254, trim / lowercase); starting values (nothing saved, saved, cleared, no Google data); dirty / untouched; changed columns (normalized, emptied email, photo only, the pre-fill); preview; path; own-file check (another user, `..`, Google); square crop; identity on Profile and the top bar; base64 decoding.
- **Actions:** read and parsing; failed read; name only (no storage); photo (order, ArrayBuffer bytes, JPEG, no upsert, delete old); never deletes Google's or another user's file; Remove; upload failure; row failure → new file deleted, old kept.
- **Picker:** library and camera (permission, options, crop / resize / save chain), web (no prompt, no editor), denied (can / can't ask again), cancelled, GIF, unreadable, 0 × 0 size.
- **Screen:** layout and names; "Email" without "(optional)"; no "+91" / OTP; targets; mobile toast (no request); dark colours; desktop; cached first draw, skeleton, Google pre-fill + Save, read failure + Retry, fresher read (untouched / typed); Save state; each validation message and its hint; Enter; Save success (columns, cache, message, replace when nothing is behind), saving state, failure; photo flow end to end, camera, upload failure, Remove, no-photo sheet, permission denied (both), unusable; leaving (no changes, nothing behind, Discard / Keep editing, Android Back, Home crumb, swipe gesture); guest, no session, restoring; focus.
- **Shared:** Profile with saved details, the cache update, the unreadable row, "Profile saved" once + focus; the top-bar avatar (photo, initials, guest, no provider); Sign in from Edit profile.
- **Earlier suites:** all green. Test files changed, and why: `PendingFeatureScreen.test.tsx` (Edit profile is no longer a stub) and `SeriesScreen.test.tsx` (the approved timeout).

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| **Six older suites failed to load** (`AppTopNav`, Player, Series, Genre, Collection, stub screen): the top-bar avatar pulled the auth store and Supabase client into `AppTopNav`, and those suites don't mock Supabase | The avatar comes from a React context filled in the root layout (6.3-U); `AppTopNav` imports no Supabase code; without the provider it shows the icon |
| **Escape typed in a field did nothing** (browser): react-native-web's `TextInput` stops key events bubbling | Listen in the capture phase (6.3-V) |
| **"Discard changes?" opened and closed at once** on a real Escape: the Modal closes on that key's keyup | Act on keyup (6.3-V). Found with real keys; a keydown-only script had opened it fine |
| **A refetch didn't reach an untouched form** (browser): the form kept the first, cached values (an old photo that 404'd) | A fresher read replaces untouched values (6.3-W) |
| Web: a cancelled file window might never resolve, locking Save and Change photo | No lock on web (6.3-X) |
| React Compiler lint: refs read during render through the hook's return object | Destructured the hook's values (as 6.2) |
| Jest stayed open ~5 minutes after the screen suite: finished mutations keep a 5-minute clean-up timer | `mutations: { gcTime: Infinity }` in the test client (as the Taste picker suites). **The 6.2 Settings suite has the same 5-minute linger** (left as is; harmless in full runs) |
| One new test failed in 1 of 5 full runs: it read Profile before TanStack Query had handed the cache update to React | `waitFor` the re-draw |
| expo-image's test double keeps `source` as an array; hidden elements need `includeHiddenElements` | Test helpers |
| Running Prettier on one test file reformatted all of it (the repo isn't Prettier-formatted) | Restored, and only my lines changed |

## 7. Deviations from this brief (and why)

- **No real upload / row write in the browser:** the migrations and bucket don't exist yet, and the sample session has no row. The real code ran against an **in-memory stand-in for the two Supabase endpoints** in that tab (§5); tests cover the same paths.
- **No guest (anonymous) state in the browser:** the pane had no session, and Skip would create a real anonymous user. "No session" shows the same card; the guest case is covered by tests.
- **Camera on web:** not offered (the file window opens directly, 6.3-J); phones get Take photo.
- **Not separate questions:** 6.3-S to Z.
- **Not committed**, as asked.

## 8. Supabase steps (manual SQL)

Run in **Dashboard → SQL Editor**, in this order. All four are safe to run again.

1. **1.5 Taste picker** (still to run): `supabase/migrations/20261021000000_profile_taste_preferences.sql`: RLS on `profiles`, `genres` / `languages`, the own-row select / update policies, and the column-grant setup.
   **Check:** Table Editor → `profiles` has `genres`, `languages`; Authentication → Policies shows `profiles_select_own`, `profiles_update_own`.
2. **6.2 Settings** (still to run): `supabase/migrations/20261029000000_profile_settings.sql`.
   **Check:** open Settings, flip Data saver, reload: it stays on; the row shows `data_saver = true`.
3. **6.3 Edit profile:** `supabase/migrations/20261030000000_profile_edit.sql`:
   ```sql
   alter table public.profiles
     add column if not exists display_name text,
     add column if not exists contact_email text,
     add column if not exists avatar_url text;
   -- checks: display_name 1–50, trimmed; contact_email '' or lowercase valid ≤ 254;
   -- avatar_url '' or http(s) ≤ 2048
   grant update (display_name, contact_email, avatar_url) on public.profiles to authenticated;
   ```
   **Check:** `select conname from pg_constraint where conrelid = 'public.profiles'::regclass and conname in ('profiles_display_name_check', 'profiles_contact_email_check', 'profiles_avatar_url_check');` returns three rows, and `select display_name, contact_email, avatar_url from public.profiles limit 1;` runs.
4. **6.3 Storage:** `supabase/migrations/20261030000001_avatars_storage.sql`: bucket `avatars` (public, 2 MB, `image/jpeg`, `image/png`, `image/webp`) and three policies on `storage.objects` (insert / select / delete only in `{auth.uid()}/`, insert refused for anonymous users). If the SQL Editor refuses `storage.objects` policies on your plan, create the bucket in **Storage → New bucket** with the same settings and add the three policies in **Storage → Policies** with the same expressions.
   **Check:** Storage shows `avatars` (Public); Storage → Policies lists `avatars_insert_own`, `avatars_select_own`, `avatars_delete_own`.
5. **Name / photo fill (optional, later):** `handle_new_user` is unchanged (6.3-R). The app falls back to Google's data when the columns are `NULL`, so no backfill is needed.
6. **Check the whole flow** (signed in with Google, on a phone or the web): Edit profile → change the name, pick a photo → Save → Profile shows both; Table Editor → `profiles` row has `display_name` and `avatar_url` = `…/storage/v1/object/public/avatars/{uid}/{timestamp}.jpg`; Storage → `avatars/{uid}/` holds that one file. Change the photo again: the folder still holds one file (the old one deleted). Remove photo: `avatar_url = ''`, the folder is empty.
7. **Guest check:** as a guest, a direct upload to `avatars/{guest uid}/x.jpg` (e.g. from the browser console with the guest's session) is refused by `avatars_insert_own`.
8. Still open from earlier: `notifications`, `saved_series`, `watch_progress` + `hidden_at`, `episode_unlocks`, episode details (5.x §8); 6.5's delete Edge Function (6.2 §8 step 5), which should also delete `avatars/{uid}/`.

## 9. Git and GitHub notes

| Step | Command / action |
| --- | --- |
| Starting point | `git switch main` → `git pull --ff-only` (to `9a2e4cb`, 6.2 as #15) → `git switch -c feat/edit-profile` |
| This branch | **Not committed** (as asked). Working tree: 18 modified (incl. `TASKS.md`), 25 new files (11 in `src/features/edit-profile/`) plus this report. Nothing from `dist/` |
| When you say so | `git add -A` → `git commit -m "feat(edit-profile): Edit profile (6.3) with name, receipts email, photo upload to Storage, discard dialog and mobile number placeholder"` → `git push -u origin feat/edit-profile` |
| Pull request | `gh pr create --base main --head feat/edit-profile --title "feat(edit-profile): Edit profile (6.3)" --body-file docs/feature-6.3-edit-profile-report.md`, or https://github.com/azonova-technologies/onstar-app/compare/main...feat/edit-profile → **Create pull request** → **Squash and merge** |
| After the squash merge | `git switch main` → `git pull` → `git branch -D feat/edit-profile` |
| Clean-up | `feat/settings` (in `main` as #15): `git branch -D feat/settings` and `git push origin --delete feat/settings`. Still listed in 6.2: local `feat/profile`, `feat/notifications`, `feat/history`, the 1.5 docs branch, merged remote branches |

## 10. Follow-up tasks

1. **Mobile number + OTP:** a phone column (verified flag), Supabase phone auth (SMS provider), OTP entry and resend, change-number flow; replace the read-only box and its helper.
2. **Run the four SQL scripts** (§8 steps 1–4), then the real-flow checks (§8 steps 6–7) on the web and a phone.
3. **Device checks:** iOS / Android camera and library, the crop editor, permission prompts and Open settings, Android Back, the keyboard, the swipe-back setting, **VoiceOver / TalkBack** (field names, errors as hints, the mobile button, dialogs).
4. **6.5 Delete account:** also delete `avatars/{uid}/` (the Edge Function in 6.2 §8 step 5).
5. **Guest → Google with `linkIdentity`** (6.1 §10 item 4): a guest who signs in from Edit profile still gets a new account.
6. **Copy Google's photo into our bucket** if Google URLs ever expire or need resizing (kept as URLs for now, 6.3-D).
7. **Settings suite 5-minute linger** (§6): add `mutations: { gcTime: Infinity }` to its test client.
8. **Top bar at 768–870 px** (3.1 §10 item 2): still makes the page 840 px wide at 768.
9. Carry-overs from 6.2 §10 and 6.1 §10.

## 11. How to run

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions (now includes `expo-image-picker`, `expo-image-manipulator`) |
| `npm start` / `npm run web` | Expo Go / web at `http://localhost:8081`; starts the local video server on 8090 too |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach the screen:** Profile → **Edit** (signed in), or `/edit-profile`.

**See each state:**
- **Guest / no session:** the Sign in card.
- **Signed in:** needs the §8 scripts; until then the read fails and the screen shows "Couldn't load your profile." with Retry.
- **Photo:** phones: Change photo → Take photo / Choose from library; web: Change photo opens the file window. Save uploads.
- **Discard:** change anything, then ‹ / Escape / Android Back.

---

## Summary

✅ **What was built**
- The Edit profile screen (wireframe 6.3, with your changes): photo with **Change photo**, **Name**, **Email** (receipts only, no "(optional)"), and a greyed **Mobile number** box that says verification is coming soon.
- **Save** only when something changed and everything is valid; saves only the changed columns, then back to Profile with "Profile saved"; a failure keeps your input and says so.
- **Photos:** camera or library on phones, the file window on the web; square 512 px JPEG previewed at once; uploaded to Supabase Storage on Save, the old file deleted; Remove photo.
- **"Discard changes?"** on ‹ Back, Android Back and Escape.
- Guests get a Sign in card. Profile and the desktop top-bar avatar show the new name and photo at once.
- Desktop: `Home › Profile › Edit profile`, a 480 px form with Save at its end, centred dialogs. Light and dark, 44 px targets, labelled fields with linked errors.
- The flaky Series page test now waits up to 5 s.
- 105 new tests (1,142 total); lint, typecheck and export clean. Browser-checked at 375 px light and dark, 768 px, and 1440 px light and dark, with no session and a sample signed-in session.

⚠️ **Assumptions made**
- Google's name, sign-in email and photo fill anything never saved; a removed photo or emptied email stays empty.
- The avatars bucket is public; only the owner can add or delete files, and guests can't upload.
- The save, upload and delete were checked against an in-memory stand-in, not the real Supabase project.

🔲 **Follow-up tasks**
- Run the four SQL scripts and check a real save and upload; then your go-ahead to commit, push and open the `feat/edit-profile` PR.
- Mobile number + OTP; 6.5 Delete account (including the photo folder); `linkIdentity`.
- Device and screen-reader checks.
