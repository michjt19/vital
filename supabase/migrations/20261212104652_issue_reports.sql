-- Phase 3.4 "Report an issue" + content under-review flags.
-- Reports: any signed-in user may insert their own; nobody but admins can read or change them (Soldiers never see
-- report status). client_id makes offline re-sends idempotent. Admin UI never selects user_id (pseudonymous queue).
create table if not exists public.issue_reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id   text not null check (length(client_id) between 8 and 64),
  ict_id      text check (length(ict_id) <= 64),
  step_id     text check (length(step_id) <= 64),
  question_id text check (length(question_id) <= 64),
  note        text check (length(note) <= 500),
  status      text not null default 'open' check (status in ('open', 'under_review', 'resolved')),
  created_at  timestamptz not null default now(),
  unique (user_id, client_id)
);
create index if not exists issue_reports_status on public.issue_reports (status, created_at desc);
alter table public.issue_reports enable row level security;
create policy "users submit own reports" on public.issue_reports
  for insert to authenticated with check ((select auth.uid()) = user_id and status = 'open');
create policy "admins read reports" on public.issue_reports for select to authenticated using (private.is_admin());
create policy "admins update reports" on public.issue_reports for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "admins delete reports" on public.issue_reports for delete to authenticated using (private.is_admin());

-- Under-review flags: server-side so an admin can flag content without a code release. Readable by any signed-in user.
create table if not exists public.content_flags (
  ict_id       text primary key check (length(ict_id) <= 64),
  under_review boolean not null default false,
  updated_by   uuid references auth.users (id) default auth.uid(),
  updated_at   timestamptz not null default now()
);
create index if not exists content_flags_updated_by on public.content_flags (updated_by);
alter table public.content_flags enable row level security;
create policy "signed-in users read flags" on public.content_flags for select to authenticated using (true);
create policy "admins insert flags" on public.content_flags for insert to authenticated with check (private.is_admin());
create policy "admins update flags" on public.content_flags for update to authenticated using (private.is_admin()) with check (private.is_admin());
