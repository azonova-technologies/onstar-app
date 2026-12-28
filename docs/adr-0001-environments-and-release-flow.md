# ADR 0001: Environments and release flow

Status: accepted (2026-11-16); promotion to production replaced by [ADR 0002](adr-0002-production-branch-and-environments.md) (2026-12-28); amended for mobile (2026-12-04, [below](#amendment-1-mobile-builds-2026-12-04)). Where the two differ, the amendment applies. To be copied into `OnStar_GitHub_Setup_Guide.md` as the amendment to Sections 3.5, 3.7 and 5.

## Decision

- **One repository, one long-lived branch (`main`).** Short-lived `feat/ fix/ db/ chore/` branches, squash-merged PRs.
- **Merging to `main` deploys to staging** (`test.onstartv.com`, `admin-test.onstartv.com`, the staging Supabase project, staging mobile builds).
- **A `v*` tag deploys production** (`onstartv.com`, `admin.onstartv.com`, the production Supabase project, store builds). It also needs a manual confirmation. `demo-v0.x` tags stay as milestone sign-offs.
- Staging and production are rebuilt from the same commit with their own environment values, because `EXPO_PUBLIC_*` and `VITE_*` values are baked in at build time.
- **No separate `staging` branch.** Squash-merging `staging` into `main` makes the histories diverge.

## Hosting and tooling

- Web and admin: Cloudflare Workers Static Assets, deployed from GitHub Actions with Wrangler, after CI passes. This replaces Pages Git integration (Guide 3.7), which deploys even when tests fail.
- Admin domain is `admin-test.onstartv.com` (one subdomain level, covered by the free certificate), not `admin.test.…`.
- Staging web and admin sit behind Cloudflare Access (free under 50 users). Admin also keeps the `admins` table allowlist.
- Mobile: EAS Build with fingerprint runtime versions; a native build only when the fingerprint changes, otherwise an EAS Update. TestFlight (iOS) and an EAS internal-distribution APK (Android) for testers. No public store listing for the demo.
- Supabase: the existing `OnStar-Staging` project is staging; `OnStar-Production` is created later (Pro plan before launch). Migrations are applied by CI with `supabase db push`. Seed data is staging only.
- CI is GitHub Actions on Linux runners. iOS builds run on EAS, not on Actions (macOS minutes cost 10x).

## Identifiers

| | Staging | Production |
|---|---|---|
| iOS bundle ID / Android package | `com.onstartv.app.staging` | `com.onstartv.app` |
| URL scheme | `onstar-staging` | `onstar` |

## GitHub plan (correction to the Guide)

The org stays on Free for now. On private repos, GitHub Environments need Pro or Team, and environment **required reviewers need Enterprise** on any plan, so Team does not give approval gates. Until then:
secrets are repo-level with `STAGING_` and `PROD_` prefixes, and the production gate is the `v*` tag plus a manual `workflow_dispatch` with a typed confirmation. Team adds branch rulesets (Guide 3.5) and Environments.

## Known risks

- Web export pre-renders `/series/<id>`, `/player/<id>`, `/genre/<id>` and `/collection/<id>` only for the sample slugs (`generateStaticParams`). Deep links to live catalogue ids must fall back to the app shell; verify in Phase 2.
- The existing Supabase project's migration history does not match the repo (first migrations were applied by hand). Reconcile before the first CI `db push` (Phase 4).
- `expo-env.d.ts` is generated and git-ignored; CI creates it before `tsc`.

## Amendment 1: mobile builds (2026-12-04)

Records how mobile builds work after the iOS preparation (#34 to #40). Decisions D1 to D9 are in [ios-build-plan.md](ios-build-plan.md); steps are in [ios-build.md](ios-build.md). No iOS build has run yet.

### Changes to "Decision" and "Hosting and tooling"

| Original | Now |
|---|---|
| Merging to `main` makes staging mobile builds | **Android:** yes, a signed APK on GitHub Actions. **iOS:** no. Builds are started by hand (`ios-eas.yml`), to limit build use and because no accounts exist yet |
| A `v*` tag makes production store builds | **Not true yet.** A `v*` tag publishes a GitHub Release with an APK that uses the **staging** backend. iOS has no tag trigger. Both change when production is set up |
| EAS Build with fingerprint runtime versions; EAS Update when the fingerprint is unchanged | **Deferred (stage B).** `expo-updates` is not installed. Every change needs a new build |
| Android testers get an EAS internal-distribution APK | The APK is built with `expo prebuild` and Gradle on GitHub Actions ([android-apk-build.md](android-apk-build.md)). EAS is used for iOS only |
| iOS testers use TestFlight | Unchanged: TestFlight **internal** (D9), no Beta App Review |

### Identifiers

Replaces the "Identifiers" table. The variant is chosen with `APP_VARIANT` in `app.config.ts`.

| | Development | Staging | Production |
|---|---|---|---|
| App name | OnStar TV Dev | OnStar TV Staging | OnStar TV |
| iOS bundle ID | `com.onstartv.app.dev` | `com.onstartv.app.staging` | `com.onstartv.app` |
| iOS URL scheme | `onstar-dev` | `onstar-staging` | `onstar` |

**Android is different for now:** the APK is built with `APP_VARIANT` unset, so it keeps package `com.onstartv.app`, scheme `onstar` and name "OnStar", with the staging backend. Moving it to the staging identifiers is an open question (testers would have to reinstall once).

### Other mobile decisions

- iPhone only (`supportsTablet: false`).
- `ios/` and `android/` are generated and never committed.
- Environment values: GitHub repository variables for the APK and web; EAS environments for iOS.
- Sign in with Apple is offered on iOS only.
- Apple and Expo accounts belong to the client; Azonova is invited.

### Consequences

- Before production: set up the production backend, then decide what a `v*` tag builds. Until then, do not treat a tagged APK as a production release.
- Apple requires the iOS 27 SDK for uploads from April 2027 ([sdk-58-upgrade-plan.md](sdk-58-upgrade-plan.md)).
