-- Push subscriptions are private to each account. The scheduler uses the service role
-- only inside the Edge Function; browser clients never receive VAPID private material.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique check (length(endpoint) <= 2048),
  p256dh text not null,
  auth text not null,
  time_zone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_id_idx
  on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;

create policy "Users manage their own push subscriptions"
  on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid()) and exists (select 1 from public.consents where user_id = (select auth.uid())))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.consents where user_id = (select auth.uid())));

-- One delivery record per reminder, device and local calendar day makes retries
-- idempotent even when the minute scheduler is invoked more than once.
create table if not exists public.push_deliveries (
  id uuid primary key default gen_random_uuid(),
  reminder_id uuid not null references public.prayer_reminders(id) on delete cascade,
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  local_date date not null,
  attempts smallint not null default 0 check (attempts between 0 and 5),
  last_attempt_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (reminder_id, subscription_id, local_date)
);

create index if not exists push_deliveries_pending_idx
  on public.push_deliveries(local_date, sent_at);

alter table public.push_deliveries enable row level security;
revoke all on public.push_deliveries from anon, authenticated;
grant all on public.push_deliveries to service_role;

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- A service-role-only readiness probe lets the release workflow verify that the
-- minute scheduler was installed without exposing cron metadata to app users.
create or replace function public.refugio_push_cron_is_scheduled()
returns boolean
language sql
security definer
set search_path = pg_catalog, cron
as $$
  select exists (
    select 1 from cron.job
    where jobname = 'refugio-prayer-pushes' and active
  );
$$;

revoke all on function public.refugio_push_cron_is_scheduled() from public, anon, authenticated;
grant execute on function public.refugio_push_cron_is_scheduled() to service_role;
