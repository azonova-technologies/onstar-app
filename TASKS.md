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

## ⬜ Next
- 2.2 For You, 2.3 Search, 2.5 Genre page, 3.1 Series page.
