# OnStar

Vertical short-drama app — Expo SDK 57 + Expo Router, TypeScript. iOS · Android · Web.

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

## Layout

- `src/app/` — Expo Router routes only (thin; default exports required by the router)
- `src/features/<feature>/` — screens, sub-components, feature hooks, co-located tests
- `src/constants/`, `src/types/`, `src/lib/`, `src/hooks/` — shared code

Features shipped: **1.1 Splash** (`src/features/splash`), **1.2 Onboarding** (`src/features/onboarding`). Progress: `TASKS.md`.
