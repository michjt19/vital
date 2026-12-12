-- Phase 2 final-review fixes.
-- 1. set_my_section: change section in one transaction (was delete + insert as two requests).
create or replace function public.set_my_section(p_unit uuid) returns void
  language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.user_roles where user_id = (select auth.uid()) and role = 'soldier';
  if p_unit is not null then
    insert into public.user_roles (user_id, role, unit_id) values ((select auth.uid()), 'soldier', p_unit);
  end if;
end $$;
revoke all on function public.set_my_section(uuid) from public, anon;
grant execute on function public.set_my_section(uuid) to authenticated;

-- 2. Soldier self-join: only a real section, no self-written audit fields.
alter policy "soldier joins own section" on public.user_roles
  with check (user_id = (select auth.uid()) and role = 'soldier' and granted_by is null and audit_note is null
              and granted_at > now() - interval '5 minutes'
              and unit_id in (select id from public.org_units where kind = 'section'));

-- 3. A plan's creator never changes after insert.
create or replace function private.keep_plan_creator() returns trigger
  language plpgsql set search_path = '' as $$
begin new.created_by := old.created_by; return new; end $$;
create trigger training_plans_keep_creator before update on public.training_plans
  for each row execute function private.keep_plan_creator();

-- 4. Attendance grants plan visibility only while the Soldier is still in the plan's section.
create or replace function private.attending_plan_ids() returns setof uuid
  language sql stable security definer set search_path = '' as $$
  select a.plan_id from public.plan_attendees a
  join public.training_plans p on p.id = a.plan_id
  join public.user_roles r on r.user_id = a.user_id and r.role = 'soldier' and r.unit_id = p.unit_id
  where a.user_id = (select auth.uid());
$$;

-- 5. Defence in depth for trainer-facing views: numeric record fields must be numbers, null or absent.
--    (null is allowed: JSON.stringify(NaN) is null, and one rejected row would fail a whole sync batch.)
alter table public.training_events add constraint training_events_numeric_fields check (
  coalesce(jsonb_typeof(payload->'correct'), 'null') in ('number','null') and coalesce(jsonb_typeof(payload->'total'), 'null') in ('number','null')
  and coalesce(jsonb_typeof(payload->'errors'), 'null') in ('number','null') and coalesce(jsonb_typeof(payload->'time'), 'null') in ('number','null')
  and coalesce(jsonb_typeof(payload->'ts'), 'null') in ('number','null')) not valid;

-- 6. Covering indexes for foreign keys (performance advisor).
create index if not exists org_units_parent on public.org_units (parent_id);
create index if not exists role_requests_unit on public.role_requests (unit_id);
create index if not exists role_requests_reviewer on public.role_requests (reviewed_by);
create index if not exists training_plans_creator on public.training_plans (created_by);
create index if not exists user_roles_granter on public.user_roles (granted_by);
