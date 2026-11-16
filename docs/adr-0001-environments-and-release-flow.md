# ADR 0001: Environments and release flow

Status: accepted (2026-11-16). To be copied into `OnStar_GitHub_Setup_Guide.md` as the amendment to Sections 3.5, 3.7 and 5.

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
