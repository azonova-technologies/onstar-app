# Feature 1.2 — Onboarding (3 slides): Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-21
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Project folder:** `D:\Azonova\code\onboarding_1.3` (contains working Features 1.1 + 1.2)
**Status:** Built and verified on web (tests, lint, typecheck, static export, browser check). Not yet run on a physical iOS/Android device. Not yet committed — the folder carries the `onstar-app` git history and GitHub remote, with all changes uncommitted.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| `OnStar_Wireframes.pdf` p.1, screen **1.2 Onboarding · 3 slides** | KEY ART / CLIP MONTAGE · 9:16 area, headline, supporting line, dot indicator, **Skip** top-right, **Get started** (primary), **I already have an account** (secondary). Notes: *swipe between slides; Skip jumps to Sign in*; *slides: short episodes · free first episodes · coins & VIP*. |
| `Demo OnStar Final.md` — "Onboarding, Guest Mode & Taste Picker" | "Get started" and "I already have an account" **both land on Sign in**. First-launch flag is an AsyncStorage boolean. Screen inventory: 1.2 reads/writes nothing in Supabase. |
| `feature-1.1-splash-report.md` | Follow-up #1: call `markOnboardingSeen()` from `src/lib/onboarding-flag.ts` when the user leaves the slides. |

## 2. Feature 1.1 (Splash) — what still matters

Full details: `docs/feature-1.1-splash-report.md` (kept in this folder).

- **Behaviour:** branded splash shows while the launch route resolves. Minimum display **1.2 s**, hard cap **3 s**. Then `router.replace` to `/onboarding` (first launch) or `/home` (flag set). Back never returns to the splash.
- **First-launch flag:** AsyncStorage key `onstar.hasSeenOnboarding`, value `"true"`. Read by `readHasSeenOnboarding()` (storage failure → treated as first launch). Written by `markOnboardingSeen()` — **now called by Feature 1.2.**
- **Single auth integration point:** `src/features/splash/resolve-launch-route.ts`. The Auth feature adds `supabase.auth.getSession()` / `signInAnonymously()` here — nowhere else.
- **Native splash:** held with `expo-splash-screen`, fades (300 ms) into the JS splash; white / black in dark mode.
- **Shared hooks reused by 1.2:** `useTheme()` (light/dark colours), `useReducedMotion()` (`null` until known; callers treat unknown as "reduced").
- **Config decisions:** `app.json` name `OnStar`, scheme `onstar` (matches the PRD's `onstar://` OAuth redirect), `web.output: static` (for Cloudflare Pages).
- **Known open items from 1.1:** web console `useNativeDriver` warning (source unconfirmed, likely the Stack fade); deep link to `/home` bypasses the splash; placeholder "OS" logo.

## 3. Understanding confirmed (Step 1)

- Replace the `/onboarding` placeholder with three swipeable slides: art area, headline, supporting line, dot indicator.
- Skip and both bottom CTAs call `markOnboardingSeen()` and go to Sign in (1.3). The two CTAs are identical in behaviour on every slide.
- No Supabase, no new native modules (Expo Go only).

## 4. Decisions (answers to the ambiguities)

| # | Question | Decision |
| --- | --- | --- |
| A | Where to build | **Port 1.1 into the `onstar-app` repo, then build 1.2 there.** The sandbox blocked deleting the template in place, so the combined working project was assembled in a **new folder, `D:\Azonova\code\onboarding_1.3`** (see §6). |
| B | Sign in (1.3) doesn't exist | Added a **`/sign-in` placeholder** route (same pattern as `/home`). |
| C | Navigation to Sign in | **`router.push`** (not replace) so wireframe 1.3's back chevron returns to the slides. Flag is already saved, so the next launch still skips onboarding. |
| D | Slide copy | **User-supplied headlines** (see §5). Supporting lines written by Claude — flagged as an assumption. |
| E | The 9:16 art area | A true 9:16 box at 375 pt wide is 667 pt tall — no room for text and buttons. Art area **flexes to fill the height above the text**; 9:16 art will be cover-cropped. **Themed placeholder tile** for now, hidden from screen readers. |
| F | Desktop / keyboard navigation | **Dots are tappable tabs** ("Go to slide N of 3", selected state). Content is a **centered column, max 480 px** on wide screens. |
| G | Flag write fails | **Navigate anyway, swallow the error.** Worst case: onboarding shows again next launch. |
| H | Zustand / TanStack Query | **Not added.** No shared or server state; slide index is local component state. |
| I | `TASKS.md` | Created at the project root (plain English, one entry per feature). |

## 5. Slide copy

| # | Topic | Headline (user-supplied) | Supporting line (assumption — easy to change) |
| --- | --- | --- | --- |
| 1 | Short episodes | Full dramas, two minutes an episode | Every episode is 1–3 minutes. Finish a whole story on your commute. |
| 2 | Free first episodes | Start any series free and see if you're hooked. | The first episodes of every series cost nothing. |
| 3 | Coins & VIP | Use coins to keep watching, VIP is coming soon. | Unlock the next episode in a tap, right when the story grips you. |

All copy lives in `src/constants/onboarding.ts`.

## 6. Environment & project folder

- **Stack (actual installed versions):** Expo SDK **57**, React Native **0.86**, React 19.2, TypeScript 6, Jest **29** + `jest-expo` 57, RNTL **v14** (`await render(...)`). The 1.1 report said SDK 58 / RN 0.88 / Jest 30 — that was incorrect.
- **Why a new folder:** 1.1 was built at the root of `feature_splash_1.1`, while `feature_splash_1.1\onstar-app` was an untouched Expo template holding the git repo (`github.com/azonova-technologies/onstar-app`) and `supabase init`. Deleting the template there was blocked by the sandbox (both `rm -rf` and `git rm`).
- **What `onboarding_1.3` contains** (nothing was deleted from either source folder):

| From | Copied |
| --- | --- |
| `feature_splash_1.1` (root) | `src/`, `docs/`, `assets/`, `.vscode/`, `.claude/settings.json`, `.claude/launch.json`, `AGENTS.md`, `LICENSE`, `README.md`, `TASKS.md`, `app.json`, `tsconfig.json`, `.gitignore`, `eslint.config.js`, `.graphifyignore`, `package.json`, `package-lock.json` |
| `feature_splash_1.1\onstar-app` | `.git/` (history + GitHub remote), `supabase/` |
| Generated in place | `node_modules/` (`npm ci`), `expo-env.d.ts` + `.expo/types` (first dev-server run), `dist/` (export) |

- In `git status`, the template files (`explore.tsx`, `app-tabs`, `themed-*`, `scripts/reset-project.js`, …) show as **deleted** and the OnStar code as modified/new. That is the intended port; the template remains recoverable from git history.

## 7. What was built

### File map (Feature 1.2)

| File | Purpose |
| --- | --- |
| `src/types/onboarding.ts` | Slide content type, button variant type, pressable hover state type |
| `src/constants/onboarding.ts` | Slide copy, button labels, layout sizes, interaction values |
| `src/constants/routes.ts` | Added `signIn: '/sign-in'` |
| `src/constants/pending-features.ts` | Sign-in placeholder copy; old onboarding placeholder copy removed |
| `src/features/onboarding/OnboardingButton.tsx` | Primary, secondary and text (Skip) button variants |
| `src/features/onboarding/DotIndicator.tsx` (+ test) | Dots that double as tappable slide tabs |
| `src/features/onboarding/OnboardingSlide.tsx` (+ test) | Art placeholder, headline, supporting line |
| `src/features/onboarding/use-leave-onboarding.ts` | Shared exit: double-tap guard → save flag → push Sign in |
| `src/features/onboarding/OnboardingScreen.tsx` (+ test) | Composes the screen |
| `src/app/onboarding.tsx` | Thin route → `OnboardingScreen` |
| `src/app/sign-in.tsx` | Placeholder route for 1.3 |
| `TASKS.md`, `README.md` | Progress tracker; README lists 1.2 as shipped |

### Behaviour

1. Splash → `/onboarding` on first launch (unchanged from 1.1).
2. Horizontal paged list of three slides; swipe snaps one slide at a time. The active dot (wider pill) follows the scroll position.
3. Tapping a dot jumps to that slide — animated normally, instant when reduced motion is on (or not yet known).
4. Skip, Get started, I already have an account → save the flag (fire-and-forget) → `router.push('/sign-in')`.
5. A fast double-tap pushes Sign in only once; the guard re-arms when the screen regains focus (via `useFocusEffect`), so the buttons work again after Back.
6. Back from Sign in returns to the slides.

### Layout

- Safe-area aware. Skip top-right (44 pt min target). Art area fills remaining height above the text; dots, then buttons at the bottom.
- Phones: full width. Tablet/desktop: centered 480 px column, no horizontal scroll.
- Primary button inverts with the theme (dark fill in light mode, light fill in dark mode); secondary is outlined.

### Accessibility

- Each slide headline is a level-1 heading; only the **visible** slide is exposed to assistive tech (inactive slides `aria-hidden`).
- Art placeholder is decorative (`aria-hidden`).
- Dots: `tablist` / `tab` roles, "Go to slide N of 3" labels, `aria-selected`, 24×24 hit targets (WCAG 2.2).
- Skip and both CTAs are `button`s; all controls are keyboard-focusable and show the browser focus ring on Tab.
- Interactive states: pressed (opacity 0.7) everywhere; hover (0.85) on web. No disabled states exist on this screen.

### Implementation notes worth knowing

- **`onScroll`, not `onMomentumScrollEnd`** — react-native-web never fires momentum events. Index is clamped for iOS overscroll bounce.
- **Explicit slide height** — react-native-web wraps each list cell in a row that doesn't stretch vertically, which collapsed the art area to 0 px on web. The list measures its height (`onLayout`) and passes it to each slide.
- **Typed routes** — adding a route requires regenerating `.expo/types/router.d.ts` (the dev server does this). Until then `tsc` rejects `router.push('/sign-in')`.

## 8. Verification

Run in `D:\Azonova\code\onboarding_1.3`:

| Check | Result |
| --- | --- |
| `npx jest` | **7 suites, 33 tests passed** (16 from 1.1, 17 new) |
| `npx expo lint` | 0 problems |
| `npx tsc --noEmit` | **0 errors** (after the dev server generated `expo-env.d.ts` and route types) |
| `npx expo export -p web` | Static routes `/`, `/onboarding`, `/sign-in`, `/home`, `/_sitemap`, `/+not-found` |
| Dev server smoke test | `/onboarding` serves the slide 1 headline and both CTAs |

Browser checks (performed during the build):

| Check | Result |
| --- | --- |
| 375 px light | Matches the wireframe layout |
| Dot click | Scrolls to the slide; only that slide's heading is exposed |
| Get started | Navigates to `/sign-in`; `onstar.hasSeenOnboarding = "true"` in storage; history +1 (push) |
| Back | Returns to `/onboarding`; dots and scroll position agree |
| Double-tap | One navigation only; Skip works again after returning |
| Keyboard | Tab reaches every control; focus ring visible |
| 375 px dark | Colours invert correctly |
| 1440 px | Centered 480 px column, no horizontal scroll |
| Console | No errors or warnings |

**Tests cover:** first slide only exposed on mount; Skip + CTAs as buttons; swipe updates slide and dot; overscroll clamp; dot press animates; reduced motion jumps; each of the three exits saves the flag and pushes Sign in; double-tap navigates once; navigation still happens when the storage write fails; dot count / selected state / pill width / index reporting; slide heading, decorative art, inactive slide hidden.

## 9. Issues found and fixed

| Issue | Fix |
| --- | --- |
| Art area 0 px tall on web | Measure list height, pass explicit height to each slide |
| `tsc` rejected `/sign-in` | Stale typed routes; regenerated by running the dev server |
| Root `tsconfig` type-checked the nested `onstar-app` template | Resolved by moving to `onboarding_1.3` (no nested project) |
| Template deletion blocked by sandbox | Assembled the combined project in a new folder instead |
| Fresh folder: `tsc` couldn't find `@/global.css` types | `expo-env.d.ts` is git-ignored and generated; run `npx expo start` once on a fresh clone |

## 10. Deviations from the brief's rules (and why)

- **Default exports in `src/app/*`** — Expo Router requires them; each is a thin wrapper around a named component.
- **Hover states** — web only; native has pressed state only.
- **`next/image` / `expo-image`** — no artwork yet, so no image component. Add `expo-image` with `contentFit="cover"` when key art exists.
- **Zustand / TanStack Query** — not used; nothing to share or fetch.
- **Hydration** — static web export renders slides at the server width, then re-measures in the browser. No mismatch warnings observed.
- **Native devices** — verified on web and in Jest only.

## 11. What the next feature (1.3 Sign in) needs

**Wireframe 1.3:** back chevron (top-left), **Skip** (top-right), title "Sign in to keep watching", **Continue with Google** button, footer "By continuing you agree to the **Terms** and **Privacy Policy**." Next screen after sign-in: **1.5 Taste picker**.

**PRD requirements:**

- Google via `supabase.auth.signInWithOAuth`; **Skip → `supabase.auth.signInAnonymously()`** (real `auth.uid()` for guests; upgrade later via `linkIdentity` with no data migration).
- A `handle_new_user` trigger inserts the `profiles` row + 500 seed coins for every new auth user (guests included).
- **Terms and Privacy Policy** must be two static pages (needed before store submission).
- Auth state belongs in **Zustand** (session); Supabase reads through **TanStack Query** — this is where those libraries come in.
- Still **Expo Go only** — no native modules.

**Manual / dashboard steps (do these first — they are day-one blockers):**

1. Supabase → Authentication → Providers → enable **Anonymous sign-in** (off by default; the error message doesn't say so).
2. Enable **Google** provider; paste client ID + secret.
3. Supabase → Authentication → URL Configuration: add `onstar://`, `http://localhost:8081`, and the future Cloudflare Pages domain.
4. Provide the Supabase project URL and anon key as `EXPO_PUBLIC_*` environment variables (not committed).

**Hooks already in place in this codebase:**

| Where | What to do in 1.3 |
| --- | --- |
| `src/app/sign-in.tsx` | Replace the placeholder with the real `SignInScreen` (new folder `src/features/sign-in/`) |
| `src/constants/routes.ts` | Add the Taste picker route (and Terms / Privacy routes) |
| `src/features/splash/resolve-launch-route.ts` | Add `getSession()`; returning user with no session → `signInAnonymously()` → Home |
| Onboarding → Sign in is a **push** | The back chevron can use `router.back()` |
| `src/lib/onboarding-flag.ts` | Already written by onboarding — Sign in should not touch it |
| `useTheme()`, `useReducedMotion()`, `OnboardingButton` styles | Reuse for consistent buttons and theming |

**Packages to add (via `npx expo install`):** `@supabase/supabase-js`, `zustand`, `@tanstack/react-query`; plus `expo-auth-session` / `expo-web-browser` for the OAuth redirect (check the v57 docs first, per `AGENTS.md`).

## 12. Follow-up tasks

1. **Commit and push** from `D:\Azonova\code\onboarding_1.3` (git history + remote are already there; work is uncommitted).
2. **Feature 1.3 Sign in** — see §11.
3. Replace the grey art placeholders with real 9:16 key art via `expo-image`.
4. Review / replace the three supporting lines (§5).
5. Test swipe snapping, safe areas and Back on physical iOS and Android devices.
6. Carried over from 1.1: real brand logo and native splash image; confirm the source of the `useNativeDriver` web warning; optionally remove unused template dependencies (`expo-device`, `@expo/ui`, `expo-symbols`, `expo-glass-effect`).

## 13. How to run

From `D:\Azonova\code\onboarding_1.3`:

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exact dependency versions |
| `npm start` | Expo Go (scan QR) — also generates `expo-env.d.ts` and route types on a fresh clone |
| `npm run web` | Web at `http://localhost:8081` |
| `npm test` | Jest |
| `npm run lint` | Expo lint |
| `npm run typecheck` | `tsc --noEmit` (run `npm start` once first on a fresh clone) |
| `npx expo export -p web` | Static web build to `dist/` |

**Manual checks:**

- **First launch:** splash → Onboarding after ~1.2 s.
- **Swipe:** snaps one slide at a time; dots follow.
- **Exit:** any of the three buttons → Sign in placeholder; Back → slides.
- **See onboarding again:** web — `localStorage.clear()` in devtools; phone — clear Expo Go app data.
- **Returning user:** relaunch after leaving onboarding → splash goes straight to Home.
- **Reduced motion / dark mode:** toggle in the OS; dot jumps are instant; colours invert.
