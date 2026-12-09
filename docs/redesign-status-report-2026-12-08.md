# OnStar Front-End Redesign: Status Report

| | |
|---|---|
| **Report date** | 2026-12-08 |
| **Project** | OnStar vertical short-drama app (Expo SDK 57, React Native 0.86, TypeScript, Expo Router, Supabase, Cloudflare Stream) |
| **Scope** | Consumer front-end redesign (R1–R25) and the admin console |
| **Working branch** | `design/p6-admin` (stacked on the earlier phase branches) |
| **Purpose** | Record of work done, current state, and input for planning the next tasks |
| **Evidence basis** | Code, unit tests, lint/typecheck, browser checks, iOS simulator. Items are marked "seen" only if viewed on a real surface. |

---

## 1. Executive summary

- The redesign is **largely complete**: 20 of 25 requirement lines are done, 3 are partial (R3, R12, R23), R21 is deferred by decision, and R22 is not built (tied to R21).
- Work was delivered as **stacked pull requests** (#48–#52 open, #47 merged). All were conflict-free against `main` at last check. Auto-fix is on for #48–#52.
- **Not yet verified:** Android has never been run (no SDK or emulator on the machine). Real phone OTP and profile photo upload have not been exercised against live Supabase. CI results on the PRs have not been read.
- **Database:** the account-level saves/likes/watch-progress migration exists as a file and has had a review pass. It is **not applied anywhere** and **not tested on a database**. A test branch was declined on cost for now.
- **Recommended next focus:** (1) test and apply the migration, then wire the client sync (closes R12 and the R9/R20 device-only caveat); (2) Android environment and checks; (3) remaining iOS screen checks; (4) real-service tests for OTP and photo upload; (5) R21/R22 when the client settles payments.

---

## 2. Scope, priorities and ground rules

**Platform priority:** Android first, then web, then iOS, then Admin.

**Hard rules agreed at the start**
- Never open, fetch, scrape or screenshot ReelShort or any competitor; no copied competitor assets; no red/coral-on-black look.
- Fonts under SIL OFL only (Plus Jakarta Sans, Inter). Lucide is the single open icon set, plus the official Google and Apple marks.
- Invented artwork and data only.
- Reference videos are not assumed licensed: they stay out of the repo and builds (kept untracked; no git history rewrite).
- Dark mode only, on every screen and platform, with no white flash.
- Front end only: no schema, migration, billing or deployment changes without asking. Do not touch the demo/staging deployment.
- One feature branch per phase; squash-merge PRs; no push or merge without approval (pushing and opening PRs was approved). Do not install skills without asking.

**Definition of done**
Lint, typecheck and builds pass; checked on Android (small and large phone), web at 375/768/1440 px, and the iOS simulator (stating plainly what could not be run); safe areas and Android back correct; touch targets at least 44 pt (iOS) / 48 dp (Android); WCAG AA; reduced motion honored; long titles, empty lists, slow network, offline and image failure handled; a final R1–R25 status table.

---

## 3. Decisions log

| # | Decision | Owner | Effect |
|---|---|---|---|
| D1 | Accent retuned from violet to the logo blue | User | Theme tokens updated across app and admin |
| D2 | Saves and likes must not stay device-only | User | Migration proposed (see §7); not applied |
| D3 | Fonts: Plus Jakarta Sans and Inter | User | In use; licences recorded in the notices file |
| D4 | Admin console is in scope | User | Phase 6 |
| D5 | Tablet (768–1023 px) uses the desktop-style top nav, no bottom tabs | User | Implemented |
| D6 | R21 (Subscriptions plans) deferred: payments under client discussion | User | R21/R22 not built |
| D7 | Phone OTP is a mock behind a flag, off in production | Agreed | R3 partial until tested live |
| D8 | Squash-merge stacked PRs; Auto-fix resolves conflicts by merging `origin/main` into the PR branch (never rebase or force-push) | Agreed | In effect |
| D9 | `admin/.env.local` created (git-ignored) with the live Supabase URL and anon key for admin sign-in checks | User approved | Can be deleted any time |
| D10 | Supabase test branch for the migration: **declined for now** on cost | User | Migration untested |

---

## 4. Delivery overview (what was shipped, by phase)

Phase-to-PR mapping below follows the order of the stack; confirm exact numbers in GitHub before quoting externally.

| Phase | Theme | Key content | PR / state |
|---|---|---|---|
| 0–1 | Foundations: design system, tokens, fonts, icons, design lab | Dark-only theme, Layout tokens, minimum touch-target constant, Lucide, licence notices | #47 merged |
| 2 | Home and player redesign, account-persistence proposal | Header, banner, Trending rank rail, New releases, Continue watching, genres from catalogue, episodes sheet, player changes, migration file | #48 open |
| 3 | Onboarding and sign-in | Auto-advancing carousel, phone sign-in with OTP (mock, flagged), taste picker, genre tiles | #49 open |
| 4 | My List and profile | Saved/Liked only, Settings gear, profile photo fix | #50 open |
| 5 | Brand | OnStar logo on app icon, adaptive icon, iOS icon, splash, favicon; platform pass | #51 open |
| 6 | Admin console | Dark-only admin, neutral scale, poster-failure handling | #52 open |

**Late-stage fixes made this session (all pushed)**
- Touch targets raised to the platform minimum for navigation controls, onboarding dots, rail arrows and hero dots.
- Admin poster images now hide the browser's broken-image glyph when a poster fails to load.
- Merge conflicts across the stack resolved (resolution-only commits, no extra code).
- iOS: fixed a white splash caused by a stale generated native project; fixed a Metro stale-cache red box.

---

## 5. Requirement status (R1–R25)

Status key: **Done** = implemented and tested; **Partial** = works but a dependency or real-service test is missing; **Deferred** = decided not to build yet; **Not built**.
"Seen on" lists the surfaces where it was actually viewed.

| # | Requirement | Status | Seen on | Gap / note |
|---|---|---|---|---|
| R1 | Logo on app icon, adaptive icon, iOS icon, splash, favicon | Done | iOS | Android adaptive and monochrome icons generated, not seen on a device |
| R2 | Auto-advancing onboarding carousel | Done | Web | Pauses on touch, honors reduced motion; not seen on iOS |
| R3 | Phone + OTP sign-in, Google icon | **Partial** | Web | Mock OTP only; real OTP never run against Supabase |
| R4 | Taste picker | Done | Web | |
| R5 | Home header: logo, search, VIP icon to Subscriptions | Done | iOS | VIP icon opens a placeholder route (R21) |
| R6 | Auto-scrolling banner | Done | iOS | Auto-advance covered by unit test, not watched live |
| R7 | Trending rank rail | Done | iOS | |
| R8 | New releases | Done | Web | |
| R9 | Continue watching | Done | Web | Reads device-only progress until the migration is applied and wired |
| R10 | Genres from the catalogue | Done | Web | |
| R11 | No "Browse by genre"; wordmark at the end | Done | Web | |
| R12 | Save icon, saved to the account | **Partial** | iOS (icon) | Icon works; saves are device-only until migration applied and sync wired |
| R13 | Episodes sheet ~60%; side panel on desktop | Done | iOS, web | |
| R14 | Auto-scroll after 5 plays | Done | Unit test only | |
| R15–R19 | Episode player like For You (no top bar, floating back, centre play, duration slider only, no caption/quality UI) | Done | Web | Not seen on iOS or Android |
| R20 | My List: Saved and Liked only (superseded 2026-12-09: Saved, Liked and History) | Done | iOS | Liked reads device-only likes (see R12) |
| R21 | Subscriptions plans from one config | **Deferred** | n/a | Client payment discussion |
| R22 | Purchase UI states | **Not built** | n/a | Tied to R21 |
| R23 | Profile photo change fix | **Partial** | n/a | Permission gate fixed and unit-tested; real upload never run |
| R24 | Settings gear | Done | Web | |
| R25 | Browse genres gradient tiles | Done | Web | |

**Totals:** 20 done, 3 partial (R3, R12, R23), 1 deferred (R21), 1 not built (R22), counting R15–R19 as five lines. Seven were seen on iOS: R1, R5, R6, R7, R13, R20 and R12's icon.

---

## 6. Quality gates and verification coverage

### 6.1 Automated checks (last results)
| Check | Result |
|---|---|
| App unit tests | Passing; about 1,408–1,433 depending on branch |
| App typecheck (`src/`) | Clean |
| App lint | Clean |
| Admin tests | 134 passing |
| Admin typecheck and lint | Clean |
| CI on the PRs | **Not read**: check before merging |

### 6.2 Manual and platform coverage
| Surface | Status |
|---|---|
| Web at 375 / 768 / 1440 px | Checked: layout, tablet top nav, touch-target and contrast scan |
| iOS simulator | Partly checked: dark splash, icon, Home, For You, My List, Episodes sheet |
| iOS not yet viewed | Profile, Settings, sign-in, OTP, onboarding, taste picker, genre tiles, episode player |
| Android (small and large phone) | **Not run** (no SDK, adb or emulator) |
| Admin (1440 px, signed in) | Shell and main pages verified dark and readable |
| Admin not yet opened | Support-ticket detail panel, episode edit/upload dialogs, "soon" pages, delete-series dialog |
| Accessibility | A scripted contrast/target scan only; **no screen-reader or keyboard audit** |

### 6.3 Known small defects and housekeeping
- Onboarding page has three top-level headings (should be one).
- The third-party notices file still says the Google mark is "not added yet", although the mark component exists. Likely stale; verify and correct.
- Type errors exist in untracked `data/skills/session-reels/` (not part of this work).
- Indic-script title rendering and font coverage: undecided question.

---

## 7. Database: account saves, likes and watch progress

**Status: written and reviewed; not applied; not tested on a database.**

- The migration file adds three owner-only tables (saved series, series likes, watch progress), each keyed by user and series, with cascade deletes, indexes, row-level security limited to the owner, an updated-at trigger on watch progress, and a per-series like-count function.
- **Review changes made (uncommitted in the working tree):**
  - The like-count function is now restricted to signed-in users only (anonymous access explicitly revoked, because the database grants execute to everyone by default).
  - Each policy is now preceded by a drop-if-exists so the migration can be re-run safely.
- **Dependencies confirmed by reading earlier migrations:** the series identifier is text and the shared updated-at function already exists.
- **Optional hardening not done:** a check that furthest episode is not behind the current episode in watch progress.
- **Not done:** no database run, no advisor scan, no row-level-security test with two users, and the client sync code has not been checked against the final column names.
- **Test environment:** the only Supabase project is `OnStar-Staging`. A Supabase branch costs about $0.013 per hour. It was declined for now. A local Supabase stack (needs Docker, no cost) is the alternative.

---

## 8. Open items register

### 8.1 Pending decisions (need the user)
| # | Decision | Options | Notes |
|---|---|---|---|
| P1 | How to test the migration | Supabase branch (small cost) or local stack (needs Docker) | Blocks R12 completion |
| P2 | Merge order and timing of PRs #48–#52 | Squash-merge in stack order | Auto-merge not enabled; user's call |
| P3 | Staging deploy | Pause or proceed | Undecided; rule says do not touch staging without asking |
| P4 | Indic-script title handling | Font fallback or leave | Undecided |
| P5 | Cleanup of temporary worktrees and `admin/.env.local` | Delete after merges | Housekeeping |
| P6 | Real-service tests (OTP, photo upload) | Test project or explicit approval to use live | Writes to real services need approval |

### 8.2 Partial work
| Item | What is missing |
|---|---|
| R3 | Real OTP delivery and verification test; production flag confirmed off |
| R12 | Apply migration; replace device stores with account sync plus offline cache |
| R23 | Run a real photo upload and confirm permissions on iOS and Android |
| R9 / R20 | Move continue-watching progress and likes to the account tables |

### 8.3 Not started
- R21 Subscriptions plans and R22 purchase states (deferred by decision).
- Android run and checks.
- Screen-reader and keyboard accessibility audit.

---

## 9. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Android regressions unseen (layout, back button, safe areas, adaptive icon) | Medium | High (Android is first priority) | Set up emulator and run the full checklist before release |
| Migration applied without a test | Low (not applied) | High (user data, row-level security) | Test on branch or local stack with two users first |
| PR CI failures unread | Medium | Medium | Read CI on each PR before merging |
| OTP/photo upload fail against real services | Medium | Medium | Test against a non-production project |
| Squash-merge conflicts in the stack | Low | Low | Auto-fix resolves by merging main in; merge in order |
| Reference videos accidentally shipped | Low | High (licensing) | They remain untracked and ignored; verify at release build |

---

## 10. Recommended next steps (prioritized backlog)

| Priority | Task | Outcome | Depends on |
|---|---|---|---|
| 1 | Read CI on #48–#52 and fix failures | Mergeable stack | None |
| 2 | Test the migration (branch or local), run security and performance advisors, test row-level security with two users | Safe to apply | P1 |
| 3 | Commit the migration edits; apply after approval; regenerate database types | Tables live | Step 2, approval |
| 4 | Wire client sync for saves, likes and continue-watching with offline cache and sign-in merge | R12, R9, R20 complete | Step 3 |
| 5 | Set up Android (SDK, emulator) and run the checklist on small and large phones | Meets definition of done | None |
| 6 | Screenshot remaining iOS screens | Closes iOS coverage | None |
| 7 | Test real OTP and photo upload on a non-production project | R3, R23 complete | P6 |
| 8 | Accessibility audit with a screen reader and keyboard | WCAG AA evidence | None |
| 9 | Fix small defects: single page heading in onboarding; stale Google-mark line in notices | Clean-up | None |
| 10 | Open the untested admin dialogs and soon pages | Admin coverage | None |
| 11 | Merge PRs in order; remove worktrees and temporary env file | Clean repo | P2, P5 |
| 12 | R21/R22 Subscriptions and purchase states | Monetization UI | Client payment decision |

---

## 11. Reference

**Environment notes (described, not commands)**
- The iOS native project is generated and git-ignored. After any app config or asset change, regenerate the native project cleanly before building; a stale one caused the white splash.
- The iOS build needs a UTF-8 locale and Node 24 on the path; the app variant is "development". The CocoaPods Unicode error is fixed by the locale.
- If the bundler reports a missing module that exists, restart it with its cache cleared.
- After regenerating iOS, leave the entitlements as generated (a saved memory note records the earlier workaround).
- Admin is a Vite app with an inverted dark neutral scale, desktop-only layout (minimum width 1280 px), Google sign-in through Supabase, and needs its own git-ignored local env file.
- Tablet breakpoint rule: 768–1023 px uses the top nav.

**Key code areas touched**
- Theme and layout tokens: the shared theme constants (including the platform minimum touch target).
- Navigation and onboarding constants; content rail and hero banner components.
- Admin: home-rails page and series-details form (poster error handling).
- Database: the saves/likes/progress migration in the Supabase migrations folder.
- Licences: the third-party notices file at the repo root.

**Where the details live**
- Full session transcript: the Claude project folder for this repository.
- Earlier handoff notes: the handoff document in `docs/`.
- Reference videos: outside the repository, never to be committed.

---

*Prepared from the work state at the end of the 2026-12-08 session. "Not run" and "not read" mean exactly that: no result exists, so none is claimed.*
