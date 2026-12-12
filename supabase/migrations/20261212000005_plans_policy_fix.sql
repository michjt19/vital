-- Fix for 20261212000003: INSERT … RETURNING on training_plans failed RLS because the select policy looked the new row
-- up through private.managed_plan_ids(), whose query cannot see a row inserted by the same statement.
-- training_plans policies now test the row's own unit_id; the helpers stay for plan_tasks / plan_attendees.
alter policy "read managed or attended plans" on public.training_plans
  using (private.is_admin() or unit_id in (select private.trainer_unit_ids()) or id in (select private.attending_plan_ids()));
alter policy "trainers edit their sections' plans" on public.training_plans
  using (private.is_admin() or unit_id in (select private.trainer_unit_ids()));
alter policy "trainers delete their sections' plans" on public.training_plans
  using (private.is_admin() or unit_id in (select private.trainer_unit_ids()));
