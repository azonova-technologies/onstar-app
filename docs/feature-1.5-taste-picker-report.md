# Feature 1.5 — Taste picker: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-21
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3`
**Branch:** `feat/taste-picker` (from `feat/sign-in`; not committed or pushed yet)
**Status:** Built and verified on web (tests, lint, typecheck, static export, browser check). The save to Supabase needs the new migration run once (§8) — until then every save takes the "couldn't save" path, which was verified working.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| Wireframe **1.5 Taste picker** (page 1) | **Skip** top-right (no back chevron), title, subtitle, 8 genre pills with **no section label**, "Languages" label + 7 pills, full-width black **Continue** pinned to the bottom. Hindi + English shown selected. Notes: "Saved to the profile; drives Home rails and For You" · "Editable later in Settings". |
| Wireframe **2.1 Home** (page 2) | Next screen. Genre pills (All · Romance · Revenge · Family · Th…) and "one rail per picked genre" → Home must read the saved genres. |
| Wireframes **2.3 Search / 2.4 / 3.1** (pages 2–3) | Same genre and language names reused ("Browse genres", "60 eps · Revenge · Hindi") → one shared catalogue. |
| `docs/feature-1.3-sign-in-report.md` | File layout, `OnboardingButton`, TanStack mutation pattern, live-region + iOS announcement, 480 px column, `router.replace`. |
| Brief | Copy, chip behaviour, `profiles.genres` / `profiles.languages` as `text[]`, `useSavePreferences`, error copy, guests save too. |

## 2. What was built

### Behaviour

| Action | Result |
| --- | --- |
| Tap a chip | Toggles it. Selected = filled (text colour), label in background colour; unselected = outlined |
| Fewer than 3 genres | **Continue** disabled (0.5 opacity, `aria-disabled`). Languages never count toward the 3 |
| **Continue** (≥ 3 genres) | Label → "Saving…", Continue + chips + Skip locked, `aria-busy` → `profiles` row updated → `router.replace('/home')` |
| Save fails | Message under Continue: "We couldn't save your preferences. You can update them later in Settings." → after 2.5 s, `router.replace('/home')` |
| **Skip** | `router.replace('/home')`, no save. Also works while the error message is showing |
| Double tap on Continue | One save only |

### File map

| File | Purpose |
| --- | --- |
| `src/features/taste-picker/TastePickerScreen.tsx` (+ test) | Wireframe 1.5 screen |
| `src/features/taste-picker/TasteChipGroup.tsx` | Wrapping row of chips, named `role="group"` |
| `src/features/taste-picker/TasteChip.tsx` (+ test) | One pill: checkbox semantics, pressed / hover / disabled states, Space on web |
| `src/features/taste-picker/use-taste-picker.ts` (+ test) | Selection state, 3-genre rule, submit / skip, error redirect timer |
| `src/features/taste-picker/use-save-preferences.ts` | `useSavePreferences` mutation; seeds the read cache on success |
| `src/features/taste-picker/save-preferences-action.ts` (+ test) | Supabase write (same shape as `auth-actions.ts`) |
| `src/lib/profile-preferences.ts` (+ test) | **For Home:** `fetchPreferences`, id validation, query key |
| `src/hooks/use-profile-preferences.ts` | **For Home / Settings:** `useProfilePreferences()` query |
| `src/constants/taste-picker.ts` | Genres, languages, defaults, minimum, copy, sizes |
| `src/constants/profile.ts` | `profiles` table / column names, query key names |
| `src/types/taste-picker.ts` | `GenreId`, `LanguageId`, `TastePreferences`, `TastePickerState`, web key types |
| `src/app/taste-picker.tsx` | Thin route (was the placeholder) |
| `src/constants/pending-features.ts` | Taste-picker placeholder copy removed (Home stays) |
| `supabase/migrations/20261021000000_profile_taste_preferences.sql` | Adds the columns, RLS, column-level update grant |
| `README.md`, `TASKS.md` | Database section; progress |

No new packages. `src/constants/routes.ts` already had `/home` and `/taste-picker`.

## 3. Layout and accessibility

- Safe-area aware. Header: Skip (44×44 target) right-aligned. Title (level-1 heading), subtitle, genre chips, "Languages" (level-2 heading) + chips, all inside a `ScrollView`; Continue + error pinned below it.
- Phones: full width. Tablet / desktop: centered 480 px column (checked at 1440 px: 504 px margins, no horizontal scroll).
- Light and dark via `useTheme()`; chips and Continue invert in dark mode (checked).
- Chips: `role="checkbox"` + `aria-checked`, 44 px tall. Each group is `role="group"` with a name ("Genres" / "Languages").
- States: pressed 0.7 and hover 0.85 opacity (hover is web only); disabled 0.5 + `aria-disabled`; `aria-busy` while saving. Opacity only — no layout changes.
- Error: always-mounted `aria-live="polite"` region (web / Android) + `announceForAccessibility` on iOS.
- Keyboard (web): Tab order Skip → 8 genres → 7 languages → Continue (checked). Space and Enter toggle a chip; the page doesn't scroll on Space.
- No animations, so reduced motion needs nothing here (the Stack fade already respects it).
- Static web render: the first render doesn't depend on storage or the session, so the exported HTML (2 chips checked) matches the client — no hydration mismatch.

## 4. Decisions

| # | Question | Decision |
| --- | --- | --- |
| A | "Genres" label? | **No visible label**, matching the wireframe. Screen readers still hear "Genres" (group name) |
| B | Languages minimum | **Hindi + English pre-selected** (as drawn in the wireframe); no minimum. Unselecting all saves `[]`, meaning "no language filter" for Home |
| C | Genres pre-selected? | **None** — the wireframe's 3 filled genres show the selected style; pre-filling would let users continue without choosing |
| D | Stored values | Lowercase slugs (`romance`, `hindi`), labels only in constants. Renaming a label needs no data migration |
| E | Saved order | Catalogue (wireframe) order, not tap order, so Home rails come out in a stable order |
| F | Chip semantics | `role="checkbox"` + `aria-checked`. React Native has no `aria-pressed` type, and checkbox state is read correctly on iOS, Android and web |
| G | Space key on web | react-native-web only maps Space to press for `role="button"`, so the chip handles Space itself on web (`onKeyDown`, typed in `WebKeyboardProps` because RN's types don't declare it) |
| H | Error then navigate | Show the message for **2.5 s**, then go Home (navigating at once would hide it). Continue and chips stay locked; Skip still works |
| I | Who the save is for | `supabase.auth.getSession()` inside the action (waits for the stored session, so a web refresh on this screen still works). No session → treated as a save error |
| J | "Saved" means saved | `.select('id').single()` after the update, because an update matching 0 rows (missing profile or RLS) isn't an error in PostgREST |
| K | Database security | `profiles` also holds coins, so the migration revokes table-wide `UPDATE` and grants it on `genres, languages` only. A plain "update own row" policy would let users edit their coin balance |
| L | Next-screen prerequisites | Shared `GENRES` / `LANGUAGES` catalogue; `fetchPreferences` + `useProfilePreferences` (user-scoped query key); save seeds that cache so Home has picks instantly |
| M | Component name | `TasteChip` instead of `GenreChip` — the same pill is used for languages |

## 5. Verification

| Check | Result |
| --- | --- |
| `npx jest` | **19 suites, 100 tests passed** (69 before, 31 new); no `act()` warnings, no leaked timers |
| `npx expo lint` | 0 problems |
| `npx tsc --noEmit` | 0 errors |
| `npx expo export -p web` | 10 static routes incl. `/taste-picker`; HTML has 15 checkboxes (Hindi, English checked) and the live region |

Browser checks (web, dev server):

| Check | Result |
| --- | --- |
| 375 px light | Matches the wireframe; Continue greyed until 3 genres |
| 1440 px dark | Centered column; chips and Continue invert |
| Keyboard | Tab order as above; Space toggles once |
| Sign in → Skip → Taste picker | Lands here as a guest |
| Continue (live Supabase) | Returned 400 `column profiles.genres does not exist` → message shown → Home after the delay. This is the expected result until the migration is run |

**Tests cover:** layout and roles; default selection; toggle on/off; Continue disabled below 3 (languages don't count) and enabled at 3; save payload in catalogue order; busy state locks Continue, chips and Skip; success → Home + cache seeded; double tap = one save; failure → message → Home after the delay; Skip → Home without saving; group names; chip checked / unchecked / disabled; helpers (`toggleSelection`, `hasMinimumGenres`, `inCatalogueOrder`); hook toggles and minimum; action success, empty languages, Supabase error, 0-row update, no session, session read error; `fetchPreferences` success / error, unknown ids dropped.

## 6. Issues found and fixed during the build

| Issue | Fix |
| --- | --- |
| Space didn't toggle a checkbox chip on web | Web-only `onKeyDown` for Space |
| "Update own row" policy would expose the coin balance | Column-level `UPDATE` grant on `genres, languages` only |
| Jest worker didn't exit after the success test | `setQueryData` creates a query with a 5-minute GC timer; test client uses `gcTime: Infinity` for queries too |
| `act()` warning spilling across tests | Double-tap test now waits for the "Saving…" state before ending |

## 7. Deviations from the brief's rules (and why)

- **Default export in `src/app/taste-picker.tsx`** — Expo Router requires it; it re-exports the named screen.
- **Extra files:** `TasteChipGroup.tsx`, `use-save-preferences.ts`, `src/lib/profile-preferences.ts`, `src/hooks/use-profile-preferences.ts`, `src/constants/profile.ts`, the SQL migration.
- **`TasteChip` instead of `GenreChip`** (decision M).
- **No test for `useProfilePreferences`** — a thin wrapper over the tested `fetchPreferences`; it gets exercised when Home uses it.
- **Hover** — web only; native has pressed state only.
- **Native devices** — not run by Claude.
- **Save success not seen end-to-end** — blocked on the migration (§8).

## 8. Supabase steps (manual)

1. Run `supabase/migrations/20261021000000_profile_taste_preferences.sql` once (Dashboard → SQL Editor → paste → Run). It is safe to run again.
2. Check: pick 3 genres → Continue → Home with no message; in Table Editor → `profiles`, the guest's row has `genres` / `languages` filled.
3. Still open from 1.3: confirm `handle_new_user` creates a `profiles` row for guests and Google users. Without a row, the save reports an error (decision J).

## 9. Follow-up tasks

1. Run the migration (§8) and re-check the save on web and in Expo Go.
2. **2.1 Home** — genre pills from `GENRES`, one rail per genre from `useProfilePreferences()`, filtered by languages (empty = all).
3. **Settings → edit preferences** — reuse `TasteChipGroup`, `fetchPreferences`, `useSavePreferences`; start from saved values.
4. **Splash routing** — returning users who never finished the picker could be sent back here (needs a "picked" flag, or empty `genres`).
5. Optional: generate Supabase types (`supabase gen types`) so table rows are typed end to end.
6. Carried over from 1.3: splash session check, guest → Google `linkIdentity`, physical device checks, leftover `…-code-verifier` keys in web storage after Google sign-ins.
7. Test on physical iOS and Android (Expo Go): VoiceOver / TalkBack read the chips as checkboxes, the error announcement, chip wrapping at large text sizes.

## 10. How to run

| Command | Purpose |
| --- | --- |
| `npm start` / `npm run web` | Expo Go / web at `http://localhost:8081` |
| `npm test` · `npm run lint` · `npm run typecheck` | Jest · lint · `tsc --noEmit` |
| `npx expo export -p web` | Static web build to `dist/` |

**Reach the screen:** Onboarding → Sign in → Skip, or open `/taste-picker` directly (after signing in once).
