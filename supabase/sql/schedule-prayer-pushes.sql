-- Execute once in the Supabase SQL Editor after deploying the Edge Function.
-- First create these two secrets in Vault (replace the placeholders; do not commit values):
-- select vault.create_secret('https://<PROJECT_REF>.supabase.co/functions/v1/send-prayer-pushes', 'refugio_push_url');
-- select vault.create_secret('<SAME_VALUE_AS_PUSH_CRON_SECRET>', 'refugio_push_cron_secret');

select cron.unschedule(jobid)
from cron.job
where jobname = 'refugio-prayer-pushes';

select cron.schedule(
  'refugio-prayer-pushes',
  '* * * * *',
  $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'refugio_push_url' limit 1),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'refugio_push_cron_secret' limit 1)
      ),
      body := '{}'::jsonb
    );
  $$
);
