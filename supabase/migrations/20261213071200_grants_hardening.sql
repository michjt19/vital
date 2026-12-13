-- Security hardening (SECURITY_AUDIT.md VITAL-15, VITAL-16): least-privilege table grants so RLS is not the only barrier.
-- VITAL never calls the Data API without a signed-in session, so `anon` needs no table access at all.
-- `authenticated` keeps only the privileges its policies use; TRUNCATE / TRIGGER / REFERENCES are never needed.

revoke all on all tables in schema public from anon;
revoke truncate, trigger, references on all tables in schema public from authenticated;
-- Future tables and functions in public: nothing for anon by default; no EXECUTE for PUBLIC (grant explicitly).
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke truncate, trigger, references on tables from authenticated;
alter default privileges in schema public revoke execute on functions from public, anon;

-- profiles: own row only, explicit roles, and only the editable columns are writable (created_at is server-owned;
-- id can only ever equal the caller). Any future privileged column (verified, unit_id, role…) is read-only by default.
alter policy "Users can view own profile" on public.profiles to authenticated using ((select auth.uid()) = id);
alter policy "Users can insert own profile" on public.profiles to authenticated with check ((select auth.uid()) = id);
alter policy "Users can update own profile" on public.profiles to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
revoke insert, update, delete on public.profiles from authenticated;
grant insert (id, full_name, rank, mos, unit, leaderboard_opt_in) on public.profiles to authenticated;
-- id is included because PostgREST upsert (ON CONFLICT DO UPDATE) may set every payload column; WITH CHECK pins id = auth.uid().
grant update (id, full_name, rank, mos, unit, leaderboard_opt_in) on public.profiles to authenticated;
