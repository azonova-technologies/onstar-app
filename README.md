# OnStar

[![CI](https://github.com/azonova-technologies/onstar-app/actions/workflows/ci.yml/badge.svg)](https://github.com/azonova-technologies/onstar-app/actions/workflows/ci.yml)

Vertical short-drama app — Expo SDK 57 + Expo Router, TypeScript. iOS · Android · Web.

## Setup

Copy `.env.example` to `.env.local` and fill in the Supabase project URL and anon (publishable) key
(Supabase dashboard → Project Settings → API). `.env.local` is git-ignored. Restart `npm start` after changing it.

## Run

```bash
npm install
npm start          # Expo Go: scan the QR code
npm run web        # http://localhost:8081
```

## Check

```bash
npm test           # Jest (jest-expo) + React Native Testing Library
npm run typecheck  # tsc --noEmit
npm run lint       # expo lint
```

## CI (GitHub Actions)

`.github/workflows/ci.yml` runs on every pull request and every push to `main`: lint, typecheck, Jest, a web export
(`expo export -p web`) and `expo-doctor` for the app, then lint, typecheck, Vitest and `vite build` for `admin/`.
It never deploys and uses only placeholder env values. Node comes from `.nvmrc`.
`expo-env.d.ts` is git-ignored, so the workflow creates it before `tsc`. On a fresh clone, run `npx expo start` once
(or create that file with the line `/// <reference types="expo/types" />`) if `npm run typecheck` complains about `global.css`.
Environments and the release flow: `docs/adr-0001-environments-and-release-flow.md`.
Staging deploys (`test.onstartv.com`, `admin-test.onstartv.com`) and their one-time setup: `docs/deploy-staging.md`.

## Layout

- `src/app/` — Expo Router routes only (thin; default exports required by the router)
- `src/features/<feature>/` — screens, sub-components, feature hooks, co-located tests
- `src/constants/`, `src/types/`, `src/lib/`, `src/hooks/`, `src/components/` — shared code
- `src/lib/supabase.ts` — the one Supabase client · `src/store/auth.ts` — Zustand session store (fed by `onAuthStateChange`)

## Auth (Supabase)

- **Google:** `signInWithOAuth` (PKCE, `skipBrowserRedirect`) → `expo-web-browser` auth session → redirect to
  `/auth/callback` → `exchangeCodeForSession`. Works in Expo Go; no native Google SDK.
- **Skip:** `signInAnonymously()` — a real `auth.uid()`; upgrade later with `linkIdentity`.
- **Supabase dashboard (manual):** enable Anonymous sign-ins; enable Google (client ID + secret); under
  Authentication → URL Configuration add redirect URLs `onstar://**`, `exp://**` (Expo Go),
  `http://localhost:8081/**` and `https://<cloudflare-pages-domain>/**`; add the `handle_new_user` trigger.

## Database (Supabase)

- SQL migrations live in `supabase/migrations/`. Run each one once, in order, in the Supabase dashboard
  (SQL Editor) or with `npx supabase db push` if the project is linked.
- `20261021000000_profile_taste_preferences.sql` — adds `profiles.genres` / `profiles.languages` (`text[]`),
  lets each user read and update only their own row, and only those two columns.

Features shipped: **1.1 Splash** (`src/features/splash`), **1.2 Onboarding** (`src/features/onboarding`),
**1.3 Sign in** (`src/features/sign-in`, plus `auth-callback` and `legal`), **1.5 Taste picker**
(`src/features/taste-picker`). Progress: `TASKS.md`.
