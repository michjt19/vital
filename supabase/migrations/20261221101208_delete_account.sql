-- Self-service account deletion (plan: docs/superpowers/plans/2026-12-21-account-deletion-and-offline-copy.md).
-- Decisions (Sam, 21 Dec 2026): self-service from Settings; immediate (no grace period); the user's content reports
-- are deleted with the account (existing ON DELETE CASCADE).
--
-- What one call removes: the auth user, and through ON DELETE CASCADE every row that references it: profiles,
-- training_events, account_status, issue_reports, validation_entries, user_roles, and Supabase's own auth sessions
-- and refresh tokens.
-- Audit log (Sam, 21 Dec 2026: "log the delete, not the data"): audit.audit_log stays append-only (20261213071143).
-- During a self-delete, rows removed by the cascade are logged as "<table>.delete" with the account UUID only:
-- no row image, so no report text, admin notes or roles are copied into the log. Entries written before the
-- deletion stay as they were. One extra row, account.delete_self, records the deletion itself. No name or email.

-- 1. content_flags.updated_by had no ON DELETE rule, so deleting an admin who ever set a flag would fail.
--    Keep the flag; forget who set it (the audit log still has that history).
alter table public.content_flags drop constraint content_flags_updated_by_fkey;
alter table public.content_flags add constraint content_flags_updated_by_fkey
  foreign key (updated_by) references auth.users (id) on delete set null;

-- 2. audit.capture(), same as 20261213071143 plus one branch: a DELETE made while vital.account_delete names the
--    caller (set only inside delete_my_account, transaction-local) is logged with the account UUID and no row image.
--    The marker must equal auth.uid(), so a session can only ever affect how its own account's deletion is logged.
--    Every other change is captured exactly as before.
create or replace function audit.capture() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  n jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  r jsonb := coalesce(n, o);
  ucol text := nullif(tg_argv[0], '');
  del text := nullif(current_setting('vital.account_delete', true), '');
begin
  if tg_op = 'DELETE' and del is not null and del = (select auth.uid())::text then
    insert into audit.audit_log (actor, action, target_user, target_id, detail)
    values (del::uuid, tg_table_name || '.delete', del::uuid, null, '{"via":"account.delete_self"}'::jsonb);
    return null;
  end if;
  insert into audit.audit_log (actor, action, target_user, target_id, detail)
  values ((select auth.uid()), tg_table_name || '.' || lower(tg_op),
          case when ucol is not null then (r ->> ucol)::uuid end,
          coalesce(r ->> 'id', r ->> 'user_id', r ->> 'unit_id', r ->> 'ict_id'),
          jsonb_strip_nulls(jsonb_build_object('old', o, 'new', n)));
  return null;
end $$;
revoke all on function audit.capture() from public, anon, authenticated;

-- 3. Delete the caller's own account. Refuses for anon and for the only admin (VITAL must keep one admin).
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'sign in required' using errcode = '42501'; end if;
  if exists (select 1 from public.user_roles where user_id = v_uid and role = 'admin')
     and not exists (select 1 from public.user_roles where role = 'admin' and user_id <> v_uid) then
    raise exception 'You are the only VITAL admin. Add another admin before deleting this account.' using errcode = '42501';
  end if;
  insert into audit.audit_log (actor, action, target_user, target_id, detail)
  values (v_uid, 'account.delete_self', v_uid, v_uid::text, '{}'::jsonb);
  -- Transaction-local marker read by audit.capture(): cascade deletes in this call are logged without row images.
  perform set_config('vital.account_delete', v_uid::text, true);
  delete from auth.users where id = v_uid;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
