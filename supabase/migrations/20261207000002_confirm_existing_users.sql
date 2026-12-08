-- One-time: confirm any users that were stuck pending email confirmation
-- before the auth.email.enable_confirmations flag was turned off.
update auth.users
set email_confirmed_at = coalesce(email_confirmed_at, now())
where email_confirmed_at is null;
