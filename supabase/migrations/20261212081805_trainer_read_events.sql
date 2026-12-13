-- Phase 2.2 — trainers read the training records of Soldiers in their sections (read-only).
-- Membership comes from private.unit_member_ids() (Soldier rows in units where the caller is a trainer).
-- Spec SQL joined user_roles inside the policy; the helper avoids RLS recursion and runs once per query.
create policy "trainers read unit events" on public.training_events for select to authenticated
  using (user_id in (select private.unit_member_ids()));
