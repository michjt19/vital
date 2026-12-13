-- Security hardening (SECURITY_AUDIT.md VITAL-05, VITAL-06, VITAL-18): server training records are append-only,
-- bounded in size and rate, and leadership metrics count plan timings only from people who manage that section.
-- Design notes:
--  * One rejected row fails a whole sync batch (500 rows), so limits are generous and the client pre-filters the
--    same rules (src/sync.js sendable()). Event types use a format check, not an allow-list, so an old device log with
--    a retired type can never block sync.
--  * A far-future client timestamp is clamped to server time (not rejected) for the same reason: a device with a
--    wrong clock must still sync. created_at is always server time.

-- ---------- append-only ----------
drop policy "users own events" on public.training_events;
create policy "users read own events" on public.training_events for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "users add own events" on public.training_events for insert to authenticated
  with check ((select auth.uid()) = user_id);
revoke update, delete on public.training_events from authenticated;
alter table public.training_events alter column user_id set default auth.uid();

-- ---------- shape and size ----------
alter table public.training_events
  add constraint training_events_type_format check (event_type ~ '^[a-z][a-z0-9_.-]{0,47}$') not valid,
  add constraint training_events_ict_len check (length(ict_id) <= 64) not valid,
  add constraint training_events_uuid_len check (length(client_uuid) between 1 and 80) not valid,
  add constraint training_events_payload_size check (octet_length(payload::text) <= 16384) not valid,
  add constraint training_events_payload_object check (jsonb_typeof(payload) = 'object') not valid,
  add constraint training_events_ts_floor check (ts >= 1577836800000) not valid;   -- 2020-01-01
alter table public.training_events validate constraint training_events_type_format;
alter table public.training_events validate constraint training_events_ict_len;
alter table public.training_events validate constraint training_events_uuid_len;
alter table public.training_events validate constraint training_events_payload_size;
alter table public.training_events validate constraint training_events_payload_object;
alter table public.training_events validate constraint training_events_ts_floor;
alter table public.training_events validate constraint training_events_numeric_fields;

-- ---------- server time wins ----------
create or replace function private.events_server_time() returns trigger language plpgsql set search_path = '' as $$
declare v_now bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  new.created_at := now();
  if new.ts > v_now + 86400000 then new.ts := v_now; end if;   -- > 1 day in the future: clamp
  return new;
end $$;
create trigger training_events_server_time before insert on public.training_events
  for each row execute function private.events_server_time();

-- ---------- rate cap: 5,000 rows per user per rolling 24 h ----------
create or replace function private.events_rate_cap() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from (select distinct user_id from new_rows) u
             where (select count(*) from public.training_events e
                    where e.user_id = u.user_id and e.created_at > now() - interval '24 hours') > 5000) then
    raise exception 'daily training record limit reached; try again tomorrow' using errcode = '54000';
  end if;
  return null;
end $$;
create trigger training_events_rate_cap after insert on public.training_events
  referencing new table as new_rows for each statement execute function private.events_rate_cap();
revoke all on function private.events_server_time(), private.events_rate_cap() from public, anon, authenticated;

-- ---------- leaderboard: approved callers only (otherwise unchanged) ----------
create or replace function public.section_leaderboard()
returns table (pos int, label text, me boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  v_unit uuid;
  v_n int;
  v_from bigint := (extract(epoch from date_trunc('month', now() at time zone 'utc') at time zone 'utc') * 1000)::bigint;
begin
  if v_me is null or not private.is_approved() then return; end if;
  select r.unit_id into v_unit from public.user_roles r where r.user_id = v_me and r.role = 'soldier' and r.unit_id is not null;
  if v_unit is null then return; end if;
  if not coalesce((select s.leaderboard from public.section_settings s where s.unit_id = v_unit), false) then return; end if;
  if not coalesce((select p.leaderboard_opt_in from public.profiles p where p.id = v_me), false) then return; end if;
  -- Only approved accounts are ranked or counted toward the 4-Soldier minimum.
  select count(*) into v_n from public.user_roles r join public.profiles p on p.id = r.user_id
    join public.account_status a on a.user_id = r.user_id and a.status = 'approved'
    where r.role = 'soldier' and r.unit_id = v_unit and p.leaderboard_opt_in;
  if v_n < 4 then return; end if;
  return query
  with m as (
    select r.user_id, regexp_split_to_array(btrim(coalesce(p.full_name, '')), '\s+') as t
    from public.user_roles r join public.profiles p on p.id = r.user_id
    join public.account_status a on a.user_id = r.user_id and a.status = 'approved'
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

-- ---------- unit_metrics: plan timings only from that section's trainers or an admin (VITAL-06) ----------
create or replace function public.unit_metrics(p_months int default 6, p_unit uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_n int := least(greatest(coalesce(p_months, 6), 1), 24);
  v_secs uuid[];
  v_sol uuid[];
  v_m0 timestamp := date_trunc('month', now() at time zone 'utc') - make_interval(months => v_n - 1);
  v_lo bigint := (extract(epoch from (v_m0 at time zone 'utc')) * 1000)::bigint;
  v_out jsonb;
begin
  if (select auth.uid()) is null then return null; end if;
  select coalesce(array_agg(s), '{}') into v_secs from private.metric_section_ids(p_unit) s;  -- empty unless approved
  if cardinality(v_secs) = 0 then return null; end if;
  select coalesce(array_agg(distinct r.user_id), '{}') into v_sol
    from public.user_roles r join public.account_status a on a.user_id = r.user_id and a.status = 'approved'
   where r.role = 'soldier' and r.unit_id = any (v_secs);

  with m as (
    select to_char(g, 'YYYY-MM') as mon from generate_series(v_m0, date_trunc('month', now() at time zone 'utc'), interval '1 month') g
  ), ev as (
    select e.user_id, e.event_type, e.payload, e.client_uuid, e.ts,
           to_char(to_timestamp(e.ts / 1000.0) at time zone 'utc', 'YYYY-MM') as mon
      from public.training_events e
     where e.user_id = any (v_sol) and e.ts >= v_lo
       and e.event_type in ('run.completed', 'practice.completed', 'run.confidence')
  ), cp as (
    select r.mon, c.post - (r.payload->>'confidence_pre')::numeric as d
      from ev r
      cross join lateral (
        select (x.payload->>'confidence_post')::numeric as post from ev x
         where x.user_id = r.user_id and x.event_type = 'run.confidence' and x.payload->>'run' = r.client_uuid
           and jsonb_typeof(x.payload->'confidence_post') = 'number'
         order by x.ts desc limit 1) c
     where r.event_type = 'run.completed' and r.payload->>'mode' = 'evaluation'
       and jsonb_typeof(r.payload->'confidence_pre') = 'number'
  ), pl as (
    select to_char(to_timestamp(e.ts / 1000.0) at time zone 'utc', 'YYYY-MM') as mon, (e.payload->>'sec')::numeric as sec
      from public.training_events e
     where e.event_type = 'plan.built' and e.ts >= v_lo
       and jsonb_typeof(e.payload->'sec') = 'number' and (e.payload->>'unit') = any (v_secs::text[])
       and exists (select 1 from public.user_roles r
                    where r.user_id = e.user_id
                      and (r.role = 'admin' or (r.role = 'trainer' and r.unit_id::text = e.payload->>'unit')))
  ), rows as (
    select m.mon as month,
      (select count(distinct ev.user_id) from ev where ev.mon = m.mon and ev.event_type in ('run.completed', 'practice.completed'))::int as active,
      (select count(*) from ev where ev.mon = m.mon and ev.event_type = 'run.completed' and ev.payload->>'mode' = 'evaluation')::int as eval_runs,
      (select count(*) from ev where ev.mon = m.mon and ev.event_type = 'run.completed' and ev.payload->>'mode' = 'evaluation' and ev.payload->>'go' = 'true')::int as eval_go,
      (select count(*) from cp where cp.mon = m.mon)::int as conf_pairs,
      (select coalesce(sum(cp.d), 0) from cp where cp.mon = m.mon) as conf_sum,
      (select count(*) from pl where pl.mon = m.mon)::int as plans,
      (select percentile_cont(0.5) within group (order by pl.sec) from pl where pl.mon = m.mon) as plan_sec_median,
      (select count(*) from pl where pl.mon = m.mon and pl.sec <= 900)::int as plans_under_target
    from m
  )
  select jsonb_build_object('enrolled', cardinality(v_sol), 'sections', cardinality(v_secs),
           'months', coalesce((select jsonb_agg(to_jsonb(rows) order by rows.month) from rows), '[]'::jsonb))
    into v_out;
  return v_out;
end $$;
revoke all on function public.unit_metrics(int, uuid) from public, anon;
grant execute on function public.unit_metrics(int, uuid) to authenticated;
