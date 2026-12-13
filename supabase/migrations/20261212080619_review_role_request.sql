-- Phase 2.1/2.6 — admin approves or denies a role request in one transaction.
-- Approve: grants the role for the chosen unit and marks the request approved. Deny: marks it denied.
-- SECURITY INVOKER: every write still passes the admin-only RLS policies on user_roles and role_requests;
-- the explicit is_admin() check only turns a silent no-op into a clear error. The requester's note is kept;
-- the admin's note goes on the granted role's audit_note.
create or replace function public.review_role_request(p_request uuid, p_approve boolean, p_unit uuid, p_note text default null)
returns void language plpgsql security invoker set search_path = '' as $$
declare req public.role_requests;
begin
  if not private.is_admin() then raise exception 'admin role required' using errcode = '42501'; end if;
  select * into req from public.role_requests where id = p_request and status = 'pending' for update;
  if not found then raise exception 'request not found or already reviewed' using errcode = 'P0002'; end if;
  if p_approve then
    if p_unit is null then raise exception 'a unit is required to approve' using errcode = '22023'; end if;
    insert into public.user_roles (user_id, role, unit_id, granted_by, audit_note)
      values (req.user_id, req.role, p_unit, (select auth.uid()), left(coalesce(p_note, 'approved request ' || req.id::text), 500))
      on conflict (user_id, role, unit_id) do nothing;
  end if;
  update public.role_requests
     set status = case when p_approve then 'approved' else 'denied' end,
         unit_id = coalesce(p_unit, unit_id), reviewed_by = (select auth.uid()), reviewed_at = now()
   where id = p_request;
end $$;
revoke all on function public.review_role_request(uuid, boolean, uuid, text) from public, anon;
grant execute on function public.review_role_request(uuid, boolean, uuid, text) to authenticated;
