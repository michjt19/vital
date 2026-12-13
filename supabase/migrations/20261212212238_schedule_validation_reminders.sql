-- Phase 3.5: run the validation-reminders Edge Function once a day at 13:00 UTC (09:00 AST / 08:00 EST).
-- The x-cron-secret value lives in Supabase Vault as 'validation_reminders_cron_secret' (created out of band, never in
-- source). The function sends nothing until RESEND_API_KEY and REMINDER_FROM are set; until then it returns "skipped".
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('validation-reminders-daily') where exists (select 1 from cron.job where jobname = 'validation-reminders-daily');
select cron.schedule('validation-reminders-daily', '0 13 * * *', $$
  select net.http_post(
    url := 'https://sebunpcvjeccozxsxgbq.supabase.co/functions/v1/validation-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'validation_reminders_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
$$);
