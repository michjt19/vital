-- Replies to reports (Sam, 2026-12-29: approved from the clickable sample). An admin can answer a report inside VITAL; the
-- Soldier who sent it reads the reply under My reports and can answer a question. Replaces "nobody but admins can read
-- reports" (20261212104652): a Soldier now reads their own reports, their status and the messages under them. The admin
-- still never sees who sent a report in VITAL (the app never selects user_id).
--
-- status: open, under_review, question (an admin asked something) = still open. fixed, no_change = closed with a reply.
--         resolved = closed without a reply (what "Resolve" always meant). "They answered" is not stored: it is
--         status question whose newest message is the Soldier's.
-- Audit log: a reply changes the report's status, so audit_issue_reports_change records who did it and when, as before.
-- Message text is NOT copied to the audit log (issue_messages has no audit trigger), so it is gone when the account is.
-- Apply this BEFORE the app that uses it goes live. The app that is live today keeps working with it.

-- 1. Reports: accessibility marker and the new statuses.
alter table public.issue_reports add column accessibility boolean not null default false;
alter table public.issue_reports drop constraint issue_reports_status_check;
alter table public.issue_reports add constraint issue_reports_status_check
  check (status in ('open', 'under_review', 'question', 'fixed', 'no_change', 'resolved'));
-- An accessibility problem always gets a reply before it is closed.
alter table public.issue_reports add constraint issue_reports_accessibility_reply
  check (not (accessibility and status = 'resolved'));

create policy "users read own reports" on public.issue_reports for select to authenticated using ((select auth.uid()) = user_id);

-- A direct update may only change the status, only to one that needs no reply, and only while nobody has replied: an admin
-- screen left open on a second device cannot close a question or reopen a closed report. Replies go through admin_reply_issue().
revoke update on public.issue_reports from authenticated;
grant update (status) on public.issue_reports to authenticated;
alter policy "admins update reports" on public.issue_reports
  using (private.is_admin() and status in ('open', 'under_review')) with check (private.is_admin() and status in ('open', 'under_review', 'resolved'));

-- 2. Messages under a report. No author column: by_admin is all either side sees, and the audit log has the admin's ID.
create table public.issue_messages (
  id         bigint generated always as identity primary key,
  report_id  uuid not null references public.issue_reports (id) on delete cascade,
  by_admin   boolean not null,
  body       text not null check (length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  read_at    timestamptz                                        -- when the Soldier opened an admin's message
);
create index issue_messages_report on public.issue_messages (report_id, id);
alter table public.issue_messages enable row level security;
revoke all on public.issue_messages from public, anon, authenticated;
grant select on public.issue_messages to authenticated;         -- no write grant: the functions below are the only way in
create policy "own report or admin" on public.issue_messages for select to authenticated
  using (private.is_admin() or exists (select 1 from public.issue_reports r where r.id = report_id and r.user_id = (select auth.uid())));
create policy "approved accounts only" on public.issue_messages as restrictive for all to authenticated
  using (private.is_approved()) with check (private.is_approved());

-- 3. Admin reply: the message and the new status are saved together or not at all.
create function public.admin_reply_issue(p_report uuid, p_kind text, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_status text;
  v_body text := btrim(coalesce(p_body, ''), E' \t\r\n');
begin
  if not (private.is_approved() and private.is_admin()) then raise exception 'admin role required' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('question', 'fixed', 'no_change') then raise exception 'unknown kind of reply' using errcode = '22023'; end if;
  if length(v_body) not between 1 and 500 then raise exception 'A reply is 1 to 500 characters.' using errcode = '22023'; end if;
  select status into v_status from public.issue_reports where id = p_report for update;
  if not found then raise exception 'This report no longer exists.' using errcode = 'P0002'; end if;
  if v_status in ('fixed', 'no_change', 'resolved') then raise exception 'This report is already closed.' using errcode = '55000'; end if;
  insert into public.issue_messages (report_id, by_admin, body) values (p_report, true, v_body);
  update public.issue_reports set status = p_kind where id = p_report;
end $$;
revoke all on function public.admin_reply_issue(uuid, text, text) from public, anon;
grant execute on function public.admin_reply_issue(uuid, text, text) to authenticated;

-- 4. The Soldier's answer: own report only, once per question.
create function public.answer_issue(p_report uuid, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_status text;
  v_body text := btrim(coalesce(p_body, ''), E' \t\r\n');
begin
  if v_uid is null or not private.is_approved() then raise exception 'approved account required' using errcode = '42501'; end if;
  if length(v_body) not between 1 and 500 then raise exception 'An answer is 1 to 500 characters.' using errcode = '22023'; end if;
  select status into v_status from public.issue_reports where id = p_report and user_id = v_uid for update;
  if not found then raise exception 'This report no longer exists.' using errcode = 'P0002'; end if;
  if v_status <> 'question' or not coalesce((select m.by_admin from public.issue_messages m where m.report_id = p_report order by m.id desc limit 1), false) then
    raise exception 'There is no question to answer on this report.' using errcode = '55000';
  end if;
  insert into public.issue_messages (report_id, by_admin, body) values (p_report, false, v_body);
end $$;
revoke all on function public.answer_issue(uuid, text) from public, anon;
grant execute on function public.answer_issue(uuid, text) to authenticated;

-- 5. Mark the caller's replies as read, up to the newest one that was on their screen.
create function public.read_issue_replies(p_through bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not private.is_approved() then raise exception 'approved account required' using errcode = '42501'; end if;
  update public.issue_messages m set read_at = now() from public.issue_reports r
    where r.id = m.report_id and r.user_id = v_uid and m.by_admin and m.read_at is null and m.id <= p_through;
end $$;
revoke all on function public.read_issue_replies(bigint) from public, anon;
grant execute on function public.read_issue_replies(bigint) to authenticated;
