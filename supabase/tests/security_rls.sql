-- security_rls.sql — RLS / grant assertions for SECURITY_AUDIT.md (VITAL-01, 05, 06, 11, 15, 16).
-- Self-contained: creates throwaway users, units and rows, checks what each role can and cannot do, and ALWAYS rolls
-- back (the last statement raises). Run in the Supabase SQL editor (or psql as postgres) AFTER the 20261213071xxx
-- migrations are applied. The error message at the end is the report: every line must start with "PASS".
begin;

create temp table t_result (n serial, name text, ok boolean, info text) on commit drop;

-- Run SQL as a signed-in user (uid) or as anon (uid null). Returns 'ok:<rows>' or 'err:<sqlstate>'.
create function pg_temp.as_user(p_uid uuid, p_sql text) returns text language plpgsql as $$
declare v_n bigint; v_out text;
begin
  perform set_config('request.jwt.claims',
    case when p_uid is null then '{"role":"anon"}' else json_build_object('sub', p_uid, 'role', 'authenticated')::text end, true);
  perform set_config('role', case when p_uid is null then 'anon' else 'authenticated' end, true);
  begin
    if p_sql ~* '^\s*select' then execute 'select count(*) from (' || p_sql || ') q' into v_n;
    else execute p_sql; get diagnostics v_n = row_count; end if;
    v_out := 'ok:' || v_n;
  exception when others then v_out := 'err:' || sqlstate;
  end;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
  return v_out;
end $$;
create function pg_temp.expect(p_name text, p_got text, p_want text) returns void language sql as $$
  insert into t_result (name, ok, info) values (p_name, p_got like p_want, 'got ' || p_got || ', want ' || p_want);
$$;

-- ---------- fixtures ----------
insert into auth.users (id, email, aud, role) values
  ('a0000000-0000-4000-8000-00000000000a', 'rls-a@test.invalid', 'authenticated', 'authenticated'),
  ('b0000000-0000-4000-8000-00000000000b', 'rls-b@test.invalid', 'authenticated', 'authenticated'),
  ('c0000000-0000-4000-8000-00000000000c', 'rls-p@test.invalid', 'authenticated', 'authenticated');
-- A = approved trainer of section S; B = approved Soldier in S; P = new sign-up, still pending.
update public.account_status set status = 'approved' where user_id in ('a0000000-0000-4000-8000-00000000000a', 'b0000000-0000-4000-8000-00000000000b');
insert into public.org_units (id, parent_id, name, kind) values
  ('d0000000-0000-4000-8000-000000000001', null, 'RLS MTF', 'mtf'),
  ('d0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'RLS Unit', 'unit'),
  ('d0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000002', 'RLS Section', 'section');
insert into public.user_roles (user_id, role, unit_id) values
  ('a0000000-0000-4000-8000-00000000000a', 'trainer', 'd0000000-0000-4000-8000-000000000003'),
  ('b0000000-0000-4000-8000-00000000000b', 'soldier', 'd0000000-0000-4000-8000-000000000003');
insert into public.training_events (client_uuid, user_id, ict_id, event_type, payload, ts) values
  ('b-1', 'b0000000-0000-4000-8000-00000000000b', 'tq-tfc', 'run.completed', '{"mode":"evaluation","go":true}', 1796804274106);

-- ---------- new sign-ups start pending (VITAL-01 replacement) ----------
select pg_temp.expect('new user is pending', (select status from public.account_status where user_id = 'c0000000-0000-4000-8000-00000000000c'), 'pending');
select pg_temp.expect('pending: reads own status', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$select 1 from public.account_status where status = 'pending'$$), 'ok:1');
select pg_temp.expect('pending: can edit own profile', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$update public.profiles set full_name = 'Pending P' where id = 'c0000000-0000-4000-8000-00000000000c'$$), 'ok:1');
select pg_temp.expect('pending: cannot read units', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$select 1 from public.org_units$$), 'ok:0');
select pg_temp.expect('pending: cannot add events', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$insert into public.training_events (client_uuid, ict_id, event_type, payload, ts) values ('p-1','tq-tfc','run.started','{}',1796804274106)$$), 'err:42501');
select pg_temp.expect('pending: cannot join a section', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$select public.set_my_section('d0000000-0000-4000-8000-000000000003')$$), 'err:%');
select pg_temp.expect('pending: cannot request a role', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$insert into public.role_requests (user_id, role) values ('c0000000-0000-4000-8000-00000000000c','trainer')$$), 'err:42501');
select pg_temp.expect('pending: no metrics', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$select 1 where public.unit_metrics(6, null) is not null$$), 'ok:0');
select pg_temp.expect('non-admin: cannot list accounts', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select * from public.admin_list_accounts(null)$$), 'err:42501');
select pg_temp.expect('non-admin: cannot approve', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select public.admin_review_account('c0000000-0000-4000-8000-00000000000c', true, null)$$), 'err:42501');
select pg_temp.expect('nobody writes account_status directly', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$update public.account_status set status = 'approved' where user_id = 'c0000000-0000-4000-8000-00000000000c'$$), 'err:42501');

-- ---------- profiles (VITAL-16) ----------
select pg_temp.expect('A cannot read B profile? (trainer of B: can)', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select 1 from public.profiles where id = 'b0000000-0000-4000-8000-00000000000b'$$), 'ok:1');
select pg_temp.expect('B cannot read A profile', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$select 1 from public.profiles where id = 'a0000000-0000-4000-8000-00000000000a'$$), 'ok:0');
select pg_temp.expect('B cannot update A profile', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$update public.profiles set full_name = 'x' where id = 'a0000000-0000-4000-8000-00000000000a'$$), 'ok:0');
select pg_temp.expect('B cannot change own created_at', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$update public.profiles set created_at = now() where id = 'b0000000-0000-4000-8000-00000000000b'$$), 'err:42501');
select pg_temp.expect('B profile upsert still works', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.profiles (id, full_name) values ('b0000000-0000-4000-8000-00000000000b','B Soldier') on conflict (id) do update set id = excluded.id, full_name = excluded.full_name$$), 'ok:1');

-- ---------- roles: no self-escalation ----------
select pg_temp.expect('B cannot grant self trainer', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.user_roles (user_id, role, unit_id) values ('b0000000-0000-4000-8000-00000000000b','trainer','d0000000-0000-4000-8000-000000000003')$$), 'err:42501');
select pg_temp.expect('B cannot grant self admin', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.user_roles (user_id, role) values ('b0000000-0000-4000-8000-00000000000b','admin')$$), 'err:42501');
select pg_temp.expect('B cannot upgrade own soldier row', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$update public.user_roles set role = 'admin' where user_id = 'b0000000-0000-4000-8000-00000000000b'$$), 'ok:0');

-- ---------- events append-only and bounded (VITAL-05) ----------
select pg_temp.expect('B adds own event', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.training_events (client_uuid, ict_id, event_type, payload, ts) values ('b-2','tq-tfc','run.started','{}',1796804274106)$$), 'ok:1');
select pg_temp.expect('B cannot update own event', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$update public.training_events set payload = '{"go":true}' where user_id = 'b0000000-0000-4000-8000-00000000000b'$$), 'err:42501');
select pg_temp.expect('B cannot delete own event', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$delete from public.training_events where user_id = 'b0000000-0000-4000-8000-00000000000b'$$), 'err:42501');
select pg_temp.expect('B cannot add event as A', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.training_events (client_uuid, user_id, ict_id, event_type, payload, ts) values ('b-3','a0000000-0000-4000-8000-00000000000a','tq-tfc','run.started','{}',1796804274106)$$), 'err:42501');
select pg_temp.expect('oversized payload rejected', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.training_events (client_uuid, ict_id, event_type, payload, ts) values ('b-4','tq-tfc','run.started', jsonb_build_object('x', repeat('a', 20000)), 1796804274106)$$), 'err:23514');
select pg_temp.expect('bad event type rejected', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.training_events (client_uuid, ict_id, event_type, payload, ts) values ('b-5','tq-tfc','<script>','{}',1796804274106)$$), 'err:23514');
select pg_temp.expect('dup client_uuid ignored (sync replay)', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.training_events (client_uuid, ict_id, event_type, payload, ts) values ('b-2','tq-tfc','run.started','{}',1796804274106) on conflict (user_id, client_uuid) do nothing$$), 'ok:0');
select pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.training_events (client_uuid, ict_id, event_type, payload, ts) values ('b-6','tq-tfc','run.started','{}', 4102444800000)$$);
select pg_temp.expect('future ts clamped to server time', (select case when ts < (extract(epoch from now())*1000)::bigint + 60000 then 'clamped' else 'not' end from public.training_events where client_uuid = 'b-6'), 'clamped');
select pg_temp.expect('trainer A reads B events', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select 1 from public.training_events where user_id = 'b0000000-0000-4000-8000-00000000000b'$$), 'ok:%');
select pg_temp.expect('pending P reads no events', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$select 1 from public.training_events$$), 'ok:0');

-- ---------- metrics: plan.built only from the section's trainer (VITAL-06) ----------
select pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', format($$insert into public.training_events (client_uuid, ict_id, event_type, payload, ts) values ('b-plan','','plan.built', '{"unit":"d0000000-0000-4000-8000-000000000003","sec":5}', %s)$$, (extract(epoch from now())*1000)::bigint));
select pg_temp.expect('Soldier plan.built not counted', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select 1 where (public.unit_metrics(1, null)->'months'->-1->>'plans')::int = 0$$), 'ok:1');
select pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', format($$insert into public.training_events (client_uuid, ict_id, event_type, payload, ts) values ('a-plan','','plan.built', '{"unit":"d0000000-0000-4000-8000-000000000003","sec":5}', %s)$$, (extract(epoch from now())*1000)::bigint));
select pg_temp.expect('trainer plan.built counted', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select 1 where (public.unit_metrics(1, null)->'months'->-1->>'plans')::int = 1$$), 'ok:1');

-- ---------- anon has no table access (VITAL-15) ----------
select pg_temp.expect('anon cannot read profiles', pg_temp.as_user(null, $$select 1 from public.profiles$$), 'err:42501');
select pg_temp.expect('anon cannot read events', pg_temp.as_user(null, $$select 1 from public.training_events$$), 'err:42501');
select pg_temp.expect('anon cannot call metrics', pg_temp.as_user(null, $$select 1 where public.unit_metrics(6, null) is not null$$), 'err:42501');  -- WHERE forces the call (a bare STABLE call in a counted subquery can be skipped)

-- ---------- audit log is append-only and not reachable (VITAL-11) ----------
select pg_temp.expect('audit rows written', (select case when count(*) >= 3 then 'yes' else 'no' end from audit.audit_log where target_user in ('a0000000-0000-4000-8000-00000000000a','b0000000-0000-4000-8000-00000000000b','c0000000-0000-4000-8000-00000000000c')), 'yes');
select pg_temp.expect('users cannot read audit', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select 1 from audit.audit_log$$), 'err:42501');
do $$ begin
  begin update audit.audit_log set action = 'x'; insert into t_result (name, ok, info) values ('owner cannot update audit', false, 'update succeeded');
  exception when others then insert into t_result (name, ok, info) values ('owner cannot update audit', sqlstate = '42501', sqlstate); end;
  begin delete from audit.audit_log; insert into t_result (name, ok, info) values ('owner cannot delete audit', false, 'delete succeeded');
  exception when others then insert into t_result (name, ok, info) values ('owner cannot delete audit', sqlstate = '42501', sqlstate); end;
end $$;

-- ---------- report and roll back ----------
do $$ begin
  raise exception E'RLS REPORT (rolled back)\n%', (select string_agg((case when ok then 'PASS ' else 'FAIL ' end) || name || ' — ' || info, E'\n' order by n) from t_result);
end $$;
