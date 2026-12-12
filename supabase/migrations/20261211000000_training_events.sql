create table public.training_events (
  id          uuid primary key default gen_random_uuid(),
  client_uuid text not null,
  user_id     uuid references auth.users on delete cascade not null,
  ict_id      text not null,
  event_type  text not null,
  payload     jsonb not null,
  ts          bigint not null,
  created_at  timestamptz not null default now(),
  unique (user_id, client_uuid)
);
alter table public.training_events enable row level security;
create policy "users own events" on public.training_events
  for all using (auth.uid() = user_id);
-- Trainer read policy added in Phase 2
create index training_events_user_created on public.training_events (user_id, created_at);
