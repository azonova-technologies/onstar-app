# OnStar redesign: Phase 0 audit and plan

Date: 2026-12-07. Branch: `main` at `5302728`. No code was changed; this file is the only addition.

**Revised against GitHub** (`azonova-technologies/onstar-app`, private). After `git fetch`, local `main` and `origin/main` are the same commit (`5302728`), there are no open pull requests and `main` is the only branch, so the source code I audited is current. What was outdated is the written material around it; see section 8.

## 1. What the repo is

- **App:** Expo SDK 57, React Native 0.86, Expo Router, TanStack Query, Zustand, Supabase. One codebase builds Android, iOS and static web (`app.json` `web.output: "static"`). Confirmed.
- **Admin is a different codebase in the same repo.** `admin/` is a separate Vite + React + Tailwind 4 web app with its own `package.json`, deployed to staging by its own workflow. It does not share the React Native code or theme. Its features are auth, series editor, series list, support tickets and **home rails**, so Home banners, Trending and New releases (R6 to R8) are curated there and the app only reads them. Priority 4 therefore means a second, separate design pass.
- **Styling:** plain `StyleSheet` with constants files (`src/constants/*.ts`). No Tailwind or NativeWind in the app, so `baseline-ui` (Tailwind-only) does not apply to app screens. It can be used for `admin/`.
- **Theme today:** `src/constants/theme.ts` holds a light and a dark palette (5 colours each) plus Spacing. `useTheme()` follows the system scheme. `app.json` has `userInterfaceStyle: "automatic"`. Splash background is `#ffffff` with a `#000000` dark variant. There is no brand accent, gradient, radius, type scale or motion token.
- **Hard-coded colours:** 36 occurrences in 12 files outside the theme (`constants/{history,delete-account,notifications,settings,player,for-you,series,home}.ts`, `HeroSlide.tsx`, `Scrim.tsx`, `BottomSheet.tsx`).
- **Icons:** 21 hand-drawn SVG components in `src/components/icons/`. No icon library, no Google mark.
- **Fonts:** none bundled. Web CSS names `Spline Sans, Inter`; native uses the system font.
- **Data:** `catalogueSource` switches between Supabase (live) and mock data in `src/data/mock-*.ts`. Saves and likes live in device-only Zustand stores (`use-series-saves.ts` is seeded with sample saved ids). Watch progress has its own store and saver.
- **Tests:** 128 test files, Jest with `jest-expo`.
- **Baseline checks:** the **CI run for `main` at `5302728` failed** at the typecheck step: `app.config.test.ts(22,27): TS2339 Property 'mods' does not exist on type 'ExpoConfig'` (run 47782582724). So `main` is already red before any redesign work. The same error shows locally, plus errors from untracked tooling in `data/skills/`. Android APK and staging web deploy for that commit succeeded. I did not run lint or the test suite; I will at the start of Phase 1.
- **Hosting (from the repo description and workflows):** Cloudflare Stream for video, R2 for images, Pages for web. Staging web is `test.onstartv.com`, staging admin is `admin-test.onstartv.com`. Workflows: `ci.yml`, `android-apk.yml`, `deploy-staging-web.yml`, `deploy-staging-admin.yml`, `ios-eas.yml`.
- **Untracked clutter:** `.agents/ .aider-desk/ .augment/ .autohand/ .bob/ .claude/skills/ .codeartsdoer/ .codebuddy/ .codemaker/ data/ skills/ skills-lock.json` came from skill installs. They must not be committed to the feature branches.

## 2. Screens and components

Routes (`src/app/`): `index` (splash), `onboarding`, `sign-in`, `auth/callback`, `taste-picker`, tabs `(tabs)/{home,for-you,my-list,rewards,profile}`, `search`, `series/[id]`, `player/[id]`, `watch/[seriesId]`, `genre/[id]`, `collection/[id]`, `edit-profile`, `settings`, `notifications`, `feedback`, `delete-account`, `help`, `contact`, `about`, `legal`, `terms`, `privacy`, `refund-policy`.

Shared components (`src/components/`): `AppTabBar`, `AppTopNav` (desktop bar at 768px and up), `BackButton`, `CoinPill`, `ComingSoonButton`, `ComingSoonToast`, `PendingFeatureScreen`, `PillButton`, `SeriesCard`, `SeriesPoster`, `TopNavAvatar`, `InactiveTabGuard`.

Feature folders worth knowing: `home` (HeroCarousel, SeriesRail, BrowseByGenre, GenreFilterPills, HomeFooter), `player` (PhonePlayer, PlayerPage, SeriesPlayer, BottomSheet, EpisodesSheet, UnlockSheet, UpNextOverlay), `for-you` (ForYouFeedList, ActionRail, FeedVideo and FeedVideo.web, ForYouDesktopStage), `my-list`, `history`, `profile`, `edit-profile`, `settings`, `search`, `onboarding`, `sign-in`, `taste-picker`, `genre`, `series`, `progress`.

Component brief vs. repo: poster card exists (`SeriesCard`, no view count or Hot/New badge); rail exists (`SeriesRail`); hero carousel exists; genre chip exists (`TasteChip`, `GenreFilterPills`); bottom sheet exists (`BottomSheet`); pill button exists (`PillButton`, `OnboardingButton`). Missing: rank card, genre gradient tile, mini Continue-watching bar, episode grid with ranges and lock state as a shared piece, skeleton, shared empty and error states (each screen has its own).

## 3. R1 to R25 status

Legend: Done, Partial, Missing. "Evidence" is what I read; items marked *unverified* need a run in Phase 2 or later.

| # | Status | Evidence and gap |
|---|---|---|
| R1 | Missing | `icon.png`, `splash-icon.png`, `favicon.png`, `assets/expo.icon`, Android adaptive layers are the Expo template; adaptive background is `#E6F4FE`. Needs the logo file. |
| R2 | Partial | 3 swipeable slides with posters and dots. No auto-advance, no pause on touch, no gradients. Reduced motion is already read by `useReducedMotion`. |
| R3 | Partial | Google, Apple (iOS only) and guest Skip exist. No phone or OTP screen and no OTP backend anywhere in `src/` or `supabase/functions`. Google button has no Google mark (*unverified*). Apple sign-in is present, so the App Store 4.8 flag is already covered. |
| R4 | Partial | Taste picker with text chips; genres are the hard-coded `GENRES` list (8). No gradients or icons. |
| R5 | Partial | Header shows the text "OnStar", a coin pill and search. No logo image, no VIP icon. |
| R6 | Partial | `HeroCarousel` auto-advances every 5s and pauses on hover, focus and touch. Needs the full-bleed redesign only. |
| R7 | Partial | "Trending now" rail with numbers exists. Size and gradient need to change (*unverified how large today*). |
| R8 | Done | "New releases" rail exists; restyle only. |
| R9 | Missing | Continue watching is a rail at the top of Home, not a docked bar. Resume href and progress data exist. |
| R10 | Partial | Per-genre rails come from the catalogue (`use-genre-rails`), but the genre list, pills, taste picker and Search tiles use the hard-coded `GENRES`. DB `genre` is free text, so new genres need a derived list. |
| R11 | Missing | `BrowseByGenre` is at the bottom of Home; no wordmark footer. |
| R12 | Partial | Save toggles at once, stored on device only (not the account). No haptic (`expo-haptics` is not installed). Animation *unverified*. |
| R13 | Partial | `EpisodesSheet` in a `BottomSheet` with a max height constant; desktop uses a centred dialog, not a side panel. Whether it is 60% *unverified*. |
| R14 | Missing | No play-count or auto-scroll logic in `for-you`. |
| R15 | Partial | `PhonePlayer` (vertical pager) and `PlayerPage` (desktop) exist and already share the For You list; no gradients. |
| R16 | Partial | `PlayerTopBar` and `StageBackButton` both exist; the top bar must go. |
| R17 | Partial | Tap pauses; a visible centre play button *unverified*. |
| R18 | Partial | A seek slider exists in `SeriesPlayer`, alongside other controls (speed, mute, fullscreen). |
| R19 | Partial | Caption and quality UI sit in `SeriesPlayer`, `PhonePlayer`, `PlayerPage`, `ActionRail`; Settings has a quality or data-saver option that must stay. |
| R20 | Partial | My List has Saved and History tabs; no Liked tab (likes store exists). History screen, `features/history`, `use-history` and links to remove; watch progress store stays. |
| R21 | Missing | Rewards tab is a `PendingFeatureScreen` stub ("Built in a later feature"). No plan config. |
| R22 | Missing | No purchase UI. `ComingSoonButton` can be reused for the real-build state. |
| R23 | Partial | Pick, square crop, JPEG and Supabase `avatars` upload exist. Failure not yet reproduced. First suspects to test: Android picker (`allowsEditing` and size 0x0 assets), upload from base64, bucket policy or public URL. Not a conclusion. |
| R24 | Partial | Profile uses `SlidersIcon` for Settings; swap for a gear. |
| R25 | Partial | Search "Browse genres" are flat tiles with uppercase text. |

## 4. Conflicts and risks

1. **Reference videos are committed and shipped.** `assets/videos/mixkit-101411-landscape-720.mp4` and `mixkit-101627-vertical-720.mp4` are tracked in git and bundled through `require()` in `src/data/mock-for-you.ts`, so they ship in every build that uses sample data. The code comment says "Mixkit licence"; per your rule I treat them as unlicensed. Also used: `scripts/serve-videos.mjs`, `scripts/start-with-videos.mjs`, `src/lib/video-source.ts` (`REFERENCE_VIDEO_FILES`: `101627-video-720.mp4`, `12618444_1080_1920_60fps.mp4`), and the remote Mux test stream `test-streams.mux.dev` in the mock. In live mode (`EXPO_PUBLIC_CATALOGUE_SOURCE=live`, as CI and staging use) video comes from Cloudflare Stream, but `require()` still puts the clips in the bundle. Plan: move out of git history going forward (untrack, `.gitignore`, dev-only loader), and list every use in `THIRD_PARTY_NOTICES.md`. Removing them from past commits needs your decision.
2. **Desktop breakpoint.** The app switches to the desktop layout at 768px; your brief says 1024px. 768 to 1023 would need its own layout (mobile tabs or desktop nav?).
3. **Nav naming.** Desktop top nav today is Home, For You, Browse, My List, Rewards. Brief: Home, Categories, search, VIP, avatar, with the others reachable from it. "Rewards" becomes "Subscriptions" everywhere (route `/rewards`, tab name, copy, tests).
4. **Dark only vs. current code.** Light palette, `useColorScheme` branching and `ThemeProvider` DefaultTheme all have to go. No `+html.tsx` exists, so the web page background is not set before JS loads; that is the likely source of any white flash. The Android navigation bar and keyboard appearance are not configured.
5. **No brand accent.** The only logo-like assets are the Expo template. Colours cannot come from the logo until I have the file.
6. **Phone OTP has no backend.** Supabase phone auth needs an SMS provider; none is configured in the repo. Build against a mock behind a flag (off in production), as you specified.
7. **Saves and likes are not on the account.** R12 and R20 (Liked tab) need server storage. That means a table and policies, which is a schema change I will not make without asking. The alternative is device-only, which fails "saved to the account".
8. **Views and badges.** The poster card needs a view count and Hot/New; I have not confirmed a view-count field in the catalogue.
9. **Tooling I can run here.** `xcrun` is present and the iOS Simulator ran on 2026-12-07 (memory note). No `adb` or Android emulator on this Mac, so Android cannot be run by me. Web I can check at 375, 768 and 1440 in the browser pane. I will say plainly what I could not run and give test steps.
10. **Merging deploys staging.** `deploy-staging-web.yml` runs on every push to `main` and succeeded for the last two merges, so a squash-merge of any redesign PR would publish to `test.onstartv.com`, and `android-apk.yml` builds an APK. That conflicts with "do not touch the demo or staging deployment". I need your decision before any merge: pause the deploy variable (`STAGING_DEPLOY_ENABLED`), or accept that staging shows the redesign. I will not change either.
11. **`main` is red.** Fix the `app.config.test.ts` type error first (a one-line type cast in a test, on its own branch) or every PR will fail CI. Your call.
12. **Client sheet.** I could not open `OnStar's Updates..xlsx` (macOS blocked access to the WhatsApp container). I worked from R1 to R25 in your prompt. If the sheet has more than that, export it to CSV or paste it.
13. **Existing history of decisions.** Many behaviours are written down in `docs/feature-*-report.md` (for example 3.2 decisions). I will read the relevant ones before changing each screen.

## 5. Skills

Run: `ls ~/.claude/skills` plus the project `.claude/skills`. **None of the skills in your table is missing.**

- Global: `animate`, `animate-expo`, `gestures`, `mobile-native`, `choreograph`, `design-taste-frontend`, `break-ui`, `learn-taste`, `prototype`, `pick-ui-library`, `review-animations`, `improve-animations`.
- Project (`.claude/skills`, untracked): `create-design-md`, `create-canvas`, `component-canvas`, `baseline-ui`, `improve-ui`, `fixing-accessibility`, `extract-taste`, `fixing-motion-performance`, `ui-skills-root`.
- `emil-design-eng` is not a folder in either place but is available in this session's skill list, so I can use it.
- UI Skills MCP (`mcp__ui-skills`) is connected.
- Not to be used: `extract-taste` on any competitor (and I will only use it on assets you supply); `session-reels`.
- `baseline-ui`: skip for the app (no Tailwind), usable for `admin/`.
- `design-taste-frontend`: only for any marketing or landing surface, not app screens.

## 6. Plan

One branch per phase from `origin/main`, squash-merge PRs, nothing pushed or merged without your approval. Each phase ends with lint, `tsc`, tests, and a screenshot set.

| Phase | Branch | Content |
|---|---|---|
| 1 | `design/p1-design-system` | `create-design-md` on the current product; dark-only theme file with all tokens; remove the light palette and hard-coded colours; `+html.tsx` background, system UI, Android nav bar, status bar; fonts (OFL) and one icon set (Lucide); components listed in the brief; `THIRD_PARTY_NOTICES.md`; 2 to 3 Home variants on a canvas (`create-canvas`) before choosing. |
| 2 | `design/p2-home-player-foryou` | R5 to R19, including the docked Continue-watching bar, rank cards, derived genres, save with haptic, episodes sheet and side panel, 5-loop auto-scroll, player controls reduction, desktop nav. Adds `expo-haptics` via `npx expo install`. |
| 3 | `design/p3-onboarding-signin-search` | R2 to R4, R25; Categories page. Phone and OTP screens with a mock flag. |
| 4 | `design/p4-mylist-subs-profile` | R20 to R24; Subscriptions plan config and purchase states (no billing); avatar failure diagnosed first. |
| 5 | `design/p5-icons-splash-platform` | R1, then Android, web, iOS passes; final R1 to R25 table. |
| later | `design/admin-*` | Admin app pass, after you confirm scope. |

## 7. Questions that block or shape Phase 1 onwards

1. Send the OnStar logo file (SVG or a 1024px PNG, ideally also a mark-only version). Until then, I will propose 3 accent options in Phase 1 and wait for your choice.
2. R21: are the coin ranges coins granted to the user or coins charged for the plan?
3. Saves and likes on the account: may I propose a migration (separate approval), or keep device-only for now?
4. Desktop breakpoint: use 1024px as in the brief, and what should 768 to 1023 show?
5. Videos: untrack the Mixkit files from now on, or also rewrite history? Do you have licensed sample clips?
6. Fonts: confirm Spline Sans (OFL) for display and Inter (OFL) for body, or name your own.
7. Admin app: in scope for this task as phase 6, or later?

## 8. Outdated items found by comparing with GitHub

Local and GitHub code are identical, so these are documents and local files:

- `docs/handoff-2026-12-07.md` says `main @ ec1c829`; it is now `5302728`, after PR #44 (scene lifecycle) and #45 (deployment target 17.0) and a last commit silencing a dev-launcher warning. It also says no Simulator run happened; a memory note records a successful run on 2026-12-07.
- `README.md` lists only features 1.1 to 1.5 as shipped, still describes Expo Go as the main run path, and mentions only the `onstar://` scheme; the app now has `onstar`, `onstar-staging` and `onstar-dev` variants and needs a dev build.
- `TASKS.md` still says For You Save shows "coming soon" and Rewards/Profile are placeholders; code shows Save works (device-only) and Profile is built.
- `docs/feature-*-report.md` describe the pre-redesign wireframe decisions (for example the History tab, "Rewards", coin pill). They stay as history; this redesign supersedes them where R1 to R25 say so.
- Local `.claude/launch.json` uses Windows paths (`C:\Program Files\nodejs\node.exe`) and will not start on this Mac. I will use a local launch config for previews and not commit it.
- Two stale worktrees under `.claude/worktrees/` (`keen-thompson-86b0c0`, `sharp-lichterman-f8c3ad`) point to merged branches. I will leave them alone unless you want them removed.
