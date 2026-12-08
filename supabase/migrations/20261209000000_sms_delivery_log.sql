-- Phone sign-in, backend part 1: the SMS delivery log and the send limits.
-- Written by the `send-sms` Edge Function (service role) only. Admins may read; nobody else can.
--
-- Privacy:
--   * The OTP code is never stored or logged (the hook receives it; this table has no column for it).
--   * The number is stored masked (display) and as a keyed hash (limits). The hash key is the function
--     secret SMS_HASH_PEPPER, so a leaked table cannot be reversed by trying all Indian numbers.
--   * `user_id` cascades: deleting an account deletes its log rows (account deletion, 6.5).
--   * Rows older than 30 days are purged (retention), see the end of this file.

begin;

create table if not exists public.sms_delivery_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid references auth.users (id) on delete cascade,
  phone_hash text not null,
  phone_masked text not null,
  country_code text not null,
  -- reserved: counted against the limits, provider not answered yet
  status text not null default 'reserved' check (status in ('reserved', 'sent', 'failed', 'blocked')),
  provider_message_id text,
  error text check (error is null or char_length(error) <= 200),
  blocked_reason text check (blocked_reason is null or blocked_reason in ('country', 'number_hour', 'number_day', 'global_day'))
);

create index if not exists sms_delivery_log_hash_created_idx on public.sms_delivery_log (phone_hash, created_at desc);
create index if not exists sms_delivery_log_created_idx on public.sms_delivery_log (created_at desc);
create index if not exists sms_delivery_log_user_idx on public.sms_delivery_log (user_id) where user_id is not null;

alter table public.sms_delivery_log enable row level security;
revoke all on public.sms_delivery_log from anon, authenticated;
grant select on public.sms_delivery_log to authenticated;
drop policy if exists sms_delivery_log_select_admin on public.sms_delivery_log;
create policy sms_delivery_log_select_admin on public.sms_delivery_log
  for select to authenticated using ((select public.is_admin()));

-- Takes one send slot, or says why not. Everything runs under one lock, so two sends that arrive
-- together cannot both pass the same cap. Blocked attempts are logged but do not count.
create or replace function public.reserve_sms_send(
  p_user_id uuid,
  p_phone_hash text,
  p_phone_masked text,
  p_country_code text,
  p_per_hour integer,
  p_per_day integer,
  p_global_day integer
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('sms_delivery_log'));

  if (select count(*) from public.sms_delivery_log
        where phone_hash = p_phone_hash and status <> 'blocked' and created_at > now() - interval '1 hour') >= p_per_hour then
    v_reason := 'number_hour';
  elsif (select count(*) from public.sms_delivery_log
        where phone_hash = p_phone_hash and status <> 'blocked' and created_at > now() - interval '1 day') >= p_per_day then
    v_reason := 'number_day';
  elsif (select count(*) from public.sms_delivery_log
        where status <> 'blocked' and created_at > now() - interval '1 day') >= p_global_day then
    v_reason := 'global_day';
  end if;

  insert into public.sms_delivery_log (user_id, phone_hash, phone_masked, country_code, status, blocked_reason)
  values (p_user_id, p_phone_hash, p_phone_masked, p_country_code,
          case when v_reason is null then 'reserved' else 'blocked' end, v_reason)
  returning id into v_id;

  return jsonb_build_object('allowed', v_reason is null, 'reason', v_reason, 'id', v_id);
end;
$$;

create or replace function public.finish_sms_send(
  p_id uuid,
  p_status text,
  p_provider_message_id text,
  p_error text
) returns void
language sql
security definer
set search_path = ''
as $$
  update public.sms_delivery_log
     set status = p_status,
         provider_message_id = p_provider_message_id,
         error = left(p_error, 200)
   where id = p_id and status = 'reserved' and p_status in ('sent', 'failed');
$$;

-- A country refusal is logged too (no counting). No number is kept for it beyond the mask.
create or replace function public.log_blocked_sms(
  p_user_id uuid,
  p_phone_hash text,
  p_phone_masked text,
  p_country_code text,
  p_reason text
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.sms_delivery_log (user_id, phone_hash, phone_masked, country_code, status, blocked_reason)
  values (p_user_id, p_phone_hash, p_phone_masked, p_country_code, 'blocked', p_reason);
$$;

create or replace function public.purge_sms_delivery_log() returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.sms_delivery_log where created_at < now() - interval '30 days';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Server only: never callable through /rest/v1/rpc by the app.
revoke execute on function public.reserve_sms_send(uuid, text, text, text, integer, integer, integer) from public, anon, authenticated;
revoke execute on function public.finish_sms_send(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.log_blocked_sms(uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.purge_sms_delivery_log() from public, anon, authenticated;
grant execute on function public.reserve_sms_send(uuid, text, text, text, integer, integer, integer) to service_role;
grant execute on function public.finish_sms_send(uuid, text, text, text) to service_role;
grant execute on function public.log_blocked_sms(uuid, text, text, text, text) to service_role;

-- Retention: daily at 03:15 UTC when pg_cron exists (hosted projects; not in a bare local database).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'purge-sms-delivery-log';
    perform cron.schedule('purge-sms-delivery-log', '15 3 * * *', 'select public.purge_sms_delivery_log()');
  else
    raise notice 'pg_cron is not installed: schedule public.purge_sms_delivery_log() daily by hand.';
  end if;
end
$$;

commit;
