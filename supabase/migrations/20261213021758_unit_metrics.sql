-- Fellowship measures for leaders (design: docs/superpowers/specs/2026-12-12-content-free-build-design.md §2).
-- public.unit_metrics() returns monthly aggregates only — never a user id, name or per-Soldier row — for the
-- sections in the caller's scope: trainer → their sections; leadership → every section under their granted unit;
-- admin → every section. Months are calendar months in UTC (training_events.ts is epoch ms), as for the leaderboard.
--   active        Soldiers (currently enrolled in a scope section) with ≥1 run.completed or practice.completed
--   eval_runs/go  run.completed in evaluation mode / of those, GO
--   conf_pairs    evaluation runs with a numeric confidence_pre AND a run.confidence (numeric confidence_post) for
--                 that run; conf_sum = Σ(post − pre). Skipped answers are excluded, never counted as zero.
--   plans         plan.built events (trainer devices) for a scope section; plan_sec_median, plans_under_target (≤ 900 s)

-- Sections the caller may see metrics for, optionally narrowed to the subtree of p_unit.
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
  where o.kind = 'section'
    and (private.is_admin() or o.id in (select id from tree))
    and (p_unit is null or o.id in (select id from sub));
$$;
revoke all on function private.metric_section_ids(uuid) from public, anon;
grant execute on function private.metric_section_ids(uuid) to authenticated;

create index if not exists training_events_type_ts on public.training_events (event_type, ts);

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
  select coalesce(array_agg(s), '{}') into v_secs from private.metric_section_ids(p_unit) s;
  if cardinality(v_secs) = 0 then return null; end if;
  select coalesce(array_agg(distinct r.user_id), '{}') into v_sol
    from public.user_roles r where r.role = 'soldier' and r.unit_id = any (v_secs);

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
