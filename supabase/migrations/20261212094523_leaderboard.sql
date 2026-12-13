-- Phase 3.3 section leaderboard (opt-in, privacy-first).
-- Two switches must both be on: the Soldier's own opt-in (profiles.leaderboard_opt_in) and the section's
-- trainer setting (section_settings.leaderboard). Soldiers cannot read each other's events, so ranking happens in
-- public.section_leaderboard(), which returns only rank + "First L." + an is-me flag: never counts, MOS or unit.
-- Shown only when at least 4 opted-in Soldiers are in the section, and only to Soldiers who opted in themselves.

alter table public.profiles add column if not exists leaderboard_opt_in boolean not null default false;

create table if not exists public.section_settings (
  unit_id     uuid primary key references public.org_units (id) on delete cascade,
  leaderboard boolean not null default false,
  updated_by  uuid references auth.users (id) default auth.uid(),
  updated_at  timestamptz not null default now()
);
create index if not exists section_settings_updated_by on public.section_settings (updated_by);
alter table public.section_settings enable row level security;

create policy "section settings readable by its trainers, admins and members" on public.section_settings
  for select to authenticated using (
    private.is_admin()
    or unit_id in (select private.trainer_unit_ids())
    or exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role = 'soldier' and r.unit_id = section_settings.unit_id)
  );
create policy "trainers and admins set their section" on public.section_settings
  for insert to authenticated with check (private.is_admin() or unit_id in (select private.trainer_unit_ids()));
create policy "trainers and admins change their section" on public.section_settings
  for update to authenticated using (private.is_admin() or unit_id in (select private.trainer_unit_ids()))
  with check (private.is_admin() or unit_id in (select private.trainer_unit_ids()));

create or replace function public.section_leaderboard()
returns table (pos int, label text, me boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  v_unit uuid;
  v_n int;
  -- "This month" = calendar month in UTC (training_events.ts is epoch ms).
  v_from bigint := (extract(epoch from date_trunc('month', now() at time zone 'utc') at time zone 'utc') * 1000)::bigint;
begin
  if v_me is null then return; end if;
  select r.unit_id into v_unit from public.user_roles r where r.user_id = v_me and r.role = 'soldier' and r.unit_id is not null;
  if v_unit is null then return; end if;
  if not coalesce((select s.leaderboard from public.section_settings s where s.unit_id = v_unit), false) then return; end if;
  if not coalesce((select p.leaderboard_opt_in from public.profiles p where p.id = v_me), false) then return; end if;
  select count(*) into v_n from public.user_roles r join public.profiles p on p.id = r.user_id
    where r.role = 'soldier' and r.unit_id = v_unit and p.leaderboard_opt_in;
  if v_n < 4 then return; end if;
  return query
  with m as (
    select r.user_id, regexp_split_to_array(btrim(coalesce(p.full_name, '')), '\s+') as t
    from public.user_roles r join public.profiles p on p.id = r.user_id
    where r.role = 'soldier' and r.unit_id = v_unit and p.leaderboard_opt_in
  ), s as (
    select m.user_id, m.t,
      count(distinct e.ict_id) filter (where e.event_type = 'ict.completed') as done,
      count(*) filter (where e.event_type = 'run.completed' and e.payload->>'mode' = 'evaluation' and e.payload->>'go' = 'true') as go,
      count(*) filter (where e.event_type = 'run.completed' and e.payload->>'mode' = 'evaluation') as ev
    from m left join public.training_events e on e.user_id = m.user_id and e.ts >= v_from
    group by m.user_id, m.t
  )
  select (rank() over (order by s.done desc, case when s.ev > 0 then s.go::numeric / s.ev else 0 end desc))::int,
    case when s.t[1] = '' then 'Soldier'
         when array_length(s.t, 1) >= 2 then s.t[1] || ' ' || upper(left(s.t[array_length(s.t, 1)], 1)) || '.'
         else upper(left(s.t[1], 1)) || '.' end,
    s.user_id = v_me
  from s order by 1, 2;
end $$;
revoke all on function public.section_leaderboard() from public, anon;
grant execute on function public.section_leaderboard() to authenticated;
