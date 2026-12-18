-- The app only shows series whose language it knows (buildLiveCatalogue drops the rest), and the
-- admin's language select is the only guard. Fail at write time instead of silently hiding a
-- published series. NOT VALID so existing rows are not re-checked; new writes are still enforced.
alter table public.series
  add constraint series_language_known
  check (
    language is null
    or language in ('hindi', 'english', 'tamil', 'telugu', 'bengali', 'kannada', 'malayalam', 'marathi')
  )
  not valid;
