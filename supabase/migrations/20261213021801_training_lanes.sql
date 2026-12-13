-- Practice lanes (design: docs/superpowers/specs/2026-12-12-content-free-build-design.md §3).
-- A unit-built lane = an ordered set of existing ICT ids run back to back in evaluation mode on one clock.
-- It is NOT an official Medic Table; official Tables load later as data (source 'official') in the app.
-- Trainers (and admins) manage their sections' lanes; Soldiers read their own section's lanes.
-- Lane results are ordinary synced events (lane.started / lane.completed / lane.abandoned) in training_events.
create table if not exists public.training_lanes (
  id             uuid primary key default gen_random_uuid(),
  unit_id        uuid not null references public.org_units (id) on delete cascade,
  title          text not null check (length(trim(title)) between 1 and 120),
  tasks          text[] not null check (cardinality(tasks) between 1 and 8),
  time_limit_sec int check (time_limit_sec is null or time_limit_sec between 60 and 7200),
  randomize      boolean not null default false,
  notes          text check (notes is null or length(notes) <= 1000),
  created_by     uuid references auth.users (id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists training_lanes_unit on public.training_lanes (unit_id);
create index if not exists training_lanes_creator on public.training_lanes (created_by);
alter table public.training_lanes enable row level security;

create policy "lanes readable by section trainers, admins and members" on public.training_lanes
  for select to authenticated using (
    private.is_admin()
    or unit_id in (select private.trainer_unit_ids())
    or exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role = 'soldier' and r.unit_id = training_lanes.unit_id)
  );
create policy "trainers add their sections' lanes" on public.training_lanes
  for insert to authenticated with check (private.is_admin() or unit_id in (select private.trainer_unit_ids()));
create policy "trainers edit their sections' lanes" on public.training_lanes
  for update to authenticated using (private.is_admin() or unit_id in (select private.trainer_unit_ids()))
  with check (private.is_admin() or unit_id in (select private.trainer_unit_ids()));
create policy "trainers delete their sections' lanes" on public.training_lanes
  for delete to authenticated using (private.is_admin() or unit_id in (select private.trainer_unit_ids()));

-- The creator never changes after insert (same rule as training plans).
create trigger training_lanes_keep_creator before update on public.training_lanes
  for each row execute function private.keep_plan_creator();
