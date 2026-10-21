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

## ⬜ 2.1 Home — next
- Genre pills and one rail per picked genre (reads the saved picks with `useProfilePreferences`).
