-- Phase 2.5 — training plans (scheduled events), their tasks and attendees.
-- Deviations from the spec SQL, on purpose:
--  * The spec let any trainer in any unit manage every plan's tasks and every attendee list. Here a trainer manages
--    only plans for sections where they are a trainer (admins manage all); Soldiers read only plans they attend.
--  * Policies use SECURITY DEFINER helpers so training_plans ↔ plan_attendees policies do not recurse.
--  * Attendees must be Soldiers in the plan's section; ict_id is unique per plan.

create table public.training_plans (
  id           uuid primary key default gen_random_uuid(),
  created_by   uuid references auth.users on delete set null default auth.uid(),
  unit_id      uuid references public.org_units on delete cascade not null,
  title        text not null check (length(trim(title)) between 1 and 120),
  event_date   date not null,
  event_time   time,
  location     text check (location is null or length(location) <= 120),
  duration_min int check (duration_min is null or duration_min between 5 and 1440),
  notes        text check (notes is null or length(notes) <= 1000),
  status       text not null default 'published' check (status in ('draft','published')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index training_plans_unit_date on public.training_plans (unit_id, event_date);

create table public.plan_tasks (
  id      uuid primary key default gen_random_uuid(),
  plan_id uuid references public.training_plans on delete cascade not null,
  ict_id  text not null check (length(ict_id) between 1 and 64),
  unique (plan_id, ict_id)
);

create table public.plan_attendees (
  id      uuid primary key default gen_random_uuid(),
  plan_id uuid references public.training_plans on delete cascade not null,
  user_id uuid references auth.users on delete cascade not null,
  unique (plan_id, user_id)
);
create index plan_attendees_user on public.plan_attendees (user_id);

-- ---------- helpers ----------
create or replace function private.managed_plan_ids() returns setof uuid
  language sql stable security definer set search_path = '' as $$
  select p.id from public.training_plans p
  where private.is_admin() or p.unit_id in (select private.trainer_unit_ids());
$$;
create or replace function private.attending_plan_ids() returns setof uuid
  language sql stable security definer set search_path = '' as $$
  select plan_id from public.plan_attendees where user_id = (select auth.uid());
$$;
-- Soldier membership of a specific section (attendee check).
create or replace function private.is_section_soldier(p_user uuid, p_plan uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles r join public.training_plans p on p.unit_id = r.unit_id
                 where p.id = p_plan and r.user_id = p_user and r.role = 'soldier');
$$;
revoke all on function private.managed_plan_ids(), private.attending_plan_ids(), private.is_section_soldier(uuid, uuid) from public, anon;
grant execute on function private.managed_plan_ids(), private.attending_plan_ids(), private.is_section_soldier(uuid, uuid) to authenticated;

-- ---------- RLS ----------
alter table public.training_plans enable row level security;
create policy "read managed or attended plans" on public.training_plans for select to authenticated
  using (id in (select private.managed_plan_ids()) or id in (select private.attending_plan_ids()));
create policy "trainers create plans for their sections" on public.training_plans for insert to authenticated
  with check (created_by = (select auth.uid()) and (private.is_admin() or unit_id in (select private.trainer_unit_ids())));
create policy "trainers edit their sections' plans" on public.training_plans for update to authenticated
  using (id in (select private.managed_plan_ids()))
  with check (private.is_admin() or unit_id in (select private.trainer_unit_ids()));
create policy "trainers delete their sections' plans" on public.training_plans for delete to authenticated
  using (id in (select private.managed_plan_ids()));

alter table public.plan_tasks enable row level security;
create policy "read tasks of visible plans" on public.plan_tasks for select to authenticated
  using (plan_id in (select private.managed_plan_ids()) or plan_id in (select private.attending_plan_ids()));
create policy "manage tasks of managed plans" on public.plan_tasks for all to authenticated
  using (plan_id in (select private.managed_plan_ids())) with check (plan_id in (select private.managed_plan_ids()));

alter table public.plan_attendees enable row level security;
create policy "read own attendance or managed rosters" on public.plan_attendees for select to authenticated
  using (user_id = (select auth.uid()) or plan_id in (select private.managed_plan_ids()));
create policy "manage rosters of managed plans" on public.plan_attendees for all to authenticated
  using (plan_id in (select private.managed_plan_ids()))
  with check (plan_id in (select private.managed_plan_ids()) and private.is_section_soldier(user_id, plan_id));
