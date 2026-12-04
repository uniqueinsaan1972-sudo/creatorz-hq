-- Run once in the SQL editor AFTER deploying publish-worker.
-- Enable the pg_cron and pg_net extensions first (Dashboard > Database > Extensions).
-- Replace the two placeholders. Do not commit real values.
select cron.schedule(
  'creator-hq-publish-worker',
  '* * * * *',
  $$ select net.http_post(
       url := 'https://<PROJECT_REF>.supabase.co/functions/v1/publish-worker',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-worker-secret', '<WORKER_SECRET>'),
       body := '{}'::jsonb
     ) $$
);

-- Daily analytics sync (optional). Same placeholders as above.
select cron.schedule(
  'creator-hq-sync-analytics',
  '0 3 * * *',
  $$ select net.http_post(
       url := 'https://<PROJECT_REF>.supabase.co/functions/v1/sync-analytics',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-worker-secret', '<WORKER_SECRET>'),
       body := '{"all": true}'::jsonb
     ) $$
);
