-- pg_net is not relocatable: recreate it in the extensions schema (advisor 0014).
-- Its functions live in the "net" schema either way; the cron job calls net.http_post by name.
drop extension if exists pg_net;
create extension pg_net with schema extensions;
