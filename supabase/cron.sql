-- Every-minute alert timer, inside Supabase. Runs automatically on every deploy (scripts/migrate.mjs).
-- {{APP_URL}} is filled in with the app's live address. The timer reads its password from
-- schedule_config, so no secret is ever written here.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('story-remodeling-reminders')
where exists (select 1 from cron.job where jobname = 'story-remodeling-reminders');

select cron.schedule(
  'story-remodeling-reminders',
  '* * * * *',
  $$
  select net.http_get(
    url := '{{APP_URL}}/api/schedule/cron?key=' || (select value #>> '{}' from public.schedule_config where key = 'cron_token'),
    timeout_milliseconds := 25000
  );
  $$
);
