# OnStar — Tasks

Plain-English progress tracker. One entry per feature, newest last.

## ✅ 1.1 Splash — done (2026-10-19)
- Shows the OnStar logo and name while the app starts up.
- First launch goes to Onboarding; returning users go straight to Home.
- Respects "reduce motion" and dark mode.

## ✅ 1.2 Onboarding · 3 slides — done (2026-10-20)
- Three slides you can swipe: short episodes, free first episodes, coins & VIP.
- Dots under the text show which slide you're on; tapping a dot jumps to that slide.
- "Skip", "Get started" and "I already have an account" all go to Sign in.
- Leaving the slides remembers that you've seen them, so next launch skips onboarding.
- Sign in is a placeholder screen for now; the back arrow returns to the slides.
- Picture area is a grey placeholder until real key art arrives.

## ✅ 1.3 Sign in — built (2026-10-21) · needs Supabase dashboard setup + device check
- "Continue with Google" opens Google (in-app browser on phones, a popup on web) and signs you in with Supabase.
- "Skip" signs you in as a guest — a real account behind the scenes that can be upgraded to Google later.
- Either way you land on the Taste picker (a placeholder until 1.5). Back from there doesn't return to Sign in.
- While signing in, both buttons are locked and show what's happening; closing the Google window just leaves you on Sign in.
- If something fails, a short message explains it and you can try again.
- Back arrow returns to the onboarding slides. Terms and Privacy Policy links open simple pages (final legal text still to come).
- Still to do by hand in the Supabase dashboard: turn on Anonymous sign-ins, turn on Google, add the redirect URLs, add the `handle_new_user` trigger.

## ✅ 1.5 Taste picker — built (2026-10-21) · needs the database migration run once
- Tap genres and languages to pick them; picked ones turn solid. Hindi and English start picked.
- "Continue" unlocks once 3 or more genres are picked; it saves your picks to your profile, then opens Home.
- If saving fails, a short message says you can change them later in Settings, and you still go to Home.
- "Skip" goes straight to Home without saving.
- Works with keyboard on web (Tab between chips, Space to pick) and with screen readers.
- Still to do by hand: run `supabase/migrations/20261021000000_profile_taste_preferences.sql` in the Supabase SQL Editor.

## ✅ 2.1 Home — built (2026-10-22) · sample data until the series API exists
- Phones: "OnStar" header with a coin balance (display only) and search; bottom tabs Home · For You · My List · Rewards · Profile.
- Desktop / tablet web (768 px and wider): top bar with Home · Browse · My List · Rewards, search, coins, "Get coins" (display only) and profile; footer with links and app buttons.
- Featured carousel changes every 5 seconds; it pauses while you hover, focus or touch it, stops once you swipe or pick a dot, and never moves with "reduce motion" on.
- Rails: Continue watching (with progress), Trending now (numbered), New releases, then one rail per genre you picked (all genres if you skipped). Your languages narrow each genre rail.
- Genre pills filter the genre rails; "Browse by genre" at the bottom opens a genre page.
- Every poster opens the Series page; "See all" opens a list page. Series, Search, genre, list, For You, My List, Rewards and Profile are placeholder screens for now.
- Series data is sample data in `src/data/mock-home.ts`, read only through `fetchHomeFeed()`.

## ✅ 2.2 For You — built (2026-10-22) · sample videos until the feed API exists
- A full-screen feed, one series per screen; each card plays that series' episode 1 with sound and loops it.
- Swipe up / down for the next / previous series. Only the card on screen plays; the next two are loaded ahead so swipes start straight away.
- Tap the video to pause or play; double tap to like. The heart button likes or unlikes and shows the count. Likes are kept on this device for now.
- Save shows "coming soon". Episodes opens the Series page. Share opens the share sheet (or copies the link on web). "Watch full series" opens the Player page (a placeholder for now).
- The video pauses when you switch tabs, put the app in the background or hide the browser tab, and carries on when you come back (unless you'd paused it).
- If the browser won't start a video with sound, it plays muted with a "Tap to unmute" button.
- Your picked genres come first and your languages narrow the feed (everyone gets the full feed until the 1.5 database step is done). More series load as you go; at the end you can start over or go Home.
- Desktop / tablet web: a centred video with the buttons beside it, ▲ / ▼ buttons, and the mouse wheel moves one series at a time. "For You" is now in the top bar.
- Keyboard on web: ↑ / ↓ previous / next, Space play / pause, M mute, L like.
- With "reduce motion" on, videos wait for you to press Play and nothing animates.
- Also fixed: on web, Tab no longer reaches buttons on tabs that aren't showing.
- Still to do: run on real phones, real video hosting (HLS + thumbnails, Cloudflare MP4 downloads), a likes table, the Player and Episodes sheet.

## ✅ 2.5 Genre page + See all — built (2026-10-26) · sample data until the catalogue API exists
- Each genre has its own page (`/genre/romance`): back arrow, the genre name, search, then posters in 3 columns with title and episode count.
- Chips sort the page: Popular (most liked), Newest, Completed (finished series only). The choice is kept in the link, so refresh and Back keep it.
- More posters load as you scroll, 30 at a time.
- Search's genre tiles, Home's "Browse by genre" and each genre rail's "See all" open the right genre page.
- Home's "See all" on Continue watching, Trending now and New releases now opens the same grid, in the rail's own order (no chips).
- Desktop / tablet web: top bar (Browse selected), `Home › Romance` breadcrumb, a big title and up to 7 posters per row.
- Unknown genre: "Genre not found" with a Go to Home button. No series for a sort: a message and "Show popular". Load failure: a message and Try again.

## ✅ 3.1 Series page — built (2026-10-26) · sample data and local reference videos until the catalogue API and Cloudflare R2 exist
- Phones: a silent looping trailer of episode 1 on top (a still cover with "reduce motion" on), with Back and Share over it; then the title, episode count, genre, language, status and a 2-line synopsis with More / Less.
- "Play EP 1" (or "Continue EP 12" if you were watching) opens a simple full-screen player with Back, play / pause and a progress bar. The bookmark saves the series.
- Episodes in chips of 30 (1–30, 31–60…) and keys of 6 per row. The first 4 episodes are free (set per series); a viewer who was already watching has everything up to where they stopped. Locked episodes are grey with a lock; tapping one shows "Subscription feature is coming soon".
- "You may also like": same genre first, then similar tags, most liked first. Each poster opens that series.
- Desktop / tablet web: top bar, `Home › Romance › Title` breadcrumb, the player on the left (play / pause, scrubbing, time, speed 1×–2×, full screen; CC and Auto say "coming soon"), ‹ / › episode buttons, keyboard shortcuts (Space, ← / →, ↑ / ↓), Like, My List, Share, the full synopsis, the "EP 13 is locked" card and 10 keys per row; "More like this" with 6 posters underneath.
- When an episode ends, the next one plays if it's open; otherwise playback stops on the locked card.
- Coins, VIP and unlocking are drawn but not working yet (production only): every one of them shows the "coming soon" message.
- For You's Save now really saves, and stays in sync with the Series page.
- Videos come from a local server on port 8090 for now; `npm start` / `npm run web` start it automatically, `npm run videos` runs it alone (phones need the PC's address in `EXPO_PUBLIC_VIDEO_BASE_URL`).
- Still to do: the real Player (3.2), Episodes sheet (3.3), saving progress, unlocking, real videos and posters, device checks.

## ✅ 3.2 Player — built (2026-10-27) · sample data and local reference videos until the API, payments and Cloudflare R2 exist
- Phones: a full-screen player for one series. Swipe up for the next episode, down for the previous one. Tap to pause, double tap to like.
- Beside the video: Like (with count), Save, Episodes ("coming soon" until 3.3) and Share. Underneath: "EP 12 / 60 · Next: EP 13 (locked)", a progress bar you can drag, the time, speed 1×–2×, and CC / Auto ("coming soon"). The ⋯ menu has "Go to series page".
- When an episode ends, the next one plays. If the next one is locked, the video stops and the Unlock sheet opens. Swiping onto a locked episode shows a lock and the same sheet.
- The Unlock sheet shows the price and your balance; "Get coins & unlock" and "Go VIP" only say "Subscription feature is coming soon" for now. It closes with ×, a tap outside, swipe down, Escape or Android back.
- Your place is saved every 5 seconds (and when you pause, skip, change episode, leave or close the app). Opening the series again, or tapping it in Home's Continue watching, carries on from the same second. Continue watching shows how far into the episode you are, most recent first.
- Going back to an earlier episode never locks the later ones you'd already reached.
- Desktop / tablet web: the Series page player now also saves your place and opens where you stopped. Locked episodes (the › button, ↑ / ↓, the episode keys, or the end of an episode) open the Unlock window in the middle of the screen. Opening the phone Player link on a wide screen goes to the Series page.
- Screen readers: next / previous episode and play / pause actions, episode changes announced; "reduce motion" switches off the slide between episodes.
- Still to do: Episodes sheet (3.3), Up next countdown (3.5), an autoplay setting, real unlocking, saving progress to the account (Supabase), real videos, device checks.

## ✅ 3.3 Episodes sheet — built (2026-10-27) · sample data; unlocking is production-only
- Phones: the Player's Episodes button now opens a sheet from the bottom: "Episodes", the series name with its episode count and status, range chips (1–30 / 31–60) and 6 keys per row.
- The episode you're watching is filled in; locked episodes are grey with a lock. The chip that holds your episode is picked when the sheet opens.
- Tap an open episode: the sheet closes and that episode plays (from where you stopped if it's your saved one). Tap the one you're watching: the sheet just closes.
- Tap a locked episode, or "Auto-unlock next episodes with coins": only "Subscription feature is coming soon". Nothing unlocks and the box stays unticked.
- The video pauses while the sheet is open and carries on when it closes (if it was playing). Close it with ×, a tap outside, swipe down, Escape or Android back.
- Screen readers: keys are read as "Episode 12, now playing", "Episode 13, locked", "Episode 7"; focus goes to the sheet's heading and back to the Episodes button.
- Desktop web is unchanged: the same episode keys stay on the Series page, and locked ones still open the Unlock window.
- Still to do: real unlocking and auto-unlock, device checks. (Up next: built in 3.5.)

## ✅ 3.5 Up next — built (2026-10-28) · sample data; not committed yet
- When an episode ends and the next one is open, the last frame dims and "UP NEXT · PLAYING IN 5" counts down over a card with the next episode's number and cliffhanger line. At 0 the next episode plays, the same way a swipe does (the link updates, no extra Back step).
- **Play now** plays it straight away. **Cancel** stops the countdown and leaves **Watch again** and **Next: EP 13** on the finished episode.
- If the next episode is locked, nothing changes from 3.2: the Unlock sheet opens (its buttons only say "Subscription feature is coming soon").
- The last episode of a finished series shows "You finished it" with 3 similar series (tap one to open it), **Watch again** and **Go to series page**. On a series still coming out it says "You're all caught up" and that the next episode is coming soon.
- The countdown waits while the app is in the background or the tab is hidden, while the ⋯ menu or a sheet is open, and while keyboard or screen-reader focus is on its buttons ("UP NEXT · PAUSED"). Leaving the screen cancels it; swiping to another episode drops it.
- With VoiceOver / TalkBack on (iOS / Android) it doesn't count down at all; you press Play now. With the autoplay setting off it shows the card with **Dismiss** and never plays on its own.
- Web keyboard: Enter = Play now, Escape = Cancel, Space = Watch again, ↑ / ↓ still change episode.
- Desktop / tablet web: the same Up next and "You finished it" appear inside the video box on the Series page; ‹ EP / EP › still work.
- Still to do: the Settings autoplay switch (6.2), real cliffhanger lines and thumbnails from Supabase, device and screen-reader checks.

## ✅ 5.1 My List — built (2026-10-28) · sample data; merged as #11
- The My List tab shows the series you saved, newest first, 3 posters a row. Under each poster there's a progress bar, the title and where you are: "EP 12 / 60", "Not started", "New EPs" (new episodes came out after you'd watched all of them) or "Finished".
- Tap a series to carry on: an in-progress one resumes exactly where you stopped (like Continue watching), a new one starts at EP 1, "New EPs" opens the first new episode, and a finished one opens its Series page. A locked episode still shows the Unlock sheet ("Subscription feature is coming soon").
- **Edit** lets you tick series (or **Select all**) and **Remove** them. A message says how many were removed, with **Undo** for 5 seconds. Removing only takes a series off the list; your watch progress stays. **Done**, Back, Escape or leaving the tab ends editing.
- With nothing saved you see "Your list is empty" and a **Go to Home** button.
- **History** is the second segment (built in 5.2).
- It's the same saved list as For You's Save, the Player's Save and the Series page bookmark: change it in one place and the others follow.
- Desktop / tablet web: the same page under the top bar, up to 7 posters a row.
- First run shows a sample list so every status can be seen; it's replaced as soon as you save or unsave something.
- Still to do: saving the list to your account (Supabase), device and screen-reader checks.

## ✅ 5.2 History — built (2026-10-28) · sample data; merged as #12
- My List's **History** segment lists every series you've watched, newest first, one row each: thumbnail, title, "EP 12 · 2 h ago" (or "Yesterday", "3 days ago", a date, or "Finished") and a bar showing how far through the series you are.
- Tap a row or its ▶ to carry on where you stopped (like Continue watching). A finished series opens its Series page.
- **Swipe a row left** to show **Remove**; a long swipe removes it straight away. Screen readers get a "Remove from history" action; on the web a × appears on hover / focus and Delete or Backspace removes the focused row.
- **Clear** removes everything. Both show **Undo** for 5 seconds.
- Removing only hides the row (and takes it off Home's Continue watching). Your place in the series, unlocked episodes and My List status stay. Watching the series again brings it back.
- Nothing watched: "No watch history yet" with **Go to Home**.
- `/my-list?tab=history` opens History directly. Desktop / tablet web: the same list, up to 720 px wide.
- The sample watch times now count back from when the app opens, so the rows always read "2 h ago", "Yesterday", "3 days ago"…
- Still to do: `watch_progress` with `hidden_at` in Supabase, device and screen-reader checks, real touch swipes.

## ✅ 5.3 Notifications — built (2026-10-28) · sample data; merged as #13
- A Notifications page (`/notifications`) with ‹ Back, "Notifications" and **Mark all read**. Each row has a dot while unread, a bold lead ("New episodes", "Series complete", "VIP renews tomorrow"), the details and when it happened ("2 h ago").
- When a series in My List gets new episodes, a "New episodes — *Title* EP 16–20 are out" row appears. When it's finished after you saved it, a "Series complete" row appears. They stay in the list after you've opened them.
- First run shows a sample of the three rows from the wireframe so every type can be seen.
- Tap a row to open it (and mark it read): new episodes open the first new one (a locked one shows the Unlock sheet), Series complete opens the Series page, VIP only says "Subscription feature is coming soon". Opening a series row also clears My List's "New EPs". Back returns to the list.
- **Mark all read** clears every dot at once. With nothing at all: "No notifications yet" and **Go to Home**.
- A bell with a dot for unread notifications sits in the Profile placeholder's header for now; the real Profile (6.1) will place the same bell.
- Desktop / tablet web: the same page under the top bar, with `Home › Profile › Notifications` and a list up to 720 px wide.
- Still to do: push notifications (phase 2), the Settings toggles (6.2), a `notifications` table in Supabase, device and screen-reader checks.

## ✅ 6.1 Profile — built (2026-10-29) · merged as #14
- The Profile tab: "Profile" with the notifications bell (red dot while anything is unread) and a Settings icon.
- Signed in: your Google photo (or your initials), your name and the **email you signed in with** (no phone number), and **Edit**.
- Guest: a card saying you're watching as a guest, with **Sign in**. Sign in opened from here has no Skip and brings you back to Profile.
- **My wallet, Purchase history, Rewards** say "… feature is coming soon" (production only).
- **Language** shows your content languages ("Hindi, English") and opens your picks to change them; **Save** brings you back.
- **Share OnStar** opens the share sheet (on the web it copies the link if there's no share sheet).
- Settings, Edit profile and Feedback open simple placeholder pages for now (6.2, 6.3, 6.4).
- Desktop / tablet web: the same page under the top bar, with `Home › Profile` and a column up to 720 px wide.
- Still to do: Log out (6.2), saving your name and photo (6.3), keeping a guest's account when they sign in with Google (`linkIdentity`), device and screen-reader checks.

## ✅ 6.2 Settings — built (2026-10-29) · merged as #15 · needs two database migrations run once
- Settings opens from Profile's Settings icon (and the Player's ⋯ → Autoplay settings): Playback, Notifications, Language, About and Account, with the app version at the bottom.
- Tick boxes save straight away; there's no Save button. If a change can't be saved, it goes back and a message says so. With no account at all, changes stay on this device.
- **Autoplay next episode** off: at the end of an episode, Up next waits for you (Play now / Dismiss) instead of counting down.
- **Video quality** (Auto, 1080p, 720p, 480p) and **Data saver** (keeps videos at 480p on mobile data). The Player's quality button shows the result. Videos don't have different qualities yet, so nothing plays differently until real video hosting.
- **New episodes** and **Rewards reminders** are saved for push notifications later; the Notifications list doesn't change.
- **App language** says more languages are coming soon. **Content languages** opens a languages-only picker and shows the same languages as Profile.
- **Terms · Privacy · Refund policy** opens a page with the three documents.
- Signed in with Google: **Log out** (asks first, then opens Sign in) and **Delete account** (6.5). Guests see **Sign in** instead.
- After logging out, the next app start opens Sign in.
- Desktop / tablet web: the same page under the top bar, with `Home › Profile › Settings`, a column up to 720 px wide, and pop-up windows in the middle of the screen.
- Still to do by hand: run `supabase/migrations/20261021000000_profile_taste_preferences.sql`, then `supabase/migrations/20261029000000_profile_settings.sql`, in the Supabase SQL Editor. Until then every change goes back with "Couldn't save…".
- Still to do: 6.5 Delete account; device and screen-reader checks. (The older Series page Up next test that sometimes failed now waits up to 5 s, in 6.3.)

## ✅ 6.3 Edit profile — built (2026-10-30) · merged as #16 · needs its database scripts run once
- Profile's **Edit** opens Edit profile: your photo with **Change photo**, **Name**, **Email** (for receipts only) and a greyed **Mobile number** box.
- **Save** stays off until you change something and everything is valid. It saves only what changed, then goes back to Profile and says "Profile saved". If saving fails, you stay on the page with your changes and a message.
- **Name** is required (up to 50 characters). **Email** may be left empty; if filled in, it must look like an email. It is your receipts email, not the email you sign in with.
- The first time, the name, email and photo come from your Google account.
- **Change photo:** on phones, take a photo or choose one (square crop); on the web, a file window opens. The new photo shows at once and is uploaded only when you press Save; the old one is then deleted. You can also **Remove photo** (your initials show instead).
- If photo access is refused, a message says so, with **Open settings** on phones.
- **Mobile number** says "Mobile number verification is coming soon" (mobile sign-in with a code comes later).
- Leaving with unsaved changes asks "Discard changes?" (Discard / Keep editing).
- Guests see a Sign in card instead of the form.
- Profile and the desktop top-bar picture show the new name and photo straight away.
- Desktop / tablet web: under the top bar, with `Home › Profile › Edit profile`, a form up to 480 px wide and Save at its end.
- Still to do by hand: run, in the Supabase SQL Editor, the 1.5 and 6.2 scripts above, then `supabase/migrations/20261030000000_profile_edit.sql` and `supabase/migrations/20261030000001_avatars_storage.sql` (6.3 report §8).
- Still to do: mobile number + OTP; device and screen-reader checks; a real photo upload once the bucket exists.

## ✅ 6.4 Feedback — built (2026-10-30) · merged as #17 · needs a database script, the Slack function and a webhook set up once
- Profile's **Feedback** row opens Feedback: pick a **Topic** (Bug, Playback, Content, Suggestion or Other), write a **Message**, and press **Give Feedback** (pinned at the bottom on phones).
- The message must be 10 to 1000 characters; a counter shows how many you've used. Pressing Give Feedback early shows what's missing.
- **"You can email me about this"** (on by default) shows the address we'd reply to: your receipts email from Edit profile, or your Google email.
- The app version and device type are attached automatically (it says so under the form).
- Sent: back to Profile with "Thanks for your feedback". Not sent: you stay, nothing is lost, and a message says why (offline, a problem, or too much feedback today — 10 a day at most).
- Leaving after picking a topic or typing asks "Discard feedback?".
- Guests see a Sign in card instead of the form.
- Each new feedback is posted to the team's **Slack** channel (topic, message, app / device, and the reply email only when allowed).
- Desktop / tablet web: under the top bar, with `Home › Profile › Feedback`, a form up to 480 px wide and the button at its end.
- Still to do by hand (report §8): run `supabase/migrations/20261031000000_feedback.sql`; create a Slack incoming webhook; deploy the `feedback-notify` Edge Function with its two secrets; add the Database Webhook. Until the script is run, sending says "Couldn't send your feedback."
- Offline now says "You're offline" at once and never sends later by itself (fixed in 6.5).
- Still to do: screenshots with feedback; the admin Support tickets screen; device and screen-reader checks.

## ✅ 6.5 Delete account — built (2026-11-02) · needs a database script and the delete function set up once · pull request open
- Settings' **Delete account** (signed in with Google) opens Delete account: a red warning, what is removed (coins and bonus coins; unlocked episodes and VIP access; watch history and My List; your profile, photo and preferences) and a note to cancel an active VIP plan in the app store first.
- Type **DELETE** (in capitals) to confirm. **Delete my account** stays dimmed until then; pressing it early says "Type DELETE to confirm." Enter in the box presses it too.
- While deleting, the button shows "Deleting…" and nothing else can be pressed. Afterwards the app signs out, clears what it kept on this device (except "seen the intro"), and opens Sign in with "Your account has been deleted." **Skip** still works as a guest.
- If it can't delete: a message says why (offline; session expired, with a **Sign in** button; or "Couldn't delete your account. Please try again."). Nothing is lost and you can try again.
- **Cancel**, ‹, Android Back and Escape go back to Settings straight away, with no question.
- Guests and no account see a Sign in card instead.
- The server side is a Supabase Edge Function, `delete-account`: it removes your photos, then the account; every table row goes with it.
- Desktop / tablet web: under the top bar, with `Home › Profile › Settings › Delete account`, a column up to 480 px wide and the buttons at its end. The web page `/delete-account` is also the "account deletion URL" for Google Play.
- Still to do by hand (report §8): run the pending 1.5 / 6.2 / 6.3 / 6.4 scripts, then `supabase/migrations/20261101000000_account_deletion.sql`; deploy the `delete-account` Edge Function; test once with a throwaway Google account. Until the function is deployed, deleting says "Couldn't delete your account."
- Still to do: a 30-day grace period / undo; "Manage subscription" links to the App Store / Play; asking old sessions to sign in again first; revoking Google's access; device and screen-reader checks; checking the other screens' saves offline.

## ✅ CI/CD Phase 2 — staging web and admin on Cloudflare · built, needs your one-time setup before it deploys
- Merging to `main` will publish the app to `test.onstartv.com` and the admin to `admin-test.onstartv.com`, both behind a Cloudflare login (one-time email code).
- Nothing deploys until you add the Cloudflare token and the GitHub variables and switch `STAGING_DEPLOY_ENABLED` on. Steps: `docs/deploy-staging.md`.
- Checked locally: refreshing on `/series/<any id>` loads the app and the admin's deep links reach its sign-in page.
- Still to do by hand: Cloudflare token, Access allowlist, Supabase and Google redirect URLs, Edge function origins, the admins list.

## ✅ CI/CD Phase 1 — CI checks on pull requests · merged as #22
- Every pull request now runs lint, typecheck, tests, a web build and Expo Doctor for the app, and lint, typecheck, tests and a build for the admin site.
- Expo packages brought to the exact SDK 57 patch versions; Node 24 pinned in `.nvmrc`.
- Next phases (approved plan): 2 staging web + admin on Cloudflare, 3 EAS builds, 4 Supabase staging/production split, 5 production release. Decisions are in `docs/adr-0001-environments-and-release-flow.md`.

## ⬜ Next
- Run the migrations, set up the Slack notification (6.4) and deploy `delete-account` (6.5).
- Review and squash-merge the `feat/delete-account` pull request.
