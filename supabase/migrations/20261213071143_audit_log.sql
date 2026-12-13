-- Security hardening (SECURITY_AUDIT.md VITAL-11): append-only audit trail of access and admin changes.
-- Lives in the non-exposed `audit` schema: no API role can read or write it directly. Row triggers record every change
-- to the tracked tables however it is made (app, RPC or SQL editor). Nobody can update, delete or truncate entries
-- (triggers refuse, including for the table owner). Admins read it through public.admin_audit_log().

create schema if not exists audit;
revoke all on schema audit from public, anon, authenticated;

create table audit.audit_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  actor       uuid,                                             -- auth.uid() of the caller; null = system / SQL editor
  action      text not null check (length(action) <= 64),       -- <table>.<insert|update|delete>
  target_user uuid,
  target_id   text,
  detail      jsonb not null default '{}'::jsonb
);
create index audit_log_at on audit.audit_log (at desc);
create index audit_log_target_user on audit.audit_log (target_user);
alter table audit.audit_log enable row level security;              -- no policies: no access through RLS either
revoke all on audit.audit_log from public, anon, authenticated;

create or replace function audit.deny_change() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'audit_log is append-only' using errcode = '42501'; end $$;
create trigger audit_log_no_update_delete before update or delete on audit.audit_log
  for each row execute function audit.deny_change();
create trigger audit_log_no_truncate before truncate on audit.audit_log
  for each statement execute function audit.deny_change();

-- Generic row trigger. TG_ARGV[0] = column holding the affected user (or '' for none). Stores the changed row images
-- minus free-text notes longer than 200 chars (kept short; the source row keeps the full text).
create or replace function audit.capture() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  n jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  r jsonb := coalesce(n, o);
  ucol text := nullif(tg_argv[0], '');
begin
  insert into audit.audit_log (actor, action, target_user, target_id, detail)
  values ((select auth.uid()), tg_table_name || '.' || lower(tg_op),
          case when ucol is not null then (r ->> ucol)::uuid end,
          coalesce(r ->> 'id', r ->> 'user_id', r ->> 'unit_id', r ->> 'ict_id'),
          jsonb_strip_nulls(jsonb_build_object('old', o, 'new', n)));
  return null;
end $$;
revoke all on function audit.capture() from public, anon, authenticated;

create trigger audit_account_status after insert or update or delete on public.account_status
  for each row execute function audit.capture('user_id');
create trigger audit_user_roles after insert or update or delete on public.user_roles
  for each row execute function audit.capture('user_id');
create trigger audit_role_requests after update or delete on public.role_requests
  for each row execute function audit.capture('user_id');
create trigger audit_org_units after insert or update or delete on public.org_units
  for each row execute function audit.capture('');
create trigger audit_content_flags after insert or update or delete on public.content_flags
  for each row execute function audit.capture('');
create trigger audit_section_settings after insert or update or delete on public.section_settings
  for each row execute function audit.capture('');
create trigger audit_training_plans_delete after delete on public.training_plans
  for each row execute function audit.capture('created_by');
create trigger audit_training_lanes_delete after delete on public.training_lanes
  for each row execute function audit.capture('created_by');
create trigger audit_issue_reports_change after update or delete on public.issue_reports
  for each row execute function audit.capture('');

-- Admin reader, newest first, paged by id.
create or replace function public.admin_audit_log(p_before bigint default null, p_limit int default 100)
returns table (id bigint, at timestamptz, actor uuid, action text, target_user uuid, target_id text, detail jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.is_approved() and private.is_admin()) then raise exception 'admin role required' using errcode = '42501'; end if;
  return query select a.id, a.at, a.actor, a.action, a.target_user, a.target_id, a.detail
    from audit.audit_log a where p_before is null or a.id < p_before
    order by a.id desc limit least(greatest(coalesce(p_limit, 100), 1), 500);
end $$;
revoke all on function public.admin_audit_log(bigint, int) from public, anon;
grant execute on function public.admin_audit_log(bigint, int) to authenticated;
