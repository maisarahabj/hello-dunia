-- Only completion status is stored here; questionnaire answers stay in Google Forms.
-- Existing SELECT RLS and role protections remain unchanged.
alter table public.profiles
  add column if not exists feedback_submitted boolean not null default false;
comment on column public.profiles.feedback_submitted is
  'Server-confirmed Google Forms feedback completion; never contains questionnaire answers.';
revoke update (feedback_submitted) on public.profiles from anon, authenticated;
notify pgrst, 'reload schema';
