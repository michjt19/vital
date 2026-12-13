-- Phase 2.1 — roles and org structure (spec: docs/superpowers/specs/2026-12-11-vital-platform-roadmap.md §2.1).
-- Deviation from the spec SQL, on purpose: role checks go through SECURITY DEFINER helpers in a
-- non-exposed `private` schema. A user_roles policy that queries user_roles directly recurses
-- infinitely under RLS ("infinite recursion detected in policy").

create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------- tables ----------
create table public.org_units (
  id         uuid primary key default gen_random_uuid(),
  parent_id  uuid references public.org_units on delete restrict,
  name       text not null check (length(trim(name)) between 1 and 80),
  kind       text not null check (kind in ('mtf','unit','section')),
  created_at timestamptz not null default now()
);

create table public.user_roles (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users on delete cascade not null,
  role       text not null check (role in ('soldier','trainer','leadership','admin')),
  unit_id    uuid references public.org_units on delete cascade,
  granted_by uuid references auth.users on delete set null,
  granted_at timestamptz not null default now(),
  audit_note text,
  unique nulls not distinct (user_id, role, unit_id)
);
-- A Soldier belongs to exactly one section.
create unique index user_roles_one_soldier_unit on public.user_roles (user_id) where role = 'soldier';
create index user_roles_unit on public.user_roles (unit_id, role);

create table public.role_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users on delete cascade not null,
  role        text not null check (role in ('trainer','leadership')),  -- admin is never self-requested; bootstrap by SQL
  unit_id     uuid references public.org_units on delete set null,
  status      text not null default 'pending' check (status in ('pending','approved','denied')),
  reviewed_by uuid references auth.users on delete set null,
  reviewed_at timestamptz,
  note        text check (note is null or length(note) <= 500),
  created_at  timestamptz not null default now()
);
-- One open request per user per role.
create unique index role_requests_one_pending on public.role_requests (user_id, role) where status = 'pending';

-- ---------- helpers (bypass RLS; not reachable through the REST API) ----------
create or replace function private.is_admin() returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin');
$$;

create or replace function private.trainer_unit_ids() returns setof uuid
  language sql stable security definer set search_path = '' as $$
  select unit_id from public.user_roles
  where user_id = (select auth.uid()) and role = 'trainer' and unit_id is not null;
$$;

create or replace function private.unit_member_ids() returns setof uuid
  language sql stable security definer set search_path = '' as $$
  select r.user_id from public.user_roles r
  where r.role = 'soldier' and r.unit_id in (select private.trainer_unit_ids());
$$;

revoke all on function private.is_admin(), private.trainer_unit_ids(), private.unit_member_ids() from public, anon;
grant execute on function private.is_admin(), private.trainer_unit_ids(), private.unit_member_ids() to authenticated;

-- ---------- RLS ----------
alter table public.org_units enable row level security;
create policy "signed-in users read units" on public.org_units for select to authenticated using (true);
create policy "admin manages units" on public.org_units for all to authenticated
  using (private.is_admin()) with check (private.is_admin());

alter table public.user_roles enable row level security;
create policy "read own, unit soldiers (trainer), all (admin)" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin()
         or (role = 'soldier' and unit_id in (select private.trainer_unit_ids())));
-- Soldiers self-assign section membership only; every other role is granted by an admin.
create policy "soldier joins own section" on public.user_roles for insert to authenticated
  with check (user_id = (select auth.uid()) and role = 'soldier' and unit_id is not null and granted_by is null);
create policy "soldier leaves own section" on public.user_roles for delete to authenticated
  using (user_id = (select auth.uid()) and role = 'soldier');
create policy "admin manages roles" on public.user_roles for all to authenticated
  using (private.is_admin()) with check (private.is_admin());

alter table public.role_requests enable row level security;
create policy "users see own requests" on public.role_requests for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());
create policy "users create own requests" on public.role_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending' and reviewed_by is null and reviewed_at is null);
create policy "admin reviews requests" on public.role_requests for update to authenticated
  using (private.is_admin()) with check (private.is_admin());

-- Trainers see the profiles of Soldiers in their sections; admins see all (for the role queue).
create policy "trainer and admin read profiles" on public.profiles for select to authenticated
  using (private.is_admin() or id in (select private.unit_member_ids()));
