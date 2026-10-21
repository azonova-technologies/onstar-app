# Feature 1.1 — Splash Screen: Implementation Report

**Project:** OnStar (vertical short-drama app)
**Date:** 2026-10-19
**Author:** preetham.techconsultant@okvevo.com, with Claude Code (Opus 5.5)
**Status:** Built and verified on web (tests, lint, typecheck, static export, browser check). Not yet run on a physical iOS/Android device. Not yet committed to git.

---

## 1. Inputs

| Source | What it contributed |
| --- | --- |
| `OnStar_Wireframes.pdf` p.1, screen **1.1 Splash** | Centered logo tile, "OnStar", `[TAGLINE]`. Notes: *shown while the app restores the session*; *signed in → Home, first launch → Onboarding*. No buttons or background art. |
| `Demo OnStar Final.md` | Runtime flow 1 (session), first-launch flag lives in **AsyncStorage**, not the DB; stack = Expo SDK + Expo Router + TS; "no native modules" (Expo Go only). |
| Graphify Labs (`github.com/Graphify-Labs/graphify`) | Tool that builds a knowledge graph from code via tree-sitter. It respects `.gitignore` and `.graphifyignore`, and turns `NOTE:` / `WHY:` comments into graph nodes. |

## 2. Understanding confirmed (Step 1)

- **What the splash does:** a transient branded screen shown while the launch route resolves, then hands off automatically to Onboarding (first launch) or Home (returning).
- **User interactions:** none. Accessibility requirements only (reduced motion, screen reader semantics).
- **Brief vs. wireframe conflict:** the brief listed "Get Started" / "I already have an account" CTAs and a background visual. In the wireframe these belong to **1.2 Onboarding**, not 1.1.

## 3. Decisions (answers to the ambiguities)

| # | Question | Decision |
| --- | --- | --- |
| 1 | CTAs on splash? | **1A — build 1.1 exactly as drawn.** CTAs ship with Feature #2 (Onboarding). Tagline: **"A Vertical short-drama app"**. |
| 2 | Real Supabase session restore? | **2B — no.** Typed `resolveLaunchRoute()` reads only the AsyncStorage flag; Supabase `getSession()` plugs into that one function in the Auth feature. Minimal destination stubs created. |
| 3 | Timing / native splash | **1.2 s minimum display**, hard cap **3 s**. Use `expo-splash-screen` to hold the native splash and fade into the JS splash. |
| 4 | Brand assets | Text-only placeholder logo ("OS" monogram in a bold system font). No copyrighted assets. |
| 5 | Repo | Scaffold the Expo app in `D:\Azonova\code\feature_splash_1.1`. |
| 7 | Test tooling | Yes — `jest-expo` + `@testing-library/react-native`. |
| — | Node.js missing on machine | Installed **Node 24.20.0 LTS** via `winget` (user approved). |

## 4. Environment & scaffold

- `create-expo-app@latest --template default` → **Expo SDK 58**, React Native 0.88, React 19.3, TypeScript 6.
- Scaffolded in the scratchpad (the target folder already had `.claude/`), then copied in.
- Template demo screens/components removed; `scripts/reset-project.js` removed.
- Versioned docs checked before coding (per `AGENTS.md`):
  - `expo-splash-screen` v58: `preventAutoHideAsync()` at module scope, `hide()`, `setOptions({ fade, duration })`.
  - Unit testing: `jest-expo` requires Jest 30; RNTL **v14** — `render()` is **async** (`await render(...)`).
- Installed: `@react-native-async-storage/async-storage@2.2.0`; dev: `jest-expo ~58`, `jest ~30.5`, `@types/jest 30`, `@testing-library/react-native ^14.1`, `eslint` + `eslint-config-expo` (installed by `expo lint`).

## 5. What was built

### File map

| File | Purpose |
| --- | --- |
| `src/constants/splash.ts` | Copy, timing, animation, layout constants |
| `src/constants/routes.ts` | Route paths |
| `src/constants/storage-keys.ts` | AsyncStorage key + stored "true" value |
| `src/constants/pending-features.ts` | Copy/layout for placeholder destinations |
| `src/types/launch.ts` | `LaunchRoute`, `OnboardingFlagReader` |
| `src/lib/onboarding-flag.ts` (+ test) | Read / write the first-launch flag; storage failure → treated as first launch |
| `src/hooks/use-reduced-motion.ts` | OS / `prefers-reduced-motion` setting; `null` until known |
| `src/hooks/use-color-scheme.web.ts` | Template hook rewritten with `useSyncExternalStore` (hydration-safe, lint-clean) |
| `src/features/splash/resolve-launch-route.ts` (+ test) | Onboarding vs Home decision; single integration point for Supabase |
| `src/features/splash/use-entrance-animation.ts` | One 0→1 `Animated.Value`; opacity/transform only; skips to 1 under reduced motion |
| `src/features/splash/use-launch-redirect.ts` | Waits for route **and** 1.2 s, cap 3 s; `router.replace`; cleans up timers on unmount |
| `src/features/splash/BrandMark.tsx` (+ test) | Placeholder logo tile, `aria-hidden` (decorative) |
| `src/features/splash/SplashScreen.tsx` (+ test) | Composes the screen |
| `src/components/PendingFeatureScreen.tsx` | Minimal destination screen for `/onboarding` and `/home` |
| `src/app/_layout.tsx` | Stack (no headers; fade, or none under reduced motion); holds/hides native splash; imports `global.css` |
| `src/app/index.tsx`, `onboarding.tsx`, `home.tsx` | Thin route files |
| `.graphifyignore` | Excludes generated/vendored/binary paths from Graphify |
| `README.md` | Run / check commands and layout |

### Behaviour

1. Native splash (white / black in dark mode) is held until the root layout mounts, then fades (300 ms, iOS) into the JS splash with the same background.
2. Logo fades in and scales 0.9 → 1; name and tagline fade in with an 8 px rise, staggered from the same progress value (600 ms, ease-out cubic).
3. Reduced motion: content appears fully visible, no animation; the stack transition is `none`.
4. After **max(route resolved, 1.2 s)** — or at **3 s** if storage hangs — `router.replace('/onboarding' | '/home')`. Back never returns to the splash.

### Accessibility

- App name is a level-1 heading; tagline is plain text.
- Logo is hidden from assistive tech.
- Container has `aria-busy` while loading.
- No focusable elements, so there is nothing for keyboard navigation to reach and no focus trap is needed.

### Config changes

- `app.json`: name `OnStar`; `web.output` `server` → **`static`** (matches the PRD's Cloudflare Pages deploy); splash plugin background `#ffffff`, dark `#000000`, Expo logo image removed.
- `package.json`: scripts `test`, `test:watch`, `typecheck`; `jest` config (`jest-expo` preset, `testTimeout: 20000`, AsyncStorage mock via `moduleNameMapper`).
- `tsconfig.json`: `types: ["jest"]`.
- `.gitignore`: added `coverage/`.

## 6. Verification

| Check | Result |
| --- | --- |
| `npx jest` (cold cache) | **4 suites, 16 tests passed** |
| `npx expo lint` | 0 errors |
| `npx tsc --noEmit` | 0 errors |
| `npx expo export -p web` | Static routes `/`, `/onboarding`, `/home`, `/_sitemap`, `/+not-found` |
| Browser — redirect | `/` → `/onboarding` after ~1.2 s; `history.length` 2 (replace, not push) |
| Browser — semantics | `h1` = "OnStar"; logo `aria-hidden="true"` |
| Browser — animation | Runs when the page is visible (opacity ≈ 0.94 at the 1 s sample, translate → 0) |
| Browser — 375 px light / dark | Centered, colors invert correctly |
| Browser — 1440 px | Centered, no horizontal scroll |

**Tests cover:** heading + tagline render; `aria-busy`; no redirect at 1199 ms, redirect at 1200 ms to onboarding; returning user → home; hung storage → fallback at 3000 ms; no navigation after unmount; reduced motion → fully visible; logo decorative/hidden; flag read/write/invalid/throwing; route resolver incl. rejection.

## 7. Issues found and fixed during the session

| Issue | Fix |
| --- | --- |
| No PDF renderer on the machine | Installed `pypdf` + `pymupdf` into miniconda to extract/render page 1 |
| Node.js not installed | `winget install OpenJS.NodeJS.LTS` (approved) |
| `create-expo-app .` refused (existing `.claude/`) | Scaffolded in scratchpad, copied in |
| `import '@/global.css'` in `theme.ts` broke Jest and `tsc` | Moved the import to `src/app/_layout.tsx` |
| First test timed out on a cold Jest cache | `testTimeout: 20000` |
| Template `use-color-scheme.web.ts` failed `react-hooks/set-state-in-effect` | Rewrote with `useSyncExternalStore` server/client snapshots |
| Animation appeared stalled in the browser check | Environment only: the browser pane was hidden, so `requestAnimationFrame` did not run. Confirmed working once the pane was shown. |

## 8. Deviations from the brief's rules (and why)

- **Default exports in `src/app/*`** — Expo Router requires them. Each route file is a one-line wrapper around a named component.
- **Hover / focus / active / disabled states** — not applicable; the splash has no interactive elements (decision 1A).
- **`next/image`** — not applicable to Expo; no images used on this screen.
- **Unused template deps left in place** — `expo-device`, `@expo/ui`, `expo-symbols`, `expo-glass-effect`.

## 9. Open observations

- Web console shows an `Animated: useNativeDriver is not supported` warning. The splash passes `useNativeDriver: false` on web, so the likely source is the Stack's fade transition. **Not confirmed.**
- A deep link straight to `/home` bypasses the splash, which is acceptable until auth exists.

## 10. Follow-up tasks

1. **Feature #2 — Onboarding (1.2):** call `markOnboardingSeen()` from `src/lib/onboarding-flag.ts` when the user leaves the slides.
2. **Auth feature:** add `supabase.auth.getSession()` + `signInAnonymously()` for returning guests inside `resolveLaunchRoute()`.
3. Test on physical iOS and Android devices; check the native splash fade in a release build (Expo Go does not fully reproduce it).
4. Replace the "OS" placeholder logo and native splash image with real brand assets.
5. Optionally remove unused template dependencies.
6. `git init`, first commit, push to GitHub.

## 11. How to run

```bash
npm install
npm test            # Jest
npm run typecheck   # tsc --noEmit
npm run lint        # expo lint
npm start           # Expo Go (scan QR)
npm run web         # http://localhost:8081
```

Manual checks:
- **First launch:** you should land on the Onboarding placeholder after about 1.2 s.
- **Returning user (web):** in devtools run `localStorage.setItem('onstar.hasSeenOnboarding','true')` and reload; you should land on Home.
- **Reduced motion:** turn it on in the OS or in devtools; there should be no animation.
- **Dark mode:** toggle the system theme; the colors should invert.
