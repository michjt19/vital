-- security_rls.sql — RLS / grant assertions for SECURITY_AUDIT.md (VITAL-01, 05, 11, 15, 16) and the trainer-feature removal.
-- Self-contained: creates throwaway users and rows, checks what each role can and cannot do, and ALWAYS rolls
-- back (the last statement raises). Run in the Supabase SQL editor (or psql as postgres) AFTER the 20261213071xxx
-- migrations, the remove_trainer_features migration and 20261230044344_issue_replies are applied. The error message at the end is the report: every line must start with "PASS".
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
  ('c0000000-0000-4000-8000-00000000000c', 'rls-p@test.invalid', 'authenticated', 'authenticated'),
  ('d0000000-0000-4000-8000-00000000000d', 'rls-d@test.invalid', 'authenticated', 'authenticated');
-- A and B = approved Soldiers; P = new sign-up, still pending; D = approved admin.
update public.account_status set status = 'approved' where user_id in ('a0000000-0000-4000-8000-00000000000a', 'b0000000-0000-4000-8000-00000000000b', 'd0000000-0000-4000-8000-00000000000d');
insert into public.user_roles (user_id, role) values ('d0000000-0000-4000-8000-00000000000d', 'admin');
insert into public.training_events (client_uuid, user_id, ict_id, event_type, payload, ts) values
  ('b-1', 'b0000000-0000-4000-8000-00000000000b', 'tq-tfc', 'run.completed', '{"mode":"evaluation","go":true}', 1796804274106);
insert into public.validation_entries (user_id, ict_id, expiration_date) values ('b0000000-0000-4000-8000-00000000000b', 'tq-tfc', current_date + 30);

-- ---------- new sign-ups start pending (VITAL-01 replacement) ----------
select pg_temp.expect('new user is pending', (select status from public.account_status where user_id = 'c0000000-0000-4000-8000-00000000000c'), 'pending');
select pg_temp.expect('pending: reads own status', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$select 1 from public.account_status where status = 'pending'$$), 'ok:1');
select pg_temp.expect('pending: can edit own profile', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$update public.profiles set full_name = 'Pending P' where id = 'c0000000-0000-4000-8000-00000000000c'$$), 'ok:1');
select pg_temp.expect('pending: cannot add events', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$insert into public.training_events (client_uuid, ict_id, event_type, payload, ts) values ('p-1','tq-tfc','run.started','{}',1796804274106)$$), 'err:42501');
select pg_temp.expect('non-admin: cannot list accounts', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select * from public.admin_list_accounts(null)$$), 'err:42501');
select pg_temp.expect('non-admin: cannot approve', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select public.admin_review_account('c0000000-0000-4000-8000-00000000000c', true, null)$$), 'err:42501');
select pg_temp.expect('nobody writes account_status directly', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$update public.account_status set status = 'approved' where user_id = 'c0000000-0000-4000-8000-00000000000c'$$), 'err:42501');

-- ---------- profiles (VITAL-16) ----------
select pg_temp.expect('A cannot read B profile', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select 1 from public.profiles where id = 'b0000000-0000-4000-8000-00000000000b'$$), 'ok:0');
select pg_temp.expect('admin cannot read B profile directly (RPC only)', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$select 1 from public.profiles where id = 'b0000000-0000-4000-8000-00000000000b'$$), 'ok:0');
select pg_temp.expect('B cannot read A profile', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$select 1 from public.profiles where id = 'a0000000-0000-4000-8000-00000000000a'$$), 'ok:0');
select pg_temp.expect('B cannot update A profile', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$update public.profiles set full_name = 'x' where id = 'a0000000-0000-4000-8000-00000000000a'$$), 'ok:0');
select pg_temp.expect('B cannot change own created_at', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$update public.profiles set created_at = now() where id = 'b0000000-0000-4000-8000-00000000000b'$$), 'err:42501');
select pg_temp.expect('B profile upsert still works', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.profiles (id, full_name) values ('b0000000-0000-4000-8000-00000000000b','B Soldier') on conflict (id) do update set id = excluded.id, full_name = excluded.full_name$$), 'ok:1');

-- ---------- roles: admin is the only role; no self-escalation ----------
select pg_temp.expect('B cannot grant self admin', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.user_roles (user_id, role) values ('b0000000-0000-4000-8000-00000000000b','admin')$$), 'err:42501');
select pg_temp.expect('admin cannot grant a trainer role (removed)', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$insert into public.user_roles (user_id, role) values ('b0000000-0000-4000-8000-00000000000b','trainer')$$), 'err:23514');
select pg_temp.expect('admin can grant admin', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$insert into public.user_roles (user_id, role) values ('a0000000-0000-4000-8000-00000000000a','admin')$$), 'ok:1');
select pg_temp.expect('B reads only own role rows', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$select 1 from public.user_roles$$), 'ok:0');
delete from public.user_roles where user_id = 'a0000000-0000-4000-8000-00000000000a';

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
select pg_temp.expect('A cannot read B events', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select 1 from public.training_events where user_id = 'b0000000-0000-4000-8000-00000000000b'$$), 'ok:0');
select pg_temp.expect('admin cannot read B events', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$select 1 from public.training_events where user_id = 'b0000000-0000-4000-8000-00000000000b'$$), 'ok:0');
select pg_temp.expect('B reads own events', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$select 1 from public.training_events where user_id = 'b0000000-0000-4000-8000-00000000000b'$$), 'ok:%');
select pg_temp.expect('A cannot read B validation entries', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select 1 from public.validation_entries where user_id = 'b0000000-0000-4000-8000-00000000000b'$$), 'ok:0');
select pg_temp.expect('admin cannot read B validation entries', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$select 1 from public.validation_entries where user_id = 'b0000000-0000-4000-8000-00000000000b'$$), 'ok:0');
select pg_temp.expect('pending P reads no events', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$select 1 from public.training_events$$), 'ok:0');

-- ---------- trainer, section, plan, lane, leaderboard and metrics objects are gone ----------
select pg_temp.expect('removed tables absent', (select coalesce(string_agg(t, ','), 'none') from unnest(array['org_units','role_requests','training_plans','plan_tasks','plan_attendees','training_lanes','section_settings']) t where to_regclass('public.' || t) is not null), 'none');
select pg_temp.expect('removed functions absent', (select coalesce(string_agg(p.oid::regprocedure::text, ','), 'none') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where (n.nspname = 'public' and p.proname in ('unit_metrics','section_leaderboard','save_training_plan','set_my_section','review_role_request')) or (n.nspname = 'private' and p.proname in ('trainer_unit_ids','unit_member_ids','managed_plan_ids','attending_plan_ids','is_section_soldier','metric_section_ids'))), 'none');
select pg_temp.expect('removed columns absent', (select coalesce(string_agg(table_name || '.' || column_name, ','), 'none') from information_schema.columns where table_schema = 'public' and ((table_name = 'user_roles' and column_name = 'unit_id') or (table_name = 'profiles' and column_name = 'leaderboard_opt_in'))), 'none');
select pg_temp.expect('no policy mentions trainers or sections', (select coalesce(string_agg(tablename || '.' || policyname, ','), 'none') from pg_policies where schemaname = 'public' and (policyname ~* 'trainer|section|soldier' or coalesce(qual, '') ~* 'trainer|unit_member|org_units')), 'none');

-- ---------- anon has no table access (VITAL-15) ----------
select pg_temp.expect('anon cannot read profiles', pg_temp.as_user(null, $$select 1 from public.profiles$$), 'err:42501');
select pg_temp.expect('anon cannot read events', pg_temp.as_user(null, $$select 1 from public.training_events$$), 'err:42501');

-- ---------- audit log is append-only and not reachable (VITAL-11) ----------
select pg_temp.expect('audit rows written', (select case when count(*) >= 3 then 'yes' else 'no' end from audit.audit_log where target_user in ('a0000000-0000-4000-8000-00000000000a','b0000000-0000-4000-8000-00000000000b','c0000000-0000-4000-8000-00000000000c')), 'yes');
select pg_temp.expect('users cannot read audit', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select 1 from audit.audit_log$$), 'err:42501');
do $$ begin
  begin update audit.audit_log set action = 'x'; insert into t_result (name, ok, info) values ('owner cannot update audit', false, 'update succeeded');
  exception when others then insert into t_result (name, ok, info) values ('owner cannot update audit', sqlstate = '42501', sqlstate); end;
  begin delete from audit.audit_log; insert into t_result (name, ok, info) values ('owner cannot delete audit', false, 'delete succeeded');
  exception when others then insert into t_result (name, ok, info) values ('owner cannot delete audit', sqlstate = '42501', sqlstate); end;
end $$;

-- ---------- replies to reports (20261230044344_issue_replies) ----------
insert into public.issue_reports (id, user_id, client_id, ict_id, note, accessibility) values
  ('e0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-00000000000b', 'rls-rep-b1', 'gi-0239', 'rls note b1', false),
  ('e0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-00000000000a', 'rls-rep-a1', 'gi-0239', 'rls note a1', false),
  ('e0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-00000000000b', 'rls-rep-b2', null, 'rls note b2', true);
select pg_temp.expect('B reads only own reports', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$select 1 from public.issue_reports$$), 'ok:2');
select pg_temp.expect('A cannot read B reports', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select 1 from public.issue_reports where user_id = 'b0000000-0000-4000-8000-00000000000b'$$), 'ok:0');
select pg_temp.expect('pending P reads no reports', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$select 1 from public.issue_reports$$), 'ok:0');
select pg_temp.expect('anon cannot read reports', pg_temp.as_user(null, $$select 1 from public.issue_reports$$), 'err:42501');
select pg_temp.expect('B cannot change own report status', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$update public.issue_reports set status = 'fixed' where id = 'e0000000-0000-4000-8000-000000000001'$$), 'ok:0');
select pg_temp.expect('B cannot change own report text', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$update public.issue_reports set note = 'x' where id = 'e0000000-0000-4000-8000-000000000001'$$), 'err:42501');
select pg_temp.expect('B sends an accessibility report', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.issue_reports (client_id, note, accessibility) values ('rls-rep-b3', 'rls note b3', true)$$), 'ok:1');
select pg_temp.expect('B sends a report the way the app did before', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.issue_reports (client_id, ict_id, step_id, question_id, note) values ('rls-rep-b4', 'gi-0239', null, null, null)$$), 'ok:1');
select pg_temp.expect('B cannot send a report as A', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.issue_reports (user_id, client_id) values ('a0000000-0000-4000-8000-00000000000a', 'rls-rep-x1')$$), 'err:42501');
select pg_temp.expect('B cannot send a report already closed', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.issue_reports (client_id, status) values ('rls-rep-x2', 'fixed')$$), 'err:42501');
select pg_temp.expect('admin cannot change report text', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$update public.issue_reports set note = 'x' where id = 'e0000000-0000-4000-8000-000000000001'$$), 'err:42501');
select pg_temp.expect('admin cannot mark fixed without a reply', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$update public.issue_reports set status = 'fixed' where id = 'e0000000-0000-4000-8000-000000000001'$$), 'err:42501');
select pg_temp.expect('admin can mark under review', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$update public.issue_reports set status = 'under_review' where id = 'e0000000-0000-4000-8000-000000000001'$$), 'ok:1');
select pg_temp.expect('admin cannot close an accessibility report without a reply', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$update public.issue_reports set status = 'resolved' where id = 'e0000000-0000-4000-8000-000000000003'$$), 'err:23514');
select pg_temp.expect('admin can close a task report without a reply', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$update public.issue_reports set status = 'resolved' where id = 'e0000000-0000-4000-8000-000000000002'$$), 'ok:1');
select pg_temp.expect('B cannot reply as an admin', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$select public.admin_reply_issue('e0000000-0000-4000-8000-000000000001', 'fixed', 'x')$$), 'err:42501');
select pg_temp.expect('pending P cannot reply', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$select public.admin_reply_issue('e0000000-0000-4000-8000-000000000001', 'fixed', 'x')$$), 'err:42501');
select pg_temp.expect('anon cannot reply', pg_temp.as_user(null, $$select public.admin_reply_issue('e0000000-0000-4000-8000-000000000001', 'fixed', 'x')$$), 'err:42501');
select pg_temp.expect('B cannot answer before a question', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$select public.answer_issue('e0000000-0000-4000-8000-000000000001', 'x')$$), 'err:55000');
select pg_temp.expect('admin: an empty reply is refused', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$select public.admin_reply_issue('e0000000-0000-4000-8000-000000000001', 'question', '  ')$$), 'err:22023');
select pg_temp.expect('admin: a reply over 500 characters is refused', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$select public.admin_reply_issue('e0000000-0000-4000-8000-000000000001', 'question', repeat('x', 501))$$), 'err:22023');
select pg_temp.expect('admin: an unknown kind is refused', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$select public.admin_reply_issue('e0000000-0000-4000-8000-000000000001', 'resolved', 'x')$$), 'err:22023');
select pg_temp.expect('admin asks a question', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$select public.admin_reply_issue('e0000000-0000-4000-8000-000000000001', 'question', 'rls question')$$), 'ok:1');
select pg_temp.expect('the question sets the status', (select status from public.issue_reports where id = 'e0000000-0000-4000-8000-000000000001'), 'question');
select pg_temp.expect('admin cannot close a question without a reply', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$update public.issue_reports set status = 'resolved' where id = 'e0000000-0000-4000-8000-000000000001'$$), 'ok:0');
select pg_temp.expect('B reads the question', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$select 1 from public.issue_messages$$), 'ok:1');
select pg_temp.expect('A cannot read messages on B report', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select 1 from public.issue_messages$$), 'ok:0');
select pg_temp.expect('pending P reads no messages', pg_temp.as_user('c0000000-0000-4000-8000-00000000000c', $$select 1 from public.issue_messages$$), 'ok:0');
select pg_temp.expect('anon cannot read messages', pg_temp.as_user(null, $$select 1 from public.issue_messages$$), 'err:42501');
select pg_temp.expect('B cannot add a message directly', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$insert into public.issue_messages (report_id, by_admin, body) values ('e0000000-0000-4000-8000-000000000001', true, 'x')$$), 'err:42501');
select pg_temp.expect('admin cannot add or change a message directly', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$update public.issue_messages set body = 'x'$$), 'err:42501');
select pg_temp.expect('A reading replies does not mark B replies', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select public.read_issue_replies(9223372036854775807)$$), 'ok:1');
select pg_temp.expect('B reply still unread', (select count(*)::text from public.issue_messages where report_id = 'e0000000-0000-4000-8000-000000000001' and read_at is null), '1');
select pg_temp.expect('B marks own replies read', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$select public.read_issue_replies(9223372036854775807)$$), 'ok:1');
select pg_temp.expect('B reply is read', (select count(*)::text from public.issue_messages where report_id = 'e0000000-0000-4000-8000-000000000001' and read_at is null), '0');
select pg_temp.expect('A cannot answer B report', pg_temp.as_user('a0000000-0000-4000-8000-00000000000a', $$select public.answer_issue('e0000000-0000-4000-8000-000000000001', 'x')$$), 'err:P0002');
select pg_temp.expect('B answers', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$select public.answer_issue('e0000000-0000-4000-8000-000000000001', 'rls answer')$$), 'ok:1');
select pg_temp.expect('B cannot answer twice', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$select public.answer_issue('e0000000-0000-4000-8000-000000000001', 'x')$$), 'err:55000');
select pg_temp.expect('admin marks it fixed', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$select public.admin_reply_issue('e0000000-0000-4000-8000-000000000001', 'fixed', 'rls fixed')$$), 'ok:1');
select pg_temp.expect('a closed report takes no more replies', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$select public.admin_reply_issue('e0000000-0000-4000-8000-000000000001', 'question', 'x')$$), 'err:55000');
select pg_temp.expect('admin cannot reopen a closed report', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$update public.issue_reports set status = 'open' where id = 'e0000000-0000-4000-8000-000000000001'$$), 'ok:0');
select pg_temp.expect('admin replies to the accessibility report', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$select public.admin_reply_issue('e0000000-0000-4000-8000-000000000003', 'no_change', 'rls no change')$$), 'ok:1');
select pg_temp.expect('each reply is logged with the admin who sent it', (select count(*)::text from audit.audit_log where action = 'issue_reports.update' and target_id in ('e0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000003') and actor = 'd0000000-0000-4000-8000-00000000000d'), '4');
select pg_temp.expect('no message text in the log', (select count(*)::text from audit.audit_log where detail::text ~ 'rls (question|answer|fixed|no change)'), '0');

-- ---------- self-service account deletion (20261221101208_delete_account) ----------
insert into public.issue_reports (user_id, client_id, ict_id, note) values ('b0000000-0000-4000-8000-00000000000b', 'b-issue-1', 'tq-tfc', 'test');
select pg_temp.expect('admin sets a content flag', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$insert into public.content_flags (ict_id, under_review) values ('rls-test-flag', true)$$), 'ok:1');
-- Make D the only admin for this test. Real admins are set aside inside this transaction, which always rolls back.
delete from public.user_roles where role = 'admin' and user_id <> 'd0000000-0000-4000-8000-00000000000d';
select pg_temp.expect('anon cannot delete an account', pg_temp.as_user(null, $$select public.delete_my_account()$$), 'err:42501');
select pg_temp.expect('only admin cannot delete self', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$select public.delete_my_account()$$), 'err:42501');
select pg_temp.expect('only admin still exists', (select count(*)::text from auth.users where id = 'd0000000-0000-4000-8000-00000000000d'), '1');
select pg_temp.expect('B deletes own account', pg_temp.as_user('b0000000-0000-4000-8000-00000000000b', $$select public.delete_my_account()$$), 'ok:1');
select pg_temp.expect('B: every row gone', (select (
    (select count(*) from auth.users where id = 'b0000000-0000-4000-8000-00000000000b')
  + (select count(*) from public.profiles where id = 'b0000000-0000-4000-8000-00000000000b')
  + (select count(*) from public.account_status where user_id = 'b0000000-0000-4000-8000-00000000000b')
  + (select count(*) from public.training_events where user_id = 'b0000000-0000-4000-8000-00000000000b')
  + (select count(*) from public.validation_entries where user_id = 'b0000000-0000-4000-8000-00000000000b')
  + (select count(*) from public.issue_reports where user_id = 'b0000000-0000-4000-8000-00000000000b')
  + (select count(*) from public.issue_messages where body like 'rls %'))::text), '0');
select pg_temp.expect('B deletion audited, no name or email', (select count(*)::text from audit.audit_log where action = 'account.delete_self' and actor = 'b0000000-0000-4000-8000-00000000000b' and target_user = 'b0000000-0000-4000-8000-00000000000b' and detail = '{}'::jsonb), '1');
select pg_temp.expect('B cascade logged without row images', (select count(*)::text from audit.audit_log where target_user = 'b0000000-0000-4000-8000-00000000000b' and action like '%.delete' and detail <> '{"via":"account.delete_self"}'::jsonb), '0');
select pg_temp.expect('B report text not copied to the log', (select count(*)::text from audit.audit_log where detail::text like '%b-issue-1%'), '0');
select pg_temp.expect('B cascade deletes are logged', (select case when count(*) >= 2 then 'yes' else 'no' end from audit.audit_log where target_user = 'b0000000-0000-4000-8000-00000000000b' and action in ('account_status.delete', 'issue_reports.delete')), 'yes');
select pg_temp.expect('other accounts untouched', (select count(*)::text from public.profiles where id = 'a0000000-0000-4000-8000-00000000000a'), '1');
insert into public.user_roles (user_id, role) values ('a0000000-0000-4000-8000-00000000000a', 'admin');
select pg_temp.expect('admin who set a flag can delete self once another admin exists', pg_temp.as_user('d0000000-0000-4000-8000-00000000000d', $$select public.delete_my_account()$$), 'ok:1');
select pg_temp.expect('flag kept, setter forgotten', (select under_review::text || ',' || coalesce(updated_by::text, 'null') from public.content_flags where ict_id = 'rls-test-flag'), 'true,null');

-- ---------- report and roll back ----------
do $$ begin
  raise exception E'RLS REPORT (rolled back)\n%', (select string_agg((case when ok then 'PASS ' else 'FAIL ' end) || name || ' — ' || info, E'\n' order by n) from t_result);
end $$;
