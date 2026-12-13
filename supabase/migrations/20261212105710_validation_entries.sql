-- Phase 3.5 validation tracker. Soldier self-entered ICT validation / expiration dates: REFERENCE ONLY, never part of
-- sim progress or official currency. Soldiers own their rows; trainers read (only) rows of Soldiers in their sections.
create table if not exists public.validation_entries (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ict_id          text not null check (length(ict_id) between 1 and 120),
  validated_date  date,
  expiration_date date,
  note            text check (length(note) <= 300),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists validation_entries_user on public.validation_entries (user_id, expiration_date);
create index if not exists validation_entries_expiry on public.validation_entries (expiration_date);
alter table public.validation_entries enable row level security;

create policy "users own validation entries" on public.validation_entries
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "trainers read section validation entries" on public.validation_entries
  for select to authenticated using (user_id in (select private.unit_member_ids()));
