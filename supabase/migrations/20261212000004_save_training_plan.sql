-- Phase 2.5 — create or update a plan with its tasks and roster in one transaction.
-- SECURITY INVOKER: every row still passes the training_plans / plan_tasks / plan_attendees RLS policies,
-- so a trainer can only save plans for their own sections, with Soldiers from that section.
create or replace function public.save_training_plan(
  p_id uuid, p_unit uuid, p_title text, p_date date, p_time time, p_location text, p_duration int, p_notes text,
  p_tasks text[], p_attendees uuid[]
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_id uuid := p_id;
begin
  if coalesce(array_length(p_tasks, 1), 0) = 0 then raise exception 'pick at least one task' using errcode = '22023'; end if;
  if v_id is null then
    insert into public.training_plans (unit_id, title, event_date, event_time, location, duration_min, notes)
      values (p_unit, trim(p_title), p_date, p_time, nullif(trim(p_location), ''), p_duration, nullif(trim(p_notes), ''))
      returning id into v_id;
  else
    update public.training_plans set unit_id = p_unit, title = trim(p_title), event_date = p_date, event_time = p_time,
      location = nullif(trim(p_location), ''), duration_min = p_duration, notes = nullif(trim(p_notes), ''), updated_at = now()
      where id = v_id;
    if not found then raise exception 'plan not found or not yours to edit' using errcode = 'P0002'; end if;
    delete from public.plan_tasks where plan_id = v_id;
    delete from public.plan_attendees where plan_id = v_id;
  end if;
  insert into public.plan_tasks (plan_id, ict_id) select v_id, t from unnest(p_tasks) as t group by t;
  insert into public.plan_attendees (plan_id, user_id) select v_id, u from unnest(coalesce(p_attendees, '{}')) as u group by u;
  return v_id;
end $$;
revoke all on function public.save_training_plan(uuid, uuid, text, date, time, text, int, text, text[], uuid[]) from public, anon;
grant execute on function public.save_training_plan(uuid, uuid, text, date, time, text, int, text, text[], uuid[]) to authenticated;
