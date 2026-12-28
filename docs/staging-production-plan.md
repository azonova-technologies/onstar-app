# OnStar TV: Staging + Production Environments and GitHub Actions Plan

**Repo:** https://github.com/azonova-technologies/onstar-app (**public**, one repository)
**Revision:** updated 23 December 2026 (first draft: 21 December 2026)
**Source of truth:** `docs/adr-0002-production-branch-and-environments.md` (status *Accepted*; its section 9 lists what changed on acceptance) and `docs/handoff-staging-production-setup.md`, both on `main` since #85. This file is a working summary. If it disagrees with the ADR, the ADR wins.

> **What changed since the first draft.** The first draft assumed Cloudflare Pages direct upload, a private repo and workflows written from scratch. The repo actually deploys **Cloudflare Workers Static Assets** through Wrangler, already has staging workflows, and is public. Everything below follows the repo as it stands. The Pages-based YAML from the first draft was removed; use the workflow shapes in ADR 0002 section 4.1.

> **Naming.** The user-facing product name is now **"OnStar TV"** (rebrand merged in #79, wordmark colours in #82, `brand.yaml` in #92). Technical names are unchanged on purpose: the `onstar` URL scheme, bundle IDs, the repo name, and the Supabase projects `OnStar-Staging` / `OnStar-Production`.

---

## 1. Target design

| Git branch | Environment | Supabase | Web / admin hosting | Deploy trigger |
|---|---|---|---|---|
| `main` | **Staging** | `OnStar-Staging` (exists) | `test.onstartv.com`, `admin-test.onstartv.com` (Workers `onstar-web-staging`, `onstar-admin-staging`) | Automatic on merge |
| `production` | **Production** | `OnStar-Production` (to create) | `onstartv.com`, `admin.onstartv.com` | Merge, then **required-reviewer approval** |
| `feat/*`, `fix/*`, `db/*`, `chore/*`, `docs/*` | none | none | none | PR into `main` runs CI only |

```
feat/x --PR, squash--> main --auto--> STAGING
                         |  verify, then PR main -> production (merge commit)
                         v
                    production --approval gate--> PRODUCTION
```

Rules that stay from the first draft:
- PRs into `main`: **squash**. PRs `main` -> `production`: **merge commit** (squash makes the branches drift).
- A `guard-production` CI job rejects any PR into `production` whose head is not `main`.
- Each environment has its own database, Cloudflare targets and secrets, held in GitHub **Environments**.
- Migrations run **before** the frontend ships. `seed.sql` runs on staging only.
- Never store the Supabase service-role key in GitHub. Use `pull_request`, never `pull_request_target`.
- Repo is public, so rulesets and environment reviewers are enforced on the Free plan.

---

## 2. Current state (28 December 2026)

Written, on branch `chore/ci-cd`: `deploy-production.yml`, production wrangler configs, `guard-production`, separate Android IDs, Mobile EAS for both platforms. **None of the workflows has run on GitHub yet.**

Not done: everything in section 3.

---

## 3. Setup steps, in order

1. Merge `chore/ci-cd` into `main`; confirm staging still deploys.
   - Then tell staging its baseline is already there (it has these objects): `npx supabase link --project-ref <staging ref>` and `npx supabase migration repair --status applied 20261001000000`. Production runs it normally.
2. Create the `OnStar-Production` Supabase project (`ap-south-1`). Do **not** seed it. New users start with 500 coins, as on staging (`20261001000000_baseline.sql`). Set redirect URLs (`https://onstartv.com/**`, `https://admin.onstartv.com/**`, `onstar://**`), Google and Apple providers, function secrets (`npx supabase secrets set`, see each function's header), Database Webhooks and Auth hooks.
3. Create GitHub environments `staging` and `production`. `production`: required reviewer, deployment branch `production` only.
   - Variables: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_PROJECT_REF`, `STREAM_CUSTOMER_CODE`, `CLOUDFLARE_ACCOUNT_ID`
   - Secrets: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `CLOUDFLARE_API_TOKEN` (a new token), `EXPO_TOKEN` (in both environments, not repo-level)
4. Create the `production` branch from `main`, add the rulesets (section 4), then set the repo variable `PRODUCTION_DEPLOY_ENABLED=true` and run **Deploy production**.
5. In Cloudflare, put `admin.onstartv.com` behind Access.
6. Turn on secret scanning and push protection (Settings → Code security).
7. Mobile, once the Apple, Google Play and Expo organization accounts exist: `eas init`; EAS environment variables for `production` (the `EXPO_PUBLIC_*` values, `EXPO_PUBLIC_CATALOGUE_SOURCE=live`, no `EXPO_PUBLIC_MOCK_OTP`); upload the Android keystore and the Google service account key to EAS ([android-apk-build.md](android-apk-build.md)); add `submit.production.ios.ascAppId` to `eas.json`.

shortcut: one `EXPO_TOKEN` can start any EAS profile, so the branch check in Mobile EAS only guards against mistakes, not against someone with write access. Public store release stays manual in the store consoles.

---

## 4. Rulesets (Settings -> Rules)

| Ruleset | Target | Rules |
|---|---|---|
| `protect-main` | `main` | No deletion; no force push; require PR (0 approvals); squash only; required checks: the CI jobs |
| `protect-production` | `production` | No deletion; no force push; require PR; **merge commit only**; required checks: CI and `guard-production`; 1 approval once a second person exists |

Allow both squash and merge commits at repo level; the rulesets narrow each branch to one.

---

## 5. Open questions

1. Who is the second required reviewer, and when?

---

## 6. Database, rollback and public-repo rules

Unchanged from the first draft and ADR 0002 sections 4.5 to 4.7:
- Migrations are forward-only and the only path to schema change; staging first.
- Expand, then contract: the migration runs before the new frontend, so the old frontend must keep working.
- Back up before destructive production migrations (the Free tier has no PITR).
- Rollback: Cloudflare Worker -> Deployments -> previous version for web/admin; a corrective migration for the database; fix the environment value and re-run for config.
- Everything committed is world-readable (migrations, RLS, `docs/`, `TASKS.md`). Review for confidential content and scan history for secrets before relying on the repo being public.
- Add production origins to the edge-function secrets (`ADMIN_ALLOWED_ORIGINS`, `APP_PLAYBACK_ORIGINS`), the R2 CORS policy, each Supabase project's redirect URLs, and the Google OAuth client (callback URL per project).
