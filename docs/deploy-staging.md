# Staging web and admin on Cloudflare (Phase 2)

Merging to `main` deploys two sites to Cloudflare Workers Static Assets:

| Site | Domain | Worker | Workflow | Config |
|---|---|---|---|---|
| Consumer web app | `test.onstartv.com` | `onstar-web-staging` | `deploy-staging-web.yml` | `wrangler.staging.jsonc` |
| OnStar Admin | `admin-test.onstartv.com` | `onstar-admin-staging` | `deploy-staging-admin.yml` | `admin/wrangler.staging.jsonc` |

Both workflows do nothing until the repo variable `STAGING_DEPLOY_ENABLED` is `true`. Both Workers have `workers_dev` and `preview_urls` off, so the only public address is the custom domain, which sits behind Cloudflare Access.
Unknown paths return `index.html` with a 200 (`not_found_handling: single-page-application`), so deep links such as `/series/<id>` survive a refresh. Tested locally with `wrangler dev`.

## One-time setup (you)

Dashboard paths come from the Cloudflare docs; names can shift slightly.

1. **API token.** Cloudflare account that owns `onstartv.com` (Onstar.tv.app) -> Manage account -> Account API tokens -> Create token -> template "Edit Cloudflare Workers". Scope it to that one account and the `onstartv.com` zone. It must be able to edit Workers scripts and Workers routes (custom domains). Save it as the GitHub **secret** `STAGING_CLOUDFLARE_API_TOKEN`.
2. **GitHub variables** (Settings -> Secrets and variables -> Actions -> Variables). These are public values, not secrets:
   `CLOUDFLARE_ACCOUNT_ID`, `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY` (the anon/publishable key only), `STREAM_CUSTOMER_CODE`, then last `STAGING_DEPLOY_ENABLED` = `true`.
3. **First deploy.** Actions -> "Deploy staging web" -> Run workflow, then "Deploy staging admin". Wrangler creates the Workers and attaches the custom domains (this creates DNS records and a certificate for each hostname).
4. **Cloudflare Access.** Workers & Pages -> `onstar-web-staging` -> Access tab -> "Protect this Worker behind Access" -> All traffic -> allow the tester emails (one-time PIN). Repeat for `onstar-admin-staging`. Free for fewer than 50 users. Zero Trust must be enabled on the account first.
5. **Supabase (OnStar-Staging)** -> Authentication -> URL Configuration: add `https://test.onstartv.com/**` and `https://admin-test.onstartv.com/**` to Redirect URLs.
6. **Google Cloud** -> OAuth client: add `https://test.onstartv.com` and `https://admin-test.onstartv.com` as authorized JavaScript origins. The redirect URI stays the Supabase `/auth/v1/callback`.
7. **Edge function secrets** (Supabase -> Edge Functions -> Secrets): add the two origins to `ADMIN_ALLOWED_ORIGINS` (admin) and `APP_PLAYBACK_ORIGINS` (app). Also add `https://admin-test.onstartv.com` to the R2 bucket CORS policy.
8. **Admin allowlist.** Add each tester's Google email to the `admins` table (see `admin/README.md`).

## Add a tester or admin

Access is checked in up to three places. Do all that apply, with the person's Google email in lowercase:

| Layer | Who needs it | Where |
|---|---|---|
| **Cloudflare Access** (one-time PIN to open `test.onstartv.com` / `admin-test.onstartv.com`) | Everyone using the web sites | Zero Trust → Access → Policies: add a reusable policy `Email: <email>` (Allow, Include → Emails), then attach it to **both** applications, `OnStar` and `OnStar Admin` (Access → Applications → Edit → Policies). |
| **`public.admins`** (Supabase, checked by `is_admin()` and RLS) | Admins only | SQL Editor: `insert into public.admins (email, display_name) values ('<email>', '<Name>') on conflict (email) do nothing;` |
| **Google OAuth consent screen** | Everyone signing in with Google, only while the app's publishing status is **Testing** | Google Cloud → Google Auth Platform → Audience → Test users → Add. Not needed once the app is **In production**. |

The Android APK ([android-apk-build.md](android-apk-build.md)) doesn't go through Cloudflare Access: it talks to Supabase directly, so only the Google layer applies to it. The consumer app has no admin role; admin rights only matter on the admin site.

Remove someone by deleting their row from `admins` and detaching (or deleting) their Access policy.

## Checks after the first deploy

- `https://test.onstartv.com` asks for an Access code, then shows the app.
- Refresh on `/series/<a real series id>` still shows the series.
- Google sign-in works on both sites; the admin shows "No access" for an email not in `admins`.
- `https://onstar-web-staging.<subdomain>.workers.dev` does not answer.

## Rollback

Workers keep their earlier versions: Workers & Pages -> the Worker -> Deployments -> pick a previous version -> Rollback. Or revert the commit on `main`; the next run redeploys the old build.

## Notes

- Preview URLs per pull request are not set up. Workers Previews can add them later.
- `admin.test.onstartv.com` also works as a name: a Workers custom domain issues its own certificate for multi-level hostnames. We kept `admin-test` for simplicity.
