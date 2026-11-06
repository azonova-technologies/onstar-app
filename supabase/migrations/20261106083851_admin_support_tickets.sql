-- Admin Feature 3: Support tickets are the existing `feedback` rows (Feature 6.4), extended in place.
-- `status` and the admin select / update policies already exist (admin_catalogue_v2). This adds the
-- three things the Support tickets screen needs. Users stay insert-only: the consumer insert grant
-- lists its columns, so they can never set any of these.

begin;

-- Admin-only handoff note ("not visible to the user"). Users have no SELECT on feedback at all.
alter table public.feedback add column if not exists internal_note text not null default '';
alter table public.feedback drop constraint if exists feedback_internal_note_check;
alter table public.feedback add constraint feedback_internal_note_check
  check (char_length(internal_note) <= 2000);

-- Last activity (status or note change); the UPDATED column. Backfilled from created_at.
alter table public.feedback add column if not exists updated_at timestamptz;
update public.feedback set updated_at = created_at where updated_at is null;
alter table public.feedback alter column updated_at set not null;
alter table public.feedback alter column updated_at set default now();

drop trigger if exists feedback_set_updated_at on public.feedback;
create trigger feedback_set_updated_at
  before update on public.feedback
  for each row execute function public.set_updated_at();

-- Phone number, stored as digits with a leading + (E.164, no spaces). The consumer app does not collect
-- a phone yet (mobile + OTP is later), so it is null for real rows; the admin reads it when present.
alter table public.feedback add column if not exists contact_phone text;
alter table public.feedback drop constraint if exists feedback_contact_phone_check;
alter table public.feedback add constraint feedback_contact_phone_check
  check (contact_phone is null or contact_phone ~ '^\+[1-9][0-9]{7,14}$');

create index if not exists feedback_contact_phone_idx on public.feedback (contact_phone) where contact_phone is not null;
create index if not exists feedback_contact_email_idx on public.feedback (contact_email) where contact_email <> '';

-- Admins may change the note (they could already change `status`). Not the message or anything else.
grant update (internal_note) on public.feedback to authenticated;

commit;
