# OnStar TV: Staging + Production Environments and GitHub Actions Plan

**Repo:** https://github.com/azonova-technologies/onstar-app (**public**, one repository)
**Revision:** updated 23 December 2026 (first draft: 21 December 2026)
**Source of truth:** `docs/adr-0002-production-branch-and-environments.md` (status *Proposed*) and `docs/handoff-staging-production-setup.md`, both on `main` since #85. This file is a working summary. If it disagrees with the ADR, the ADR wins.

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

## 2. Current state (checked 23 December 2026)

| Item | State |
|---|---|
| ADR 0002 + handoff | Merged to `main` (#85), status **Proposed** |
| Staging web + admin deploy | **Working.** `deploy-staging-web.yml`, `deploy-staging-admin.yml`, gated by repo variable `STAGING_DEPLOY_ENABLED` (currently `true`) |
| Repo-level variables | `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STREAM_CUSTOMER_CODE`, `CLOUDFLARE_ACCOUNT_ID`, `STAGING_DEPLOY_ENABLED` |
| `ci.yml` | Runs on PRs into `main` only: App (lint, types, tests, web build), Expo Doctor, Admin. **No `production` trigger and no `guard-production` job yet** |
| `production` branch | **Not created** |
| `OnStar-Production` Supabase project | **Not created** |
| GitHub Environments `staging` / `production` | **Not created** (staging values are still repo-level `STAGING_*`) |
| `wrangler.production.jsonc` (web + admin), production workflows | **Not written** |
| Rulesets | One existing ruleset (force-push and deletion protection), **disabled**. `protect-main` and `protect-production` not added |
| Mobile | Unchanged. APK builds from `main` use the staging backend; iOS started by hand (ADR 0001 Amendment 1) |

---

## 3. Next steps, in order

1. **Decide the open questions** (section 5).
2. Create the `production` branch from `main`; keep `main` the default.
3. Create `OnStar-Production` (same region as staging, `ap-south-1`). Reconcile its migration history first (ADR 0001 "Known risks"). Do **not** run `seed.sql` there.
4. Create the `staging` and `production` GitHub Environments. Names and kinds: ADR 0002 section 4.2. `production`: required reviewers, deployment branch `production` only, separate Cloudflare token.
5. On a worktree branch `chore/ci-cd`: add `wrangler.production.jsonc` (web and admin), `deploy-production-web.yml`, `deploy-production-admin.yml`, a migration step per environment, and extend `ci.yml` (PRs into `production` + `guard-production`). PR into `main`.
6. Merge, confirm staging still deploys, then promote with a PR `main` -> `production` (merge commit) and approve the gate.
7. Add the two rulesets (section 4) and verify a direct push to `production` is rejected.
8. Update README, mark ADR 0001 "amended by ADR 0002", set ADR 0002 to Accepted.

The workflow YAML in ADR 0002 is untested. Verify on a branch before relying on it.

---

## 4. Rulesets (Settings -> Rules)

| Ruleset | Target | Rules |
|---|---|---|
| `protect-main` | `main` | No deletion; no force push; require PR (0 approvals); squash only; required checks: the CI jobs |
| `protect-production` | `production` | No deletion; no force push; require PR; **merge commit only**; required checks: CI and `guard-production`; 1 approval once a second person exists |

Allow both squash and merge commits at repo level; the rulesets narrow each branch to one.

---

## 5. Open questions (ADR 0002 section 8)

1. Do production web and admin sit behind **Cloudflare Access** at launch, as staging does, or is production public?
2. What does a production push build for **mobile** (store builds, or the APK with a production backend)? Until decided, a tagged APK is not a production release.
3. Who is the second required reviewer, and when?
4. Add a `promote.yml` (`workflow_dispatch` that opens the `main` -> `production` PR with `gh pr create`)?

---

## 6. Database, rollback and public-repo rules

Unchanged from the first draft and ADR 0002 sections 4.5 to 4.7:
- Migrations are forward-only and the only path to schema change; staging first.
- Expand, then contract: the migration runs before the new frontend, so the old frontend must keep working.
- Back up before destructive production migrations (the Free tier has no PITR).
- Rollback: Cloudflare Worker -> Deployments -> previous version for web/admin; a corrective migration for the database; fix the environment value and re-run for config.
- Everything committed is world-readable (migrations, RLS, `docs/`, `TASKS.md`). Review for confidential content and scan history for secrets before relying on the repo being public.
- Add production origins to the edge-function secrets (`ADMIN_ALLOWED_ORIGINS`, `APP_PLAYBACK_ORIGINS`), the R2 CORS policy, each Supabase project's redirect URLs, and the Google OAuth client (callback URL per project).

---

## 7. Checklist

**Branches and repo**
- [ ] `production` branch created from `main`; `main` stays default
- [ ] Repo allows squash and merge commits; rulesets narrow each branch

**Supabase and Google**
- [ ] `OnStar-Production` exists, migration history reconciled
- [ ] Redirect URLs set per project; both callback URLs in the Google OAuth client
- [ ] Seed runs only on staging

**Cloudflare**
- [ ] `wrangler.production.jsonc` for web and admin; domains `onstartv.com`, `admin.onstartv.com`
- [ ] Separate API token for production
- [ ] Decision on Cloudflare Access for production

**GitHub**
- [ ] `staging` and `production` Environments with variables and secrets
- [ ] `production` Environment: required reviewer + deploy only from `production`
- [ ] `ci.yml` extended with `guard-production`; production workflows merged
- [ ] First production deploy approved and green; no seed data in production
- [ ] Service-role key stored nowhere in GitHub

**Process**
- [ ] Rulesets verified as enforced (try a direct push to `production`)
- [ ] `docs/` reviewed for confidential content
- [ ] Backup plan decided for the production database
