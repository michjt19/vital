-- Hardening flagged by Supabase advisors (2026-12-11).
-- 1) Trigger / event-trigger functions must not be callable via /rest/v1/rpc.
--    Triggers keep firing: EXECUTE is checked when the trigger is created, not when it fires.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- 2) Evaluate auth.uid() once per statement, not once per row (same semantics).
alter policy "Users can view own profile" on public.profiles using ((select auth.uid()) = id);
alter policy "Users can update own profile" on public.profiles using ((select auth.uid()) = id);
alter policy "Users can insert own profile" on public.profiles with check ((select auth.uid()) = id);
alter policy "users own events" on public.training_events using ((select auth.uid()) = user_id);
