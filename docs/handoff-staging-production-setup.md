# Handoff: staging / production environments and GitHub Actions

> **Superseded (2026-12-28):** current status and next steps are in [staging-production-plan.md](staging-production-plan.md).

Paste this file into a new chat on another PC to continue the work. It is self-contained. The full design is in [adr-0002-production-branch-and-environments.md](adr-0002-production-branch-and-environments.md); the current baseline is [adr-0001-environments-and-release-flow.md](adr-0001-environments-and-release-flow.md) and [deploy-staging.md](deploy-staging.md).

*Written 2026-12-22. Repo: https://github.com/azonova-technologies/onstar-app (public).*

## 1. Goal

Set up two environments in one repo, with GitHub Actions for both:

- `main` branch = **staging** (auto-deploys on merge)
- `production` branch = **production** (deploys after a manual approval)

## 2. Where things stand

| Item | State |
|---|---|
| Design | Written as ADR 0002, status **Proposed** |
| `production` branch | **Not created** |
| `OnStar-Production` Supabase project | **Not created** |
| GitHub Environments (`staging`, `production`), secrets and variables | **Not created** |
| Production workflows, `wrangler.production.jsonc` files | **Not written** |
| `ci.yml` change (run on PRs into `production`, `guard-production` job) | **Not made** |
| Rulesets | **Not added** |
| Existing staging deploy (`deploy-staging-web.yml`, `deploy-staging-admin.yml`) | Exists, gated by repo variable `STAGING_DEPLOY_ENABLED` |

Nothing has been changed in GitHub, Supabase or Cloudflare. Only documents exist.

## 3. Decisions already made

1. One repository, not separate repos.
2. `main` is staging; `production` is production. PRs into `main` are **squash** merged. PRs `main` -> `production` use a **merge commit** (squash makes the branches drift).
3. A guard check rejects any PR into `production` whose head branch is not `main`.
4. Each environment has its own Supabase project, Cloudflare targets and secrets, held in GitHub **Environments**. The `production` environment has required reviewers and deploys only from the `production` branch.
5. Migrations run **before** the frontend deploys. `seed.sql` runs on staging only, never production.
6. Hosting stays **Cloudflare Workers Static Assets** via Wrangler (not Pages). Staging domains `test.onstartv.com` and `admin-test.onstartv.com`; production `onstartv.com` and `admin.onstartv.com`.
7. The repo is **public** (was private), so rulesets and environment reviewers are enforced on the Free plan. No GitHub Team needed. Use `pull_request`, never `pull_request_target`.
8. Never put the Supabase service-role key in GitHub.
9. Mobile is unchanged for now (ADR 0001 Amendment 1).

## 4. Corrections made along the way

- The first plan assumed Cloudflare Pages and a private repo on the Free plan. Both were wrong for this repo. ADR 0002 replaces that plan.
- ADR 0001 (accepted 2026-11-16) chose tag-based production deploys with no `production` branch. ADR 0002 proposes changing that.
- The first draft (`OnStar_Staging_Production_Plan.md`, Cloudflare Pages) is superseded. Its corrected, shorter successor is [staging-production-plan.md](staging-production-plan.md), a working summary of this ADR with current status and a checklist. The ADR wins if they differ.

## 5. Next steps, in order

1. Decide the four open questions in ADR 0002 section 8.
2. Create the `production` branch from `main`.
3. Create `OnStar-Production` in Supabase; reconcile its migration history (the staging project's history does not match the repo; see ADR 0001 "Known risks").
4. Create the `staging` and `production` GitHub Environments with variables and secrets (names in ADR 0002 section 4.2).
5. On branch `chore/ci-cd`: add production workflows and wrangler configs, edit `ci.yml`, open a PR into `main`.
6. Merge, confirm staging still deploys, then promote with a PR `main` -> `production` (merge commit) and approve the gate.
7. Add the two rulesets and verify a direct push to `production` is rejected.
8. Update README and mark ADR 0001 "amended by ADR 0002".

## 6. Working rules for this project

- Do each task in a sibling git worktree on a new branch off `origin/main` (for example `git worktree add -b <branch> ../onstar-<topic> origin/main`, then `npm ci`). Push the branch; the user merges it, not the assistant.
- `AGENTS.md` applies: check the Expo SDK version in `package.json` before touching Expo APIs, run `npx expo lint` and `npx tsc --noEmit` before calling a task done, use `npx expo install` for packages.
- The workflow YAML in ADR 0002 is untested. Verify on a branch first.
- Ask before anything outward-facing (pushing, changing GitHub, Supabase or Cloudflare settings, creating accounts).

## 7. Prompt to start the next chat

```text
Read docs/handoff-staging-production-setup.md and docs/adr-0002-production-branch-and-environments.md
in the onstar-app repo. Continue from section 5 of the handoff. Start by asking me the open
questions in ADR 0002 section 8, then implement step 5 on a worktree branch chore/ci-cd.
```
