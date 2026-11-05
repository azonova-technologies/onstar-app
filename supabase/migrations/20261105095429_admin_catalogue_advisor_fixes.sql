-- Advisor fixes after admin_catalogue_v2: index the new FK; wrap auth.*() in feedback_insert_own (initplan).
create index if not exists series_updated_by_idx on public.series (updated_by);

drop policy if exists feedback_insert_own on public.feedback;
create policy feedback_insert_own on public.feedback for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
  );
