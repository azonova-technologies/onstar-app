# ADR 0002: Production branch, staging on `main`, and GitHub Actions

| | |
|---|---|
| **Status** | Accepted (2026-12-28). Code and workflows written; accounts and environments not set up yet. See [Changes on acceptance](#9-changes-on-acceptance-2026-12-28) |
| **Amends** | [ADR 0001](adr-0001-environments-and-release-flow.md): "Decision" and "GitHub plan" sections |
| **Origin** | Planning chat of 2026-12-21/22 (see [Provenance](#provenance)) |
| **Repository** | `azonova-technologies/onstar-app` (public) |
| **Owner** | Preetham (solo developer) |

---

## 1. Summary

Use **one repository with two long-lived branches**:

- `main` is **staging**. Every merge deploys automatically.
- `production` is **production**. Merging to it deploys only after a manual approval.

GitHub Actions runs CI on every pull request and one deploy workflow per environment. Each environment has its own Supabase project, its own Cloudflare targets and its own secrets, so nothing done in staging can touch production data.

## 2. Context

[ADR 0001](adr-0001-environments-and-release-flow.md) (accepted 2026-11-16) chose one long-lived branch: a merge to `main` deploys staging, and a `v*` tag plus a typed confirmation deploys production. It rejected a `staging` branch because squash-merging `staging` into `main` makes the histories diverge.

Two facts changed:

1. **The repository is now public** (was private). Branch rulesets, GitHub Environments and **environment required reviewers are enforced on the Free plan for public repos.** ADR 0001's "GitHub plan" correction (no approval gates without Enterprise) no longer applies.
2. **A `production` branch is wanted** as the explicit, reviewable record of what is live.

This ADR keeps ADR 0001's hosting choices (Workers Static Assets, EAS for iOS, GitHub Actions on Linux) and changes only the promotion mechanism.

## 3. Decision

### 3.1 Environment map

| Git branch | Environment | Supabase | Web / admin hosting | Deploy trigger |
|---|---|---|---|---|
| `main` | **Staging** | `OnStar-Staging` (existing) | `test.onstartv.com`, `admin-test.onstartv.com` | Automatic on merge |
| `production` | **Production** | `OnStar-Production` (to create) | `onstartv.com`, `admin.onstartv.com` | Merge, then **required-reviewer approval** |
| `feat/*`, `fix/*`, `db/*`, `chore/*`, `docs/*` | none | none | none | Pull request into `main` runs CI only |

### 3.2 Promotion flow

```text
feat/x --PR, squash--> main --auto--> STAGING
                         |
                         |  verify on staging; open PR main -> production
                         v
                    production --approval gate--> PRODUCTION
```

1. Branch from `main`, open a PR into `main`. CI runs. Squash-merge.
2. The staging workflow deploys. Verify on staging.
3. Open a PR `main` -> `production`. CI and the `guard-production` check run.
4. Merge with a **merge commit** (never squash). The production workflow waits for approval, then deploys.
5. Tag the release on `production` (`v*`).

Hotfix: the same path, fix branch -> `main` -> `production`. If urgent, branch from `production`, PR into `production`, then merge `production` back into `main`.

### 3.3 Merge methods

| Target | Method | Reason |
|---|---|---|
| `main` | Squash | One clean commit per PR (unchanged from the setup guide) |
| `production` | **Merge commit** | Squashing creates a commit on `production` that `main` lacks, so the branches drift and each promotion PR re-lists old changes |

Allow both methods at repo level. The per-branch rulesets narrow each branch to one.

### 3.4 Differences from ADR 0001

| ADR 0001 | This ADR |
|---|---|
| One long-lived branch, `main` | Two: `main` (staging), `production` |
| `v*` tag deploys production | Merge into `production` deploys it; `v*` tags mark releases |
| Gate is a typed `workflow_dispatch` confirmation | Gate is a GitHub Environment **required reviewer** |
| Secrets are repo-level with `STAGING_` / `PROD_` prefixes | Secrets live in the `staging` and `production` **Environments**, unprefixed |
| Rulesets need Team | Rulesets are enforced free (public repo) |

## 4. Implementation

### 4.1 Workflows (`.github/workflows/`)

Existing files stay: `ci.yml`, `deploy-staging-web.yml`, `deploy-staging-admin.yml`, `android-apk.yml`, `ios-eas.yml`.

| File | Change | Purpose |
|---|---|---|
| `ci.yml` | Edit | Also run on PRs into `production`; add the `guard-production` job |
| `deploy-staging-*.yml` | Keep | Already deploy on push to `main`, gated by `STAGING_DEPLOY_ENABLED` |
| `deploy-production-web.yml` | New | Push to `production`; `environment: production`; deploys with a `wrangler.production.jsonc` |
| `deploy-production-admin.yml` | New | Same for the admin site |
| `db-migrate.yml` or a step in each deploy | New | `supabase db push` per environment **before** the frontend ships; seed on staging only |

`guard-production` fails any PR into `production` whose head branch is not `main`:

```yaml
guard-production:
  if: github.base_ref == 'production'
  runs-on: ubuntu-latest
  steps:
    - name: Require head branch to be main
      env:
        HEAD_REF: ${{ github.head_ref }}
      run: |
        [ "$HEAD_REF" = "main" ] || { echo "PRs into production must come from main (got $HEAD_REF)"; exit 1; }
```

Production deploy shape (mirror of the staging workflow, with the environment bound):

```yaml
on:
  push:
    branches: [production]
concurrency:
  group: deploy-production-web
  cancel-in-progress: false
permissions:
  contents: read
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production        # pauses for required reviewer
    env:
      EXPO_PUBLIC_SUPABASE_URL: ${{ vars.SUPABASE_URL }}
      EXPO_PUBLIC_SUPABASE_ANON_KEY: ${{ vars.SUPABASE_ANON_KEY }}
      EXPO_PUBLIC_STREAM_CUSTOMER_CODE: ${{ vars.STREAM_CUSTOMER_CODE }}
      EXPO_PUBLIC_CATALOGUE_SOURCE: live
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npx expo export -p web
      - uses: cloudflare/wrangler-action@v4
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: ${{ vars.CLOUDFLARE_ACCOUNT_ID }}
          command: deploy --config wrangler.production.jsonc
```

Pin third-party actions to the versions already used in the repo (`checkout@v6`, `setup-node@v6`, `wrangler-action@v4`).

### 4.2 GitHub Environments

Create `staging` and `production` (Settings -> Environments).

| Name | Kind | Notes |
|---|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `STREAM_CUSTOMER_CODE`, `CLOUDFLARE_ACCOUNT_ID` | Variable | Public values, baked into bundles |
| `SUPABASE_PROJECT_REF` | Variable | Used by `supabase link` |
| `SUPABASE_DB_PASSWORD`, `SUPABASE_ACCESS_TOKEN`, `CLOUDFLARE_API_TOKEN` | **Secret** | Use a separate Cloudflare token per environment |

`production` environment protection: **required reviewers** (you now, your manager later); **deployment branches: `production` only**.

Never store the Supabase service-role key in GitHub. The app and the pipeline do not need it.

### 4.3 Rulesets (Settings -> Rules)

| Ruleset | Target | Rules |
|---|---|---|
| `protect-main` | `main` | No deletion; no force push; require PR (0 approvals); squash only; required check: CI |
| `protect-production` | `production` | No deletion; no force push; require PR; **merge commit only**; required checks: CI and `guard-production`; 1 approval once a second person exists |

### 4.4 Supabase and Google

- `OnStar-Production` project: same region as staging. Apply migrations through the pipeline. **Do not run `seed.sql` there.**
- Set Redirect URLs per project, listing only that environment's domains.
- Add each project's `https://<ref>.supabase.co/auth/v1/callback` to the Google OAuth client, and add the production origins to the authorised JavaScript origins.
- Add production origins to the edge-function secrets (`ADMIN_ALLOWED_ORIGINS`, `APP_PLAYBACK_ORIGINS`) and to the R2 CORS policy, as [deploy-staging.md](deploy-staging.md) does for staging.
- Put production web and admin behind Cloudflare Access at launch, or decide explicitly that production is public.

### 4.5 Database rules

1. Migrations are the only path to schema change, and reach production only after running on staging.
2. Forward-only. Never edit a migration that has run anywhere.
3. Backward-compatible (expand, then contract). The migration runs **before** the new frontend, so the old frontend must keep working against the new schema.
4. Take a backup or PITR point before destructive production migrations. The Free tier has no PITR; ADR 0001 already plans the Pro plan before launch.
5. Content is entered per environment, never seeded to production.

### 4.6 Public-repository safety

- Use `pull_request`, never `pull_request_target` with a checkout of PR code. Fork PRs then get no secrets.
- Settings -> Actions -> General: require approval for all outside collaborators' workflow runs; default `GITHUB_TOKEN` permission **read-only**.
- Only the `production` environment, limited to the `production` branch, holds production secrets.
- Everything committed is world-readable: migrations, RLS policies, `docs/`, `TASKS.md`, `.cursor/rules`. Review them for confidential content, and scan history for secrets (rotate anything that ever appeared) before relying on the repo being public. RLS is the only protection for data.

### 4.7 Rollback

| Layer | Action |
|---|---|
| Web / admin | Cloudflare -> Worker -> Deployments -> previous version -> Rollback. Permanent fix: revert the merge commit on a branch, PR to `main`, promote |
| Database | No automatic rollback. Ship a corrective migration (staging first), or restore from backup / PITR for a serious incident |
| Config or secret | Fix the environment value, then re-run the deploy workflow |

### 4.8 Mobile

No change yet. ADR 0001 Amendment 1 still applies: Android APK builds from `main` use the staging backend; iOS is started by hand. Production mobile builds (what a `v*` tag or a `production` push builds) are decided when the production backend exists. Do not treat a tagged APK as a production release until then.

## 5. Rollout

| # | Step | Done when |
|---|---|---|
| 1 | Create `production` branch from `main`; keep `main` the default | Branch exists on GitHub |
| 2 | Create `OnStar-Production`; reconcile its migration history (ADR 0001 known risk) | `supabase db push` runs clean on both |
| 3 | Create `staging` and `production` Environments with variables and secrets | All names present in each |
| 4 | Add `wrangler.production.jsonc` files, new workflows and the `ci.yml` edit on `chore/ci-cd`; PR into `main` | CI green |
| 5 | Merge; confirm staging still deploys | Staging site loads |
| 6 | PR `main` -> `production`, merge commit, approve the gate | Production site loads; no seed data in production DB |
| 7 | Add rulesets; verify a direct push to `production` is rejected | Rejected |
| 8 | Update README and ADR 0001 status to "amended by ADR 0002" | Docs match reality |

## 6. Consequences

**Positive:** an explicit, approved path to production; one place per environment for secrets; the live state is always the head of `production`; no paid GitHub plan required.

**Negative / risks:**

- Two long-lived branches need discipline: always promote `main` -> `production`, always with a merge commit.
- If the repo is made private again, rulesets and environment approvals stop being enforced on Free.
- A public repo exposes the schema, RLS policies and docs.
- Production and the first production Supabase migration history are not set up yet.

## 7. Alternatives considered

| Option | Why not |
|---|---|
| Separate demo and production repos | Fixes must be copied by hand and history is lost (setup guide 1.1) |
| ADR 0001's `v*` tag deploy | Valid, and still the lighter option; replaced here because a `production` branch and approval gate were requested |
| A `staging` branch | Squash-merging it into `main` diverges the histories (ADR 0001) |
| Cloudflare Pages direct upload | Not used: the repo already deploys Workers Static Assets through Wrangler |
| `develop` branch | Adds a merge step with no safety gain for one developer |

## 8. Open questions

1. Do production web and admin sit behind Cloudflare Access at launch?
2. What does a production push build for mobile (store builds, or the APK with a production backend)?
3. Who is the second required reviewer, and when?
4. Use a merge-commit-only ruleset on `production` plus a promote workflow (`workflow_dispatch` opening the PR with `gh pr create`)?

## 9. Changes on acceptance (2026-12-28)

These replace the matching parts of sections 4 and 5:

- One workflow, `deploy-production.yml`, runs migrations, Edge Functions, web, then admin in a single job (one approval). It runs only when the repo variable `PRODUCTION_DEPLOY_ENABLED` is `true`.
- Automatic migrations run on production only. Staging stays manual until its migration history is repaired.
- `ci.yml` already ran on every PR, so only `guard-production` was added.
- Android staging and dev builds have their own IDs (`.staging`, `.dev`). `v*` tags no longer publish an APK.
- Mobile store builds: `ios-eas.yml` ("Mobile EAS"), production profile from the `production` branch only. Android goes to Play internal testing as a draft.
- The production website is public; the admin site sits behind Cloudflare Access.

## Provenance

- Source: planning chat of 2026-12-21/22; input *OnStar_GitHub_Setup_Guide.md* (2026-10-20) and the repo's ADR 0001.
- The first draft of the plan (Cloudflare Pages direct upload, Team-plan limits) was written before the repo's existing workflows and ADR 0001 were read. This ADR replaces it and aligns with the repo as it stands. The first draft file `OnStar_Staging_Production_Plan.md` is superseded by [staging-production-plan.md](staging-production-plan.md), a working summary of this ADR.
- The workflows are specified, not tested. Verify on a branch before relying on them.
