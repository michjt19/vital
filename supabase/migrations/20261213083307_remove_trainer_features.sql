-- remove_trainer_features — owner decision 2026-12-13: VITAL is a self-paced platform for Soldiers. Trainer, leadership,
-- section (org unit), training-plan, section-lane, leaderboard and unit-metrics features are removed. Admin stays the only
-- granted role (account approval, issue queue, content flags). Soldiers' own records, validation entries, issue reports,
-- content flags, account status and the append-only audit log are untouched.
-- Data removed was exported first (3 org_units rows; every other removed table was empty; no leaderboard opt-ins).

-- 1. RPCs
drop function public.unit_metrics(integer, uuid);
drop function public.section_leaderboard();
drop function public.save_training_plan(uuid, uuid, text, date, time without time zone, text, integer, text, text[], uuid[]);
drop function public.set_my_section(uuid);
drop function public.review_role_request(uuid, boolean, uuid, text);

-- 2. Policies that let trainers read Soldiers' data or let Soldiers join sections
drop policy "trainers read unit events" on public.training_events;
drop policy "trainers read section validation entries" on public.validation_entries;
drop policy "trainer and admin read profiles" on public.profiles;  -- admins see registration details through admin_list_accounts only
drop policy "read own, unit soldiers (trainer), all (admin)" on public.user_roles;
drop policy "soldier joins own section" on public.user_roles;
drop policy "soldier leaves own section" on public.user_roles;
create policy "read own roles, admins read all" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());

-- 3. Feature tables (their policies, triggers and grants go with them)
drop table public.plan_tasks;
drop table public.plan_attendees;
drop table public.training_plans;
drop table public.training_lanes;
drop table public.section_settings;
drop table public.role_requests;

-- 4. Private helpers used only by the policies and functions above
drop function private.metric_section_ids(uuid);
drop function private.managed_plan_ids();
drop function private.attending_plan_ids();
drop function private.is_section_soldier(uuid, uuid);
drop function private.unit_member_ids();
drop function private.trainer_unit_ids();

-- 5. user_roles: admin only, no unit
delete from public.user_roles where role <> 'admin';
drop index public.user_roles_one_soldier_unit;
alter table public.user_roles drop column unit_id;  -- also drops user_roles_unit and the (user_id, role, unit_id) unique key
alter table public.user_roles add constraint user_roles_user_id_role_key unique (user_id, role);
alter table public.user_roles drop constraint user_roles_role_check;
alter table public.user_roles add constraint user_roles_role_check check (role = 'admin');

-- 6. Org structure (nothing references it any more)
drop table public.org_units;

-- 7. Leaderboard opt-in
alter table public.profiles drop column leaderboard_opt_in;
