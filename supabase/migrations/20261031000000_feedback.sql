-- Feature 6.4 Feedback: one row per message sent from Profile → Feedback.
-- Independent of the 1.5 / 6.2 / 6.3 scripts (it doesn't touch `profiles`). Safe to run more than once.
--
-- Users may only ADD rows (6.4-I): no select / update / delete for them. The app inserts without
-- `.select()` and makes the id itself, so a retry of the same message is recognised (6.4 Q6).
-- Admins read the table in the Dashboard (and later the admin "Support tickets" screen). A Database
-- Webhook (set up by hand, report §8) sends each new row to the `feedback-notify` Edge Function → Slack.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  -- Set by the server from the caller's token; deleted with the account (6.4 Q5).
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  category text not null,
  message text not null,
  contact_ok boolean not null default false,
  -- Snapshot of the address we may reply to; '' when the user didn't allow it (6.4 Q4).
  contact_email text not null default '',
  app_version text not null default '',
  platform text not null default '',
  os_version text not null default '',
  app_language text not null default ''
);

create index if not exists feedback_user_created_idx on public.feedback (user_id, created_at desc);
create index if not exists feedback_created_idx on public.feedback (created_at desc);

do $$
begin
  -- Topics (6.4-C). Same keys as FEEDBACK_CATEGORIES in src/constants/feedback.ts.
  if not exists (
    select 1 from pg_constraint where conname = 'feedback_category_check' and conrelid = 'public.feedback'::regclass
  ) then
    alter table public.feedback
      add constraint feedback_category_check
      check (category in ('bug', 'playback', 'content', 'suggestion', 'other'));
  end if;

  -- Message (6.4-E): trimmed, 10–1000 characters. `char_length` counts code points, as the app does
  -- (6.4 Q2), so the two always agree.
  if not exists (
    select 1 from pg_constraint where conname = 'feedback_message_check' and conrelid = 'public.feedback'::regclass
  ) then
    alter table public.feedback
      add constraint feedback_message_check
      check (
        message = btrim(message, E' \t\r\n')
        and char_length(message) between 10 and 1000
      );
  end if;

  -- Reply address (6.4-F): '' when not allowed; otherwise lowercase, valid, at most 254 characters
  -- (same rule as profiles_contact_email_check and EMAIL_PATTERN in the app).
  if not exists (
    select 1 from pg_constraint where conname = 'feedback_contact_email_check' and conrelid = 'public.feedback'::regclass
  ) then
    alter table public.feedback
      add constraint feedback_contact_email_check
      check (
        (not contact_ok and contact_email = '')
        or (
          contact_ok
          and char_length(contact_email) <= 254
          and contact_email = lower(contact_email)
          and contact_email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'
        )
      );
  end if;

  -- Device details (6.4-G): short text only.
  if not exists (
    select 1 from pg_constraint where conname = 'feedback_short_text_check' and conrelid = 'public.feedback'::regclass
  ) then
    alter table public.feedback
      add constraint feedback_short_text_check
      check (
        char_length(app_version) <= 64
        and char_length(platform) <= 64
        and char_length(os_version) <= 64
        and char_length(app_language) <= 64
      );
  end if;
end
$$;

-- Insert only, and only these columns: `user_id` and `created_at` always come from the server, so
-- nobody can send as someone else or backdate rows past the daily limit.
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant insert (id, category, message, contact_ok, contact_email, app_version, platform, os_version, app_language)
  on public.feedback to authenticated;

-- Signed-in Google users only: guests (anonymous users) can't send (6.4 Q1).
drop policy if exists feedback_insert_own on public.feedback;
create policy feedback_insert_own on public.feedback
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  );

-- At most 10 rows per user in any 24 hours (6.4-J). Security definer, because the user can't read
-- their own rows. The app recognises SQLSTATE PT429 (PostgREST answers HTTP 429) and the message.
create or replace function public.feedback_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- One check at a time per user, so two quick sends can't both slip under the limit.
  perform pg_advisory_xact_lock(hashtext('feedback:' || new.user_id::text));

  -- A retry of a message that already arrived: let the primary key refuse it (the app counts that
  -- as sent), rather than calling it the 11th.
  if exists (select 1 from public.feedback where id = new.id) then
    return new;
  end if;

  if (
    select count(*) from public.feedback
    where user_id = new.user_id and created_at > now() - interval '24 hours'
  ) >= 10 then
    raise exception using
      errcode = 'PT429',
      message = 'feedback_rate_limited',
      hint = 'At most 10 feedback messages in 24 hours.';
  end if;

  return new;
end;
$$;

revoke execute on function public.feedback_rate_limit() from public, anon, authenticated;

drop trigger if exists feedback_rate_limit on public.feedback;
create trigger feedback_rate_limit
  before insert on public.feedback
  for each row execute function public.feedback_rate_limit();
