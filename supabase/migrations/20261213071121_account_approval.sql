-- Security hardening (SECURITY_AUDIT.md VITAL-01/VITAL-04, owner decision 2026-12-12):
-- every new account is a pending request that an admin approves inside VITAL before it can read or write any data.
-- Replaces email confirmation as the identity gate (no email is sent). Existing accounts are approved as of this
-- migration so nobody is locked out.
--
-- Mechanism: one RESTRICTIVE policy per data table, ANDed with every existing permissive policy, so an account
-- that is pending or denied gets nothing even where another policy would allow it. Pending users may still create
-- and edit their own profile (the admin needs a name to review). Server time decides; the client only displays.

-- ---------- table ----------
create table public.account_status (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'approved', 'denied')),
  requested_at timestamptz not null default now(),
  reviewed_by  uuid references auth.users (id) on delete set null,
  reviewed_at  timestamptz,
  review_note  text check (review_note is null or length(review_note) <= 500)
);
create index account_status_pending on public.account_status (status, requested_at);
create index account_status_reviewer on public.account_status (reviewed_by);
alter table public.account_status enable row level security;
-- Read own status (to show "awaiting approval") or, for admins, everyone's. No write policies: writes go through
-- the SECURITY DEFINER functions below only.
create policy "read own status, admins read all" on public.account_status for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());
revoke all on public.account_status from anon, authenticated;
grant select on public.account_status to authenticated;

-- Existing accounts: approved (grandfathered). Admins are always approved.
insert into public.account_status (user_id, status, reviewed_at, review_note)
select u.id, 'approved', now(), 'existing account when approval was introduced' from auth.users u
on conflict (user_id) do nothing;

-- ---------- helper ----------
create or replace function private.is_approved() returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.account_status where user_id = (select auth.uid()) and status = 'approved');
$$;
revoke all on function private.is_approved() from public, anon;
grant execute on function private.is_approved() to authenticated;

-- ---------- new users start pending (and get an empty profile row, as before) ----------
create or replace function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  insert into public.account_status (user_id, status) values (new.id, 'pending') on conflict (user_id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------- restrictive gate on every data table (profiles and account_status excepted, see above) ----------
do $$
declare t text;
begin
  foreach t in array array['training_events','org_units','user_roles','role_requests','training_plans','plan_tasks',
                           'plan_attendees','section_settings','issue_reports','content_flags','validation_entries',
                           'training_lanes'] loop
    execute format('create policy "approved accounts only" on public.%I as restrictive for all to authenticated
                    using (private.is_approved()) with check (private.is_approved())', t);
  end loop;
end $$;
-- Profiles: others' profiles are visible only to approved callers (trainers/admins); own row always.
create policy "approved accounts only (others' profiles)" on public.profiles as restrictive for select to authenticated
  using (id = (select auth.uid()) or private.is_approved());

-- SECURITY DEFINER readers bypass RLS, so they check approval themselves.
create or replace function private.metric_section_ids(p_unit uuid default null) returns setof uuid
  language sql stable security definer set search_path = '' as $$
  with recursive roots as (
    select unit_id as id from public.user_roles
      where user_id = (select auth.uid()) and role in ('leadership', 'trainer') and unit_id is not null
  ), tree as (
    select o.id from public.org_units o where o.id in (select id from roots)
    union select o.id from public.org_units o join tree t on o.parent_id = t.id
  ), sub as (
    select o.id from public.org_units o where o.id = p_unit
    union select o.id from public.org_units o join sub s on o.parent_id = s.id
  )
  select o.id from public.org_units o
  where private.is_approved()
    and o.kind = 'section'
    and (private.is_admin() or o.id in (select id from tree))
    and (p_unit is null or o.id in (select id from sub));
$$;

-- ---------- admin functions ----------
-- Account list for the admin queue, including the sign-in email (not readable through the API otherwise).
create or replace function public.admin_list_accounts(p_status text default null)
returns table (user_id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz, status text,
               requested_at timestamptz, reviewed_at timestamptz, full_name text, rank text, mos text, unit text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.is_approved() and private.is_admin()) then raise exception 'admin role required' using errcode = '42501'; end if;
  if p_status is not null and p_status not in ('pending', 'approved', 'denied') then raise exception 'bad status' using errcode = '22023'; end if;
  return query
    select s.user_id, u.email::text, u.created_at, u.last_sign_in_at, s.status, s.requested_at, s.reviewed_at,
           p.full_name, p.rank, p.mos, p.unit
      from public.account_status s
      join auth.users u on u.id = s.user_id
      left join public.profiles p on p.id = s.user_id
     where p_status is null or s.status = p_status
     order by s.requested_at desc
     limit 500;
end $$;
revoke all on function public.admin_list_accounts(text) from public, anon;
grant execute on function public.admin_list_accounts(text) to authenticated;

-- Approve, deny, or suspend (deny an approved account). An admin cannot change their own status.
create or replace function public.admin_review_account(p_user uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (private.is_approved() and private.is_admin()) then raise exception 'admin role required' using errcode = '42501'; end if;
  if p_user = (select auth.uid()) then raise exception 'you cannot change your own account status' using errcode = '42501'; end if;
  update public.account_status
     set status = case when p_approve then 'approved' else 'denied' end,
         reviewed_by = (select auth.uid()), reviewed_at = now(), review_note = left(p_note, 500)
   where user_id = p_user;
  if not found then raise exception 'account not found' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.admin_review_account(uuid, boolean, text) from public, anon;
grant execute on function public.admin_review_account(uuid, boolean, text) to authenticated;
