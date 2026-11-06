-- Demo data for the Support tickets screen (Feature 3): 8 tickets, 3 of them open (new + open),
-- matching wireframe p.4. Replaces the three feedback rows from admin_demo_seed.sql (same ids f0001-f0003).
-- Run in Dashboard > SQL Editor (as postgres), after the admin_support_tickets migration.
-- Undo with admin_demo_seed_cleanup.sql (it removes ids f0001-f0008).

begin;

delete from public.feedback where id::text like '00000000-0000-4000-8000-0000000f000_';

insert into public.feedback
  (id, user_id, category, message, status, contact_ok, contact_email, contact_phone, internal_note,
   platform, app_version, app_language, created_at, updated_at)
select v.id::uuid, v.user_id::uuid, v.category, v.message, v.status, v.contact_email <> '', v.contact_email,
       v.contact_phone, v.internal_note, v.platform, '1.0.0', 'en',
       now() - v.age, now() - v.age
from (values
  ('00000000-0000-4000-8000-0000000f0001', '00000000-0000-4000-8000-0000000d0001', 'playback',
   'EP 13 won''t play, stuck buffering. Tried on wifi and mobile data, episode 13 of CEO''s Secret Bride just spins. Other episodes play fine.',
   'new', 'viewer.one@example.com', '+919810000210', '', 'ios', interval '6 minutes'),
  ('00000000-0000-4000-8000-0000000f0002', '00000000-0000-4000-8000-0000000d0002', 'bug',
   'Coins deducted, episode still locked. I unlocked episode 5 of Midnight Witness but it asks me to pay again.',
   'open', 'viewer.two@example.com', '+919700000884', 'Asked finance to check the coin ledger.', 'android', interval '2 hours'),
  ('00000000-0000-4000-8000-0000000f0003', '00000000-0000-4000-8000-0000000d0003', 'other',
   'Can''t sign in after number change. My new number isn''t recognised on the sign-in screen.',
   'open', 'viewer.three@example.com', '+919900000017', '', 'web', interval '1 day'),
  ('00000000-0000-4000-8000-0000000f0004', '00000000-0000-4000-8000-0000000d0001', 'bug',
   'Refund request, duplicate charge. I was charged twice for the same coin pack on the same day.',
   'resolved', 'viewer.one@example.com', '+919810000210', 'Duplicate confirmed and refunded.', 'ios', interval '2 days'),
  ('00000000-0000-4000-8000-0000000f0005', '00000000-0000-4000-8000-0000000d0002', 'bug',
   'App crashes on Monsoon Hearts EP 4. It closes right after the intro plays, every time.',
   'resolved', 'viewer.four@example.com', '+919600000552', 'Fixed in 1.0.1.', 'android', interval '3 days'),
  ('00000000-0000-4000-8000-0000000f0006', '00000000-0000-4000-8000-0000000d0003', 'suggestion',
   'Please add more Tamil romance series. The current list has very few and I finish them quickly.',
   'resolved', 'viewer.five@example.com', null, '', 'web', interval '5 days'),
  ('00000000-0000-4000-8000-0000000f0007', '00000000-0000-4000-8000-0000000d0001', 'content',
   'Wrong subtitle language on EP 2. Subtitles show Hindi when I selected Tamil in the settings.',
   'resolved', 'viewer.six@example.com', '+918800000123', '', 'ios', interval '6 days'),
  ('00000000-0000-4000-8000-0000000f0008', '00000000-0000-4000-8000-0000000d0002', 'content',
   'Poster looks blurry on the home screen. The Kolkata Files poster is low quality on my phone.',
   'resolved', '', null, '', 'android', interval '8 days')
) as v(id, user_id, category, message, status, contact_email, contact_phone, internal_note, platform, age);

commit;
