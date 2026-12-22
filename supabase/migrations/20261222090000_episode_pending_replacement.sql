-- APPLIED to staging (OnStar-Staging) on 2026-12-22 as migration version 20261222093344 "episode_pending_replacement", with this exact SQL.
-- Production: check before assuming it is applied there; if not, apply via the Supabase SQL editor, then deploy stream-webhook and admin-uploads (see the order below). Whether those functions are deployed on staging was not checked.
-- (This file keeps its original number; the applied version differs.)
--
-- W15: replacing a ready video must never lose the old one, even when the admin closes the tab mid-upload.
-- The admin-uploads ticket now parks the NEW Stream uid in episodes.pending_stream_uid and leaves stream_uid /
-- video_status / duration_seconds / thumbnail_url alone. The stream-webhook swaps pending into stream_uid when
-- Stream reports it ready (and just clears pending on a failure). An abandoned pending upload is cleared by
-- the existing 10-minute sweep after the same 2 hours, without ever touching the live video.
--
-- Order:  1) run this file in the Supabase SQL editor
--         2) deploy stream-webhook  (verify_jwt = false, as today)
--         3) deploy admin-uploads
--         4) deploy the admin app
--   Backward compatible: the columns are nullable and unused by the currently deployed functions, so step 1 alone
--   changes nothing. The new functions also detect a missing column and fall back to the old behaviour, so a
--   function deployed before this migration keeps working (without the protection) rather than failing.
-- Rollback: deploy the previous function versions first, then
--   alter table public.episodes drop column if exists pending_stream_uid, drop column if exists pending_upload_started_at;
--   and re-run the fail_stuck_uploads() body from 20261105132414_admin_series_editor.sql.
--   (Dropping the columns discards any in-flight replacement; the live video is unaffected.)
--
-- No RLS/grant change is needed: episodes already has RLS; the new columns inherit the table's policies and
-- column grants are table-wide. Only the service role (edge functions) writes them.

alter table public.episodes add column if not exists pending_stream_uid text;
alter table public.episodes add column if not exists pending_upload_started_at timestamptz;

comment on column public.episodes.pending_stream_uid is
  'Stream uid of a replacement video still uploading/processing. stream_uid (the live video) is untouched until the stream-webhook swaps this in on ready. Cleared on failure or after 2 hours.';
comment on column public.episodes.pending_upload_started_at is
  'When the replacement ticket was issued; a pending upload older than 2 hours is abandoned and cleared by fail_stuck_uploads().';

-- A late webhook looks rows up by pending uid.
create index if not exists episodes_pending_stream_uid_idx on public.episodes (pending_stream_uid) where pending_stream_uid is not null;

-- Same sweep, now also dropping abandoned replacements (live video, status and stream_uid never change here).
create or replace function public.fail_stuck_uploads()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_pending integer;
begin
  update public.episodes
     set video_status = 'failed',
         error_reason = 'The upload did not finish within 2 hours. Upload the video again.'
   where video_status = 'uploading'
     and upload_started_at is not null
     and upload_started_at < now() - interval '2 hours';
  get diagnostics v_count = row_count;

  update public.episodes
     set pending_stream_uid = null,
         pending_upload_started_at = null,
         error_reason = 'The replacement upload did not finish within 2 hours. The current video is still live.'
   where pending_stream_uid is not null
     and (pending_upload_started_at is null or pending_upload_started_at < now() - interval '2 hours');
  get diagnostics v_pending = row_count;

  return v_count + v_pending;
end;
$$;
revoke all on function public.fail_stuck_uploads() from public, anon, authenticated;
grant execute on function public.fail_stuck_uploads() to service_role;
